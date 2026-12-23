/**
 * Content pack updates (CONTRACT §4):
 *  1. GET /content/manifest?lang= with If-None-Match (ETag / 304).
 *  2. Newer version (or another language) → resumable download of the gzip,
 *     sha256 check, gunzip, import into a staging DB.
 *  3. Atomic swap into content.db, then download missing/changed media.
 * Respects the "Wi-Fi only" setting (NetInfo) for automatic downloads.
 *
 * A pack holds one language. Changing the content language calls
 * `syncContentLanguage`, which is never held back by the 12 h check interval.
 */
import NetInfo from "@react-native-community/netinfo";
import Constants from "expo-constants";
import * as Crypto from "expo-crypto";
import * as FileSystem from "expo-file-system/legacy";
import { File } from "expo-file-system";
import { gunzipSync, strFromU8 } from "fflate";
import { apiClient } from "@/api/client";
import { notify } from "./events";
import {
  MEDIA_DIR,
  getDownloadedMedia,
  markMediaDownloaded,
  unmarkMediaDownloaded,
  mediaFileUri,
  setRemoteMediaBase,
} from "./media";
import { META, getMeta, getMetaJson, getMetaNumber, setMeta, setMetaJson } from "./meta";
import { getInstalledPackInfo, importPackViaStaging } from "./pack/importPack";
import { BUNDLED_MEDIA_SHA256 } from "./pack/bundledMedia.generated";
import type { ContentManifest, ContentPack } from "./pack/types";
import { useOfflineStore } from "./store";

const PACK_TMP = `${FileSystem.cacheDirectory ?? FileSystem.documentDirectory ?? ""}content-pack.json.gz`;
const AUTO_CHECK_INTERVAL_MS = 12 * 60 * 60 * 1000;
const MEDIA_CONCURRENCY = 4;

export class UpdateBlockedError extends Error {
  constructor(public readonly code: "wifiOnly" | "appTooOld" | "offline") {
    super(code);
  }
}

function compareVersions(a: string, b: string): number {
  const pa = a.split(/[.-]/).map((x) => parseInt(x, 10) || 0);
  const pb = b.split(/[.-]/).map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

export async function getWifiOnly(): Promise<boolean> {
  return (await getMeta(META.wifiOnly)) !== "0"; // default: Wi-Fi only
}

export async function setWifiOnly(value: boolean): Promise<void> {
  await setMeta(META.wifiOnly, value ? "1" : "0");
}

async function networkAllows(allowCellular: boolean): Promise<void> {
  const s = await NetInfo.fetch();
  if (s.isConnected === false || s.isInternetReachable === false) throw new UpdateBlockedError("offline");
  if (!allowCellular && s.type !== "wifi" && s.type !== "ethernet" && (await getWifiOnly())) {
    throw new UpdateBlockedError("wifiOnly");
  }
}

/** True when the manifest describes a newer pack, or one in another language, than the installed pack. */
function needsInstall(manifest: ContentManifest, installed: { version: number; lang: string } | null): boolean {
  return !installed || manifest.lang !== installed.lang || manifest.version > installed.version;
}

/** Restore manifest-derived state (remote media base, available version) at boot. */
export async function hydrateUpdaterState(lang: string): Promise<void> {
  const manifest = await getMetaJson<ContentManifest | null>(META.manifestJson, null);
  if (manifest?.mediaBaseUrl) setRemoteMediaBase(manifest.mediaBaseUrl);
  if (!manifest || (await getLastCheckLang()) !== lang) return; // the manifest answers for another language
  const installed = await getInstalledPackInfo();
  if (installed && needsInstall(manifest, installed)) {
    useOfflineStore.getState().setUpdate({ availableVersion: manifest.version, availableSize: manifest.size });
  }
}

/** Language of the last check; installs from before this key existed only ever held the installed language. */
async function getLastCheckLang(): Promise<string | null> {
  return (await getMeta(META.lastCheckLang)) ?? (await getInstalledPackInfo())?.lang ?? null;
}

/**
 * Fetch the manifest. Returns it when an install is warranted (newer version or
 * a different language), otherwise null. 304 → null. The check interval applies
 * per language: the first check after a language change always goes out.
 */
export async function checkForUpdate(lang: string, opts: { force?: boolean } = {}): Promise<ContentManifest | null> {
  const store = useOfflineStore.getState();
  const last = (await getMetaNumber(META.lastUpdateCheck)) ?? 0;
  const checkedThisLang = (await getLastCheckLang()) === lang;
  if (!checkedThisLang) store.setUpdate({ availableVersion: null, availableSize: null }); // belongs to the old language
  if (!opts.force && checkedThisLang && Date.now() - last < AUTO_CHECK_INTERVAL_MS) {
    return store.update.availableVersion != null ? await getMetaJson<ContentManifest | null>(META.manifestJson, null) : null;
  }
  store.setUpdate({ checking: true, error: null });
  try {
    const installed = await getInstalledPackInfo();
    const cachedEtag = await getMeta(META.manifestEtag);
    const sameLang = (installed?.lang ?? lang) === lang;
    const res = await apiClient.get("/v1/content/manifest", {
      params: { lang },
      headers: cachedEtag && sameLang && !opts.force ? { "If-None-Match": cachedEtag } : undefined,
      validateStatus: (s) => (s >= 200 && s < 300) || s === 304,
      timeout: 15000,
    });
    await setMeta(META.lastUpdateCheck, Date.now());
    await setMeta(META.lastCheckLang, lang);
    if (res.status === 304) {
      store.setUpdate({ checking: false });
      return null;
    }
    const manifest: ContentManifest = res.data?.data ?? res.data;
    if (!manifest || typeof manifest.version !== "number") throw new Error("bad manifest");
    const etag = res.headers?.etag ?? res.headers?.ETag;
    if (etag) await setMeta(META.manifestEtag, String(etag));
    await setMetaJson(META.manifestJson, manifest);
    setRemoteMediaBase(manifest.mediaBaseUrl ?? null);

    const needs = needsInstall(manifest, installed);
    store.setUpdate({
      checking: false,
      availableVersion: needs ? manifest.version : null,
      availableSize: needs ? manifest.size : null,
    });
    return needs ? manifest : null;
  } catch (e) {
    store.setUpdate({ checking: false, error: e instanceof Error ? e.message : String(e) });
    throw e;
  }
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const buf = await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, bytes as unknown as BufferSource);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

interface ResumeState {
  url: string;
  version: number;
  resumeData?: string;
}

async function downloadPack(manifest: ContentManifest): Promise<Uint8Array> {
  const store = useOfflineStore.getState();
  const saved = await getMetaJson<ResumeState | null>(META.downloadResume, null);
  const resumeData = saved && saved.url === manifest.packUrl ? saved.resumeData : undefined;
  if (!resumeData) await FileSystem.deleteAsync(PACK_TMP, { idempotent: true });

  const task = FileSystem.createDownloadResumable(
    manifest.packUrl,
    PACK_TMP,
    {},
    (p) => {
      const total = p.totalBytesExpectedToWrite > 0 ? p.totalBytesExpectedToWrite : manifest.size;
      if (total > 0) store.setUpdate({ progress: Math.min(1, p.totalBytesWritten / total) });
    },
    resumeData,
  );
  try {
    const result = resumeData ? await task.resumeAsync() : await task.downloadAsync();
    if (!result || (result.status && result.status >= 400)) throw new Error(`download failed (${result?.status ?? "?"})`);
  } catch (e) {
    // Keep the partial download so the next attempt resumes where this one stopped.
    try {
      const s = task.savable();
      await setMetaJson(META.downloadResume, { url: manifest.packUrl, version: manifest.version, resumeData: s.resumeData });
    } catch {
      // ignore
    }
    throw e;
  }
  await setMeta(META.downloadResume, null);
  const bytes = await new File(PACK_TMP).bytes();
  if (manifest.sha256) {
    const actual = await sha256Hex(bytes);
    if (actual.toLowerCase() !== manifest.sha256.toLowerCase()) {
      await FileSystem.deleteAsync(PACK_TMP, { idempotent: true });
      throw new Error("sha256 mismatch");
    }
  }
  return bytes;
}

function decodePack(bytes: Uint8Array): ContentPack {
  const isGzip = bytes[0] === 0x1f && bytes[1] === 0x8b;
  const text = strFromU8(isGzip ? gunzipSync(bytes) : bytes);
  return JSON.parse(text) as ContentPack;
}

/** Download every manifest media entry that is neither bundled nor already downloaded with the same sha256. */
export async function syncMedia(manifest: ContentManifest): Promise<{ downloaded: number; failed: number }> {
  if (!manifest.mediaBaseUrl || !manifest.media?.length) return { downloaded: 0, failed: 0 };
  const have = getDownloadedMedia();
  const todo = manifest.media.filter((m) => {
    if (have[m.key] && (!m.sha256 || have[m.key] === m.sha256)) return false;
    const bundledSha = BUNDLED_MEDIA_SHA256[m.key];
    if (bundledSha && (!m.sha256 || bundledSha === m.sha256)) return false;
    return true;
  });
  let downloaded = 0;
  let failed = 0;
  const base = manifest.mediaBaseUrl.replace(/\/?$/, "/");
  const queue = todo.slice();
  const worker = async () => {
    for (let m = queue.shift(); m; m = queue.shift()) {
      const dest = mediaFileUri(m.key);
      // Download beside the old file and check it first: a dropped connection or a wrong file never
      // replaces a picture that works.
      const part = `${dest}.part`;
      try {
        await FileSystem.makeDirectoryAsync(dest.slice(0, dest.lastIndexOf("/")), { intermediates: true }).catch(() => {});
        const r = await FileSystem.downloadAsync(base + m.key, part);
        if (r.status >= 400) throw new Error(`HTTP ${r.status}`);
        if (m.sha256) {
          const actual = await sha256Hex(await new File(part).bytes());
          if (actual.toLowerCase() !== m.sha256.toLowerCase()) throw new Error("sha256 mismatch");
        }
        // While the file is swapped the key resolves to the bundled copy or the server.
        unmarkMediaDownloaded(m.key);
        await FileSystem.deleteAsync(dest, { idempotent: true });
        await FileSystem.moveAsync({ from: part, to: dest });
        markMediaDownloaded(m.key, m.sha256 ?? "");
        downloaded++;
      } catch {
        await FileSystem.deleteAsync(part, { idempotent: true }).catch(() => {});
        failed++;
      }
    }
  };
  await FileSystem.makeDirectoryAsync(MEDIA_DIR, { intermediates: true }).catch(() => {});
  await Promise.all(Array.from({ length: MEDIA_CONCURRENCY }, worker));
  await setMetaJson(META.downloadedMedia, getDownloadedMedia());
  if (downloaded > 0) notify("content");
  return { downloaded, failed };
}

let installing: Promise<unknown> = Promise.resolve();

/**
 * Download, verify and install a pack, then its media. `allowCellular` is set
 * by an explicit user action on the Downloads screen.
 */
export function installUpdate(manifest: ContentManifest, opts: { allowCellular?: boolean } = {}): Promise<number> {
  // One install at a time: every install uses the same temporary file and staging database.
  const run = installing.then(() => doInstall(manifest, opts));
  installing = run.catch(() => {});
  return run;
}

async function doInstall(manifest: ContentManifest, opts: { allowCellular?: boolean }): Promise<number> {
  const store = useOfflineStore.getState();
  const appVersion = Constants.expoConfig?.version ?? "0.0.0";
  if (manifest.minAppVersion && compareVersions(appVersion, manifest.minAppVersion) < 0) {
    store.setUpdate({ error: "appTooOld" });
    throw new UpdateBlockedError("appTooOld");
  }
  await networkAllows(!!opts.allowCellular);
  store.setUpdate({ downloading: true, progress: 0, error: null });
  try {
    const bytes = await downloadPack(manifest);
    const pack = decodePack(bytes);
    await importPackViaStaging(pack, (f) => store.setUpdate({ progress: f }));
    await FileSystem.deleteAsync(PACK_TMP, { idempotent: true });
    await setMeta(META.packVersion, pack.version);
    store.set({ packVersion: pack.version, packLang: pack.lang });
    store.setUpdate({ downloading: false, progress: null, availableVersion: null, availableSize: null });
    notify("content");
    syncMedia(manifest).catch(() => {});
    return pack.version;
  } catch (e) {
    store.setUpdate({ downloading: false, progress: null, error: e instanceof Error ? e.message : String(e) });
    throw e;
  }
}

export type ContentSyncResult =
  | { status: "installed" | "current" | "superseded" | "failed" }
  /** A pack is waiting, but the network setting does not allow an automatic download. */
  | { status: "wifiOnly"; manifest: ContentManifest };

let wantedLang: string | null = null;
let syncing: Promise<unknown> = Promise.resolve();

/**
 * Bring the installed pack in line with the content language: check, then
 * install when the network setting allows. Calls run one after another; when the
 * language changes again meanwhile, the older call gives up. Never throws: a
 * failed attempt is retried on the next call (app start or network change).
 */
export function syncContentLanguage(lang: string): Promise<ContentSyncResult> {
  wantedLang = lang;
  const run = syncing.then(async (): Promise<ContentSyncResult> => {
    if (wantedLang !== lang) return { status: "superseded" };
    let manifest: ContentManifest | null = null;
    try {
      manifest = await checkForUpdate(lang);
      if (!manifest) return { status: "current" };
      if (wantedLang !== lang) return { status: "superseded" };
      await installUpdate(manifest, { allowCellular: false });
      return { status: "installed" };
    } catch (e) {
      if (manifest && e instanceof UpdateBlockedError && e.code === "wifiOnly") return { status: "wifiOnly", manifest };
      if (__DEV__ && !(e instanceof UpdateBlockedError)) console.log("[content] update skipped:", e);
      return { status: "failed" };
    }
  });
  syncing = run;
  return run;
}

/** Background, at app start: update the pack, or fetch media that is still missing. Never throws. */
export async function autoUpdate(lang: string): Promise<void> {
  const { status } = await syncContentLanguage(lang);
  if (status !== "current") return;
  try {
    const cached = await getMetaJson<ContentManifest | null>(META.manifestJson, null);
    if (cached) await syncMedia(cached);
  } catch (e) {
    if (__DEV__) console.log("[content] media sync skipped:", e);
  }
}
