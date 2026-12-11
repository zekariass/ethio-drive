import { Asset } from "expo-asset";
import * as FileSystem from "expo-file-system/legacy";
import type { ContentPack } from "./types";

/**
 * The Amharic pack shipped inside the app, so the first launch works with no
 * network at all. Replace it with `node scripts/sync-content-pack.js` (see the
 * header of that script and `_handoff/M-2.md`).
 *
 * The pack is a binary asset (`.zdpack`, registered in metro.config.js), not a JS
 * module, so its size doesn't affect the JS bundle or startup. It is read from
 * disk only when content.db must be (re)filled.
 */
export async function loadBundledPack(): Promise<ContentPack> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const asset = Asset.fromModule(require("../../../assets/content/pack-am.zdpack"));
  await asset.downloadAsync();
  const uri = asset.localUri ?? asset.uri;
  const raw = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.UTF8 });
  return JSON.parse(raw) as ContentPack;
}

export const BUNDLED_PACK_LANG = "am";
