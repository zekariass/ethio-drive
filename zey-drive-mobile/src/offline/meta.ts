import { getUserDb } from "./db";
import { notify } from "./events";

/** Keys of the user.db `meta` table. */
export const META = {
  packVersion: "pack.version",
  maxSeenTime: "clock.maxSeen", // epoch ms: max(srv_time, last local now) — CONTRACT §6
  deviceId: "device.id", // mirror of the SecureStore value, for diagnostics
  lastSyncedAt: "sync.lastSyncedAt", // epoch ms of last successful push
  lastPulledAt: "sync.lastPulledAt", // server ISO time for /sync/pull?since=
  syncFailures: "sync.failures",
  serverTime: "sync.serverTime",
  manifestEtag: "content.manifestEtag",
  manifestJson: "content.manifest",
  lastUpdateCheck: "content.lastCheck", // epoch ms
  lastCheckLang: "content.lastCheckLang", // content language of the last check (and of the cached manifest)
  wifiOnly: "content.wifiOnly", // "1" | "0"
  downloadResume: "content.downloadResume", // JSON { url, fileUri, resumeData, version }
  downloadedMedia: "content.media", // JSON { key: sha256 }
  publicKeys: "license.publicKeys", // JSON [{ keyId, publicKey }]
  readerFontScale: "reader.fontScale",
  dailyGoal: "goal.daily",
  lastLeaseAttempt: "license.lastAttempt",
} as const;

export type MetaKey = (typeof META)[keyof typeof META];

export async function getMeta(key: MetaKey): Promise<string | null> {
  const db = await getUserDb();
  const row = await db.getFirstAsync<{ value: string | null }>("SELECT value FROM meta WHERE key = ?", key);
  return row?.value ?? null;
}

export async function setMeta(key: MetaKey, value: string | number | null): Promise<void> {
  const db = await getUserDb();
  if (value === null) {
    await db.runAsync("DELETE FROM meta WHERE key = ?", key);
  } else {
    await db.runAsync(
      "INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      key,
      String(value),
    );
  }
  notify("meta");
}

export async function getMetaNumber(key: MetaKey): Promise<number | null> {
  const v = await getMeta(key);
  if (v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export async function getMetaJson<T>(key: MetaKey, fallback: T): Promise<T> {
  const v = await getMeta(key);
  if (!v) return fallback;
  try {
    return JSON.parse(v) as T;
  } catch {
    return fallback;
  }
}

export async function setMetaJson(key: MetaKey, value: unknown): Promise<void> {
  await setMeta(key, JSON.stringify(value));
}
