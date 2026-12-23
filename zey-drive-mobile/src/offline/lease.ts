/**
 * Offline entitlement lease (CONTRACT §6): fetch, store, verify, evaluate.
 *
 * Checks: signature valid (bundled or fetched public keys), `did` = this
 * device, now ≤ lease_until, and the clock is not more than 24 h behind the
 * stored max(seen srv_time, last local now). Any failure → free tier.
 */
import { Platform } from "react-native";
import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import { isAxiosError } from "axios";
import { apiClient } from "@/api/client";
import {
  BUNDLED_LICENSE_KEYS,
  CLOCK_SKEW_TOLERANCE_MS,
  LEASE_REFRESH_AGE_MS,
  LEASE_RENEW_WINDOW_MS,
  type LicensePublicKey,
} from "@/config/license";
import { getUserDb } from "./db";
import { notify } from "./events";
import { uuid } from "./ids";
import { verifyEdDsaJws } from "./jws";
import { META, getMetaJson, getMetaNumber, setMeta, setMetaJson } from "./meta";
import { useOfflineStore } from "./store";

export type LeaseStatus = "ok" | "expired" | "clock" | "none";

export interface LeaseClaims {
  sub: string;
  did: string;
  premium: boolean;
  ent?: { pkg: string; exp: string }[];
  free?: { topicIds?: number[]; bookIds?: number[]; mockTests?: number; mockTestsUsed?: number };
  iat?: number;
  lease_until: number;
  srv_time?: number;
}

export interface LeaseResponse {
  token: string;
  keyId?: string;
  serverTime?: string;
}

const DEVICE_ID_KEY = "zd_device_id";
let cachedDeviceId: string | null = null;

/** A UUID created once per install and kept in SecureStore (CONTRACT §6 deviceId). */
export async function getDeviceId(): Promise<string> {
  if (cachedDeviceId) return cachedDeviceId;
  let id = await SecureStore.getItemAsync(DEVICE_ID_KEY).catch(() => null);
  if (!id) {
    id = uuid();
    await SecureStore.setItemAsync(DEVICE_ID_KEY, id).catch(() => {});
  }
  cachedDeviceId = id;
  setMeta(META.deviceId, id).catch(() => {});
  return id;
}

// ── Keys ──────────────────────────────────────────────────────────────

async function allKeys(): Promise<LicensePublicKey[]> {
  const fetched = await getMetaJson<LicensePublicKey[]>(META.publicKeys, []);
  const seen = new Set<string>();
  return [...fetched, ...BUNDLED_LICENSE_KEYS].filter((k) => {
    const id = `${k.keyId}:${k.publicKey}`;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

/** GET /license/public-keys (public). Only trusted over https outside dev builds. */
export async function refreshPublicKeys(): Promise<void> {
  const base = String(apiClient.defaults.baseURL ?? "");
  if (!__DEV__ && !base.startsWith("https://")) return;
  const res = await apiClient.get("/v1/license/public-keys", { timeout: 10000 });
  const body = res.data?.data ?? res.data;
  if (!Array.isArray(body)) return;
  const keys = body
    .filter((k: any) => k && (k.alg ?? "EdDSA") === "EdDSA" && typeof k.publicKey === "string" && k.keyId)
    .map((k: any) => ({ keyId: String(k.keyId), publicKey: String(k.publicKey) }));
  if (keys.length) await setMetaJson(META.publicKeys, keys);
}

// ── Clock ─────────────────────────────────────────────────────────────

/** Authoritative server time: replaces the stored max-seen time (fixes a clock that was wrong forward). */
export async function recordServerTime(serverTime: string | number | null | undefined): Promise<void> {
  if (serverTime == null) return;
  const ms = typeof serverTime === "number" ? (serverTime < 1e12 ? serverTime * 1000 : serverTime) : Date.parse(serverTime);
  if (!Number.isFinite(ms)) return;
  await setMeta(META.maxSeenTime, Math.max(ms, Math.min(Date.now(), ms + CLOCK_SKEW_TOLERANCE_MS)));
}

// ── Evaluate ──────────────────────────────────────────────────────────

export interface LeaseEvaluation {
  status: LeaseStatus;
  claims: LeaseClaims | null;
  leaseUntil: number | null;
  reason?: string;
}

/** Pure evaluation of verified claims (exported for tests and diagnostics). */
export function evaluateClaims(
  claims: LeaseClaims,
  deviceId: string,
  now: number,
  maxSeen: number | null,
): LeaseEvaluation {
  const leaseUntil = claims.lease_until * 1000;
  if (claims.did !== deviceId) return { status: "none", claims, leaseUntil, reason: "device mismatch" };
  const seen = Math.max(maxSeen ?? 0, (claims.srv_time ?? 0) * 1000);
  if (seen > 0 && now < seen - CLOCK_SKEW_TOLERANCE_MS) {
    return { status: "clock", claims, leaseUntil, reason: "clock set back" };
  }
  if (now > leaseUntil) return { status: "expired", claims, leaseUntil };
  return { status: "ok", claims, leaseUntil };
}

/** Read the stored lease, verify and evaluate it, and publish to the offline store. */
export async function loadLease(): Promise<LeaseEvaluation> {
  const db = await getUserDb();
  const row = await db.getFirstAsync<{ token: string }>("SELECT token FROM lease WHERE id = 1");
  let result: LeaseEvaluation = { status: "none", claims: null, leaseUntil: null };
  if (row?.token) {
    try {
      const { payload } = verifyEdDsaJws<LeaseClaims>(row.token, await allKeys());
      const deviceId = await getDeviceId();
      const now = Date.now();
      const maxSeen = await getMetaNumber(META.maxSeenTime);
      result = evaluateClaims(payload, deviceId, now, maxSeen);
      // Only move the high-water mark forward, and only when the clock looks sane.
      if (result.status !== "clock" && now > (maxSeen ?? 0)) await setMeta(META.maxSeenTime, now);
    } catch (e) {
      result = { status: "none", claims: null, leaseUntil: null, reason: e instanceof Error ? e.message : String(e) };
      if (__DEV__) console.log("[lease] not valid:", result.reason);
    }
  }
  useOfflineStore.getState().setLease({ status: result.status, claims: result.claims, leaseUntil: result.leaseUntil });
  notify("lease");
  return result;
}

/** Persist a lease from /license/lease or /sync/push, then re-evaluate. */
export async function storeLease(lease: LeaseResponse | null | undefined): Promise<LeaseEvaluation | null> {
  if (!lease?.token) return null;
  const db = await getUserDb();
  await db.runAsync(
    `INSERT INTO lease (id, token, key_id, server_time, received_at) VALUES (1, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET token = excluded.token, key_id = excluded.key_id,
       server_time = excluded.server_time, received_at = excluded.received_at`,
    lease.token,
    lease.keyId ?? null,
    lease.serverTime ?? null,
    Date.now(),
  );
  await recordServerTime(lease.serverTime);
  useOfflineStore.getState().setLease({ deviceRevoked: false });
  return loadLease();
}

export async function clearLease(): Promise<void> {
  const db = await getUserDb();
  await db.runAsync("DELETE FROM lease");
  await loadLease();
}

export class DeviceRevokedError extends Error {
  constructor() {
    super("DEVICE_REVOKED");
  }
}

function isDeviceRevoked(e: unknown): boolean {
  if (!isAxiosError(e) || e.response?.status !== 403) return false;
  const d: any = e.response?.data ?? {};
  const code = d?.error?.code ?? d?.code ?? d?.errorCode ?? d?.message;
  return typeof code === "string" && code.includes("DEVICE_REVOKED");
}

function deviceModel(): string {
  const c: any = Platform.constants ?? {};
  return String(c.Model ?? c.model ?? c.systemName ?? Platform.OS);
}

/**
 * The server signed this device out (403 DEVICE_REVOKED, or `deviceRevoked` in a sync answer): Premium ends
 * on this phone now, not when the stored lease would have run out. The free tier stays. A lease that
 * arrives later (support restored the device) clears the flag again.
 */
export async function markDeviceRevoked(): Promise<void> {
  const db = await getUserDb();
  await db.runAsync("DELETE FROM lease");
  useOfflineStore.getState().setLease({ deviceRevoked: true });
  await loadLease();
}

/** POST /license/lease. Throws DeviceRevokedError on 403 DEVICE_REVOKED, after dropping the stored lease. */
export async function fetchLease(): Promise<LeaseEvaluation | null> {
  const deviceId = await getDeviceId();
  await setMeta(META.lastLeaseAttempt, Date.now());
  try {
    const res = await apiClient.post("/v1/license/lease", {
      deviceId,
      platform: Platform.OS,
      model: deviceModel(),
      appVersion: Constants.expoConfig?.version ?? "0.0.0",
    });
    const body: LeaseResponse = res.data?.data ?? res.data;
    return storeLease(body);
  } catch (e) {
    if (isDeviceRevoked(e)) {
      await markDeviceRevoked();
      throw new DeviceRevokedError();
    }
    throw e;
  }
}

/** Whether a lease call is due (none, expiring soon, or older than the refresh age). */
export async function leaseRefreshDue(): Promise<boolean> {
  const db = await getUserDb();
  const row = await db.getFirstAsync<{ received_at: number }>("SELECT received_at FROM lease WHERE id = 1");
  if (!row) return true;
  const { leaseUntil, status } = useOfflineStore.getState().lease;
  if (status !== "ok") return true;
  if (leaseUntil != null && leaseUntil - Date.now() < LEASE_RENEW_WINDOW_MS) return true;
  return Date.now() - row.received_at > LEASE_REFRESH_AGE_MS;
}
