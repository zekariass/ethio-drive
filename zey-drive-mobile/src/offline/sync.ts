/**
 * Outbox sync (CONTRACT §7).
 *
 * Runs on app start, on foreground, on NetInfo reconnect and after a mock test.
 * Order: renew lease if due → push outbox in batches of 200 → pull and merge.
 * Failures back off exponentially (5 s · 2^n, max 15 min, ±20 % jitter).
 */
import { AppState, type AppStateStatus } from "react-native";
import NetInfo from "@react-native-community/netinfo";
import { isAxiosError } from "axios";
import { apiClient } from "@/api/client";
import { useAuthStore } from "@/store/auth";
import { getUserDb } from "./db";
import { notify } from "./events";
import { DeviceRevokedError, fetchLease, getDeviceId, leaseRefreshDue, recordServerTime, refreshPublicKeys, storeLease } from "./lease";
import { META, getMeta, getMetaNumber, setMeta } from "./meta";
import { markAttemptFailed, peekBatch, refreshOutboxCount, removeEvents } from "./outbox";
import { mergeRemoteState, type RemoteBookmark, type RemoteFlag, type RemoteReadingProgress } from "./repos/userRepo";
import { useOfflineStore } from "./store";

export type SyncReason = "start" | "foreground" | "reconnect" | "mock" | "manual" | "payment" | "retry" | "login";

const BATCH_SIZE = 200;
const MAX_BATCHES_PER_RUN = 25;
const BASE_BACKOFF_MS = 5_000;
const MAX_BACKOFF_MS = 15 * 60_000;

let running: Promise<SyncResult> | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let nextAllowedAt = 0;

export interface SyncResult {
  ok: boolean;
  skipped?: "offline" | "no-session" | "backoff" | "busy";
  pushed: number;
  rejected: number;
  merged: number;
  error?: string;
}

/** A server-backed session exists (local-only guests cannot sync yet). */
export function hasServerSession(): boolean {
  const { isAuthenticated, userId } = useAuthStore.getState();
  return isAuthenticated && !!userId && !userId.startsWith("local:");
}

async function isOnline(): Promise<boolean> {
  try {
    const s = await NetInfo.fetch();
    return s.isConnected !== false && s.isInternetReachable !== false;
  } catch {
    return true;
  }
}

function describe(e: unknown): string {
  if (isAxiosError(e)) {
    if (!e.response) return `network: ${e.message}`;
    return `http ${e.response.status}`;
  }
  return e instanceof Error ? e.message : String(e);
}

async function scheduleRetry(): Promise<void> {
  const failures = ((await getMetaNumber(META.syncFailures)) ?? 0) + 1;
  await setMeta(META.syncFailures, failures);
  const base = Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * 2 ** Math.min(failures - 1, 12));
  const delay = Math.round(base * (0.8 + Math.random() * 0.4));
  nextAllowedAt = Date.now() + delay;
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = setTimeout(() => {
    retryTimer = null;
    runSync("retry").catch(() => {});
  }, delay);
}

async function resetBackoff(): Promise<void> {
  nextAllowedAt = 0;
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
  await setMeta(META.syncFailures, 0);
}

interface PushResponse {
  accepted?: string[];
  rejected?: { id: string; reason: string }[];
  serverTime?: string;
  lease?: { token: string; keyId?: string; serverTime?: string } | null;
}

async function pushAll(deviceId: string): Promise<{ pushed: number; rejected: number }> {
  let pushed = 0;
  let rejected = 0;
  for (let i = 0; i < MAX_BATCHES_PER_RUN; i++) {
    const batch = await peekBatch(BATCH_SIZE);
    if (batch.length === 0) break;
    let body: PushResponse;
    try {
      const res = await apiClient.post("/v1/sync/push", { deviceId, events: batch }, { timeout: 30000 });
      body = res.data?.data ?? res.data ?? {};
    } catch (e) {
      await markAttemptFailed(batch.map((b) => b.id), describe(e));
      throw e;
    }
    const accepted = body.accepted ?? [];
    const rej = body.rejected ?? [];
    if (__DEV__ && rej.length) console.log("[sync] rejected events:", rej.slice(0, 5));
    // Rejected events are dropped too: they can never succeed (CONTRACT §7).
    await removeEvents([...accepted, ...rej.map((r) => r.id)]);
    pushed += accepted.length;
    rejected += rej.length;
    if (body.serverTime) {
      await setMeta(META.serverTime, body.serverTime);
      await recordServerTime(body.serverTime);
    }
    if (body.lease?.token) await storeLease(body.lease);
    if (accepted.length + rej.length === 0) break; // server ignored the batch; avoid a tight loop
    if (batch.length < BATCH_SIZE) break;
  }
  return { pushed, rejected };
}

interface PullResponse {
  serverTime?: string;
  flags?: RemoteFlag[];
  bookmarks?: RemoteBookmark[];
  readingProgress?: RemoteReadingProgress[];
  mockTests?: { sessionId: string; score: number; passed: boolean; total: number; completedAt: string }[];
}

async function pull(): Promise<number> {
  const since = (await getMeta(META.lastPulledAt)) ?? "1970-01-01T00:00:00Z";
  const res = await apiClient.get("/v1/sync/pull", { params: { since }, timeout: 30000 });
  const body: PullResponse = res.data?.data ?? res.data ?? {};
  let merged = await mergeRemoteState({
    flags: body.flags,
    bookmarks: body.bookmarks,
    readingProgress: body.readingProgress,
  });
  if (body.mockTests?.length) {
    const db = await getUserDb();
    for (const m of body.mockTests) {
      const at = Date.parse(m.completedAt);
      if (!m.sessionId || !Number.isFinite(at)) continue;
      // Tests taken on another device or the web, for history only (no questions stored).
      const r = await db.runAsync(
        `INSERT OR IGNORE INTO mock_sessions (id, config_id, licence_category_id, question_ids, option_order, answers, marked,
           current_index, duration_sec, pass_mark, started_at, deadline_at, status, score, passed, total, completed_at, free_use)
         VALUES (?, 0, 0, '[]', '{}', '{}', '[]', 0, 0, 0, ?, ?, 'completed', ?, ?, ?, ?, 0)`,
        m.sessionId,
        at,
        at,
        m.score,
        m.passed ? 1 : 0,
        m.total,
        at,
      );
      merged += r.changes;
    }
    notify("mock");
  }
  if (body.serverTime) {
    await setMeta(META.lastPulledAt, body.serverTime);
    await recordServerTime(body.serverTime);
  }
  return merged;
}

async function doSync(reason: SyncReason): Promise<SyncResult> {
  const store = useOfflineStore.getState();
  const result: SyncResult = { ok: false, pushed: 0, rejected: 0, merged: 0 };
  if (!(await isOnline())) return { ...result, skipped: "offline" };
  if (!hasServerSession()) return { ...result, skipped: "no-session" };

  store.set({ syncing: true, syncError: null });
  try {
    const deviceId = await getDeviceId();

    if (reason === "payment" || reason === "login" || (await leaseRefreshDue())) {
      try {
        await fetchLease();
      } catch (e) {
        if (e instanceof DeviceRevokedError) throw e;
        if (__DEV__) console.log("[sync] lease refresh failed:", describe(e));
      }
      refreshPublicKeys().catch(() => {});
    }

    const pushed = await pushAll(deviceId);
    result.pushed = pushed.pushed;
    result.rejected = pushed.rejected;
    result.merged = await pull();
    result.ok = true;

    const now = Date.now();
    await setMeta(META.lastSyncedAt, now);
    await resetBackoff();
    useOfflineStore.getState().set({ lastSyncedAt: now, syncing: false, syncError: null });
    return result;
  } catch (e) {
    const msg = e instanceof DeviceRevokedError ? "DEVICE_REVOKED" : describe(e);
    if (__DEV__) console.log(`[sync] failed (${reason}):`, msg);
    useOfflineStore.getState().set({ syncing: false, syncError: msg });
    if (!(e instanceof DeviceRevokedError)) await scheduleRetry();
    return { ...result, error: msg };
  } finally {
    refreshOutboxCount().catch(() => {});
  }
}

/** Single-flight sync. Manual/payment/mock/login triggers bypass the backoff window. */
export function runSync(reason: SyncReason): Promise<SyncResult> {
  // A sign-in or payment must get its own run (new account, new lease); a run that started before it
  // may still have used the old session, so it runs again once that one is done.
  if (running && (reason === "login" || reason === "payment")) {
    return running.catch(() => undefined).then(() => runSync(reason));
  }
  if (running) return running.then(() => ({ ok: false, skipped: "busy", pushed: 0, rejected: 0, merged: 0 }));
  const bypass = reason === "manual" || reason === "payment" || reason === "mock" || reason === "login" || reason === "retry";
  if (!bypass && Date.now() < nextAllowedAt) {
    return Promise.resolve({ ok: false, skipped: "backoff", pushed: 0, rejected: 0, merged: 0 });
  }
  running = doSync(reason).finally(() => {
    running = null;
  });
  return running;
}

/** Wire foreground + reconnect triggers. Returns an unsubscribe function. */
export function startSyncTriggers(): () => void {
  let lastState: AppStateStatus = AppState.currentState;
  const appSub = AppState.addEventListener("change", (next) => {
    if (lastState.match(/inactive|background/) && next === "active") runSync("foreground").catch(() => {});
    lastState = next;
  });
  let wasOnline: boolean | null = null;
  const netUnsub = NetInfo.addEventListener((s) => {
    const online = s.isConnected !== false && s.isInternetReachable !== false;
    if (wasOnline === false && online) runSync("reconnect").catch(() => {});
    wasOnline = online;
  });
  return () => {
    appSub.remove();
    netUnsub();
    if (retryTimer) clearTimeout(retryTimer);
  };
}

/** Restore the persisted "last synced" time into the store at boot. */
export async function hydrateSyncState(): Promise<void> {
  const last = await getMetaNumber(META.lastSyncedAt);
  useOfflineStore.getState().set({ lastSyncedAt: last });
  await refreshOutboxCount();
}
