/**
 * App-start sequence for the offline core.
 *
 *  1. open user.db (migrations) and restore media / sync state;
 *  2. open content.db; first launch → import the bundled pack in one
 *     transaction (progress shown by OfflineGate); an app update that ships a
 *     newer bundled pack → staged swap;
 *  3. verify the stored lease;
 *  4. start sync triggers, sync once, check for a content update.
 */
import { useLanguageStore } from "@/store/language";
import { autoUpdate, hydrateUpdaterState } from "./contentUpdater";
import { getContentDb, getUserDb } from "./db";
import { notify } from "./events";
import { getDeviceId, loadLease } from "./lease";
import { setDownloadedMedia } from "./media";
import { META, getMetaJson, setMeta } from "./meta";
import { loadBundledPack } from "./pack/bundled";
import { BUNDLED_PACK_VERSION } from "./pack/bundledMedia.generated";
import { getInstalledPackInfo, importPackIntoContentDb, importPackViaStaging } from "./pack/importPack";
import { useOfflineStore } from "./store";
import { hydrateSyncState, runSync, startSyncTriggers } from "./sync";
import { watchAccountSwitch } from "@/utils/dataClear";

let booting: Promise<void> | null = null;
let stopTriggers: (() => void) | null = null;

async function boot(): Promise<void> {
  const store = useOfflineStore.getState();
  store.set({ importPhase: "opening", importError: null });

  await getUserDb();
  setDownloadedMedia(await getMetaJson<Record<string, string>>(META.downloadedMedia, {}));
  await getDeviceId();

  await getContentDb();
  let installed = await getInstalledPackInfo();
  if (!installed) {
    store.set({ importPhase: "importing", importProgress: 0 });
    const pack = await loadBundledPack();
    await importPackIntoContentDb(pack, (f) => useOfflineStore.getState().set({ importProgress: f }));
    await setMeta(META.packVersion, pack.version);
    installed = { version: pack.version, lang: pack.lang, generatedAt: pack.generatedAt };
  } else if (installed.lang === "am" && BUNDLED_PACK_VERSION > installed.version) {
    // The app update ships a newer pack than the one installed: swap it in.
    // The old pack stays readable meanwhile, so no blocking progress screen.
    store.set({ contentReady: true, packVersion: installed.version, packLang: installed.lang });
    const pack = await loadBundledPack();
    await importPackViaStaging(pack);
    await setMeta(META.packVersion, pack.version);
    installed = { version: pack.version, lang: pack.lang, generatedAt: pack.generatedAt };
    notify("content");
  }

  useOfflineStore.getState().set({
    contentReady: true,
    importPhase: "ready",
    importProgress: 1,
    packVersion: installed.version,
    packLang: installed.lang,
  });
  notify("content");

  await loadLease();
  await hydrateSyncState();
  await useLanguageStore.getState().loadSelectedLanguage(); // the update check must use the learner's language
  const language = useLanguageStore.getState().language;
  await hydrateUpdaterState(language);

  if (!stopTriggers) stopTriggers = startSyncTriggers();
  watchAccountSwitch();
  // Network work is fire-and-forget: the app is fully usable offline from here.
  runSync("start").catch(() => {});
  autoUpdate(language).catch(() => {});
}

/** Idempotent; call once at app start (OfflineGate does). Retry after an error by calling again. */
export function bootstrapOffline(): Promise<void> {
  if (booting) return booting;
  booting = boot().catch((e) => {
    const msg = e instanceof Error ? e.message : String(e);
    if (__DEV__) console.error("[offline] bootstrap failed", e);
    useOfflineStore.getState().set({ importPhase: "error", importError: msg });
    booting = null;
  }) as Promise<void>;
  return booting;
}
