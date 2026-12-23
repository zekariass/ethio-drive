/** Content pack and language: the pack follows the learner's language (CONTRACT §4). */
const meta = new Map<string, string>();
let installed: { version: number; lang: string; generatedAt: string | null } | null;
let network: { isConnected: boolean; isInternetReachable: boolean; type: string };
/** Languages the server has a release for; others get the Amharic manifest. */
let released: Record<string, number>;
const requests: string[] = [];
let onDownload: (() => void) | null;

jest.mock("@/offline/meta", () => ({
  META: jest.requireActual("@/offline/meta").META,
  getMeta: async (k: string) => meta.get(k) ?? null,
  setMeta: async (k: string, v: unknown) => void (v === null ? meta.delete(k) : meta.set(k, String(v))),
  getMetaNumber: async (k: string) => (meta.has(k) ? Number(meta.get(k)) : null),
  getMetaJson: async (k: string, d: unknown) => (meta.has(k) ? JSON.parse(meta.get(k)!) : d),
  setMetaJson: async (k: string, v: unknown) => void meta.set(k, JSON.stringify(v)),
}));
jest.mock("@/offline/media", () => ({
  MEDIA_DIR: "file:///test/media/",
  getDownloadedMedia: () => ({}),
  markMediaDownloaded: () => {},
  unmarkMediaDownloaded: () => {},
  mediaFileUri: (k: string) => `file:///test/media/${k}`,
  setRemoteMediaBase: () => {},
}));
jest.mock("@/offline/pack/bundledMedia.generated", () => ({ BUNDLED_MEDIA_SHA256: {} }));
jest.mock("@/offline/pack/importPack", () => ({
  getInstalledPackInfo: async () => installed,
  importPackViaStaging: async (p: { version: number; lang: string }) => {
    installed = { version: p.version, lang: p.lang, generatedAt: null };
  },
}));
jest.mock("@/api/client", () => ({
  apiClient: {
    get: async (_url: string, cfg: { params: { lang: string } }) => {
      requests.push(cfg.params.lang);
      if (!network.isConnected) throw new Error("Network Error");
      const lang = released[cfg.params.lang] ? cfg.params.lang : "am";
      const version = released[lang];
      return {
        status: 200,
        headers: { etag: `"${lang}-${version}"` },
        data: { data: { version, lang, packUrl: `https://x/packs/${lang}/${version}.json.gz`, size: 1000, media: [] } },
      };
    },
  },
}));
let lastUrl = "";
// jest.config maps every native module (NetInfo, expo-file-system, expo-constants, …) to one stub file, so one mock covers them.
jest.mock("expo-file-system/legacy", () => ({
  __esModule: true,
  default: { fetch: async () => network, expoConfig: { version: "1.0.0" } },
  cacheDirectory: "file:///test/cache/",
  deleteAsync: async () => {},
  makeDirectoryAsync: async () => {},
  createDownloadResumable: (url: string) => ({
    downloadAsync: async () => {
      lastUrl = url;
      onDownload?.();
      return { status: 200 };
    },
    savable: () => ({}),
  }),
  File: class {
    async bytes() {
      const [, lang, version] = /packs\/(\w+)\/(\d+)/.exec(lastUrl)!;
      return new TextEncoder().encode(JSON.stringify({ version: Number(version), lang }));
    }
  },
}));

import { autoUpdate, hydrateUpdaterState, syncContentLanguage } from "@/offline/contentUpdater";
import { useOfflineStore } from "@/offline/store";

(globalThis as { __DEV__?: boolean }).__DEV__ = false;

beforeEach(() => {
  meta.clear();
  requests.length = 0;
  onDownload = null;
  installed = { version: 15, lang: "am", generatedAt: null };
  network = { isConnected: true, isInternetReachable: true, type: "wifi" };
  released = { am: 15, om: 15, ti: 15 };
  useOfflineStore.getState().setUpdate({ availableVersion: null, availableSize: null, error: null });
});

test("changing the language installs that language's pack, even right after a check", async () => {
  await autoUpdate("am");
  expect(installed).toMatchObject({ lang: "am" });

  expect(await syncContentLanguage("om")).toEqual({ status: "installed" });
  expect(installed).toMatchObject({ version: 15, lang: "om" });
  expect(await syncContentLanguage("am")).toEqual({ status: "installed" });
  expect(installed).toMatchObject({ lang: "am" });
});

test("the check interval still applies when the language did not change", async () => {
  await syncContentLanguage("am");
  await syncContentLanguage("am");
  expect(requests).toEqual(["am"]);
});

test("a language without a release keeps the Amharic pack and is not asked for again and again", async () => {
  released = { am: 15 };
  expect(await syncContentLanguage("ti")).toEqual({ status: "current" });
  expect(await syncContentLanguage("ti")).toEqual({ status: "current" });
  expect(installed).toMatchObject({ lang: "am" });
  expect(requests).toEqual(["ti"]);
});

test("on mobile data the pack waits, survives a restart and installs on Wi-Fi", async () => {
  network.type = "cellular";
  expect(await syncContentLanguage("om")).toMatchObject({ status: "wifiOnly", manifest: { lang: "om" } });
  expect(installed).toMatchObject({ lang: "am" });

  useOfflineStore.getState().setUpdate({ availableVersion: null }); // restart
  await hydrateUpdaterState("om");
  expect(useOfflineStore.getState().update.availableVersion).toBe(15);

  network.type = "wifi";
  expect(await syncContentLanguage("om")).toEqual({ status: "installed" });
  expect(installed).toMatchObject({ lang: "om" });
});

test("a pack waiting for the old language is dropped when the learner switches back", async () => {
  network.type = "cellular";
  await syncContentLanguage("om");
  await syncContentLanguage("am");
  expect(useOfflineStore.getState().update.availableVersion).toBeNull();
  await hydrateUpdaterState("am");
  expect(useOfflineStore.getState().update.availableVersion).toBeNull();
});

test("a change made offline is retried later", async () => {
  network = { isConnected: false, isInternetReachable: false, type: "none" };
  expect(await syncContentLanguage("om")).toEqual({ status: "failed" });
  network = { isConnected: true, isInternetReachable: true, type: "wifi" };
  expect(await syncContentLanguage("om")).toEqual({ status: "installed" });
});

test("quick changes end on the last language chosen", async () => {
  let second: Promise<unknown> | null = null;
  onDownload = () => {
    onDownload = null;
    second = syncContentLanguage("ti"); // the learner changes again while Oromo downloads
  };
  await syncContentLanguage("om");
  await second;
  expect(installed).toMatchObject({ lang: "ti" });
});
