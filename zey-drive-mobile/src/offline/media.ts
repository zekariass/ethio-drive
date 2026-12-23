import type { ImageSourcePropType } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import { BUNDLED_MEDIA } from "./pack/bundledMedia.generated";

/**
 * Media keys (e.g. "signs/1.1.1/1.webp") resolve, in order, to:
 *   1. a file downloaded by the content updater (documents/content-media/<key>),
 *   2. an image bundled with the app (assets/content/media, see bundledMedia.generated.ts),
 *   3. the remote media base URL from the last manifest (needs network).
 */
export const MEDIA_DIR = `${FileSystem.documentDirectory ?? ""}content-media/`;

const downloaded = new Map<string, string>(); // key -> sha256
let remoteBase: string | null = null;

export function setDownloadedMedia(entries: Record<string, string>): void {
  downloaded.clear();
  for (const [k, v] of Object.entries(entries)) downloaded.set(k, v);
}

export function markMediaDownloaded(key: string, sha256: string): void {
  downloaded.set(key, sha256);
}

/** The downloaded copy is being replaced or is gone: resolve the key from the bundle or the server again. */
export function unmarkMediaDownloaded(key: string): void {
  downloaded.delete(key);
}

export function getDownloadedMedia(): Record<string, string> {
  return Object.fromEntries(downloaded);
}

export function setRemoteMediaBase(url: string | null): void {
  remoteBase = url ? url.replace(/\/?$/, "/") : null;
}

export function mediaFileUri(key: string): string {
  return MEDIA_DIR + key;
}

export function isBundledMedia(key: string): boolean {
  return key in BUNDLED_MEDIA;
}

/** Strip an optional "media:" prefix (the Markdown dialect, CONTRACT §2.1). */
export function normalizeMediaKey(ref: string): string {
  return ref.startsWith("media:") ? ref.slice("media:".length) : ref;
}

/** Image source for a media key, or null when it cannot be shown. */
export function resolveMedia(ref: string | null | undefined): ImageSourcePropType | null {
  if (!ref) return null;
  const key = normalizeMediaKey(ref);
  if (/^https?:\/\//.test(key)) return { uri: key };
  if (downloaded.has(key)) return { uri: mediaFileUri(key) };
  const bundled = BUNDLED_MEDIA[key];
  if (bundled != null) return bundled;
  if (remoteBase) return { uri: remoteBase + key };
  return null;
}
