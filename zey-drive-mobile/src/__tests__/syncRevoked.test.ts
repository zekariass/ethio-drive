/**
 * Sync with a device the server signed out, and with events the server failed (CONTRACT §6, §7):
 * the lease is dropped but answers still upload; failed events are kept, counted and sent last.
 */
(globalThis as any).__DEV__ = false;
const posts: { url: string; body: any }[] = [];
let pushAnswer: any;
let leaseRevoked: boolean;
let outbox: { id: string }[];

class FakeDeviceRevokedError extends Error {}

jest.mock("@react-native-community/netinfo", () => ({ fetch: async () => ({ isConnected: true, isInternetReachable: true }) }));
jest.mock("@/store/auth", () => ({ useAuthStore: { getState: () => ({ isAuthenticated: true, userId: "u-1" }) } }));
jest.mock("@/api/client", () => ({
  apiClient: {
    post: async (url: string, body: any) => {
      posts.push({ url, body });
      return { data: pushAnswer };
    },
    get: async () => ({ data: {} }),
  },
}));
jest.mock("@/offline/db", () => ({ getUserDb: jest.fn() }));
jest.mock("@/offline/events", () => ({ notify: jest.fn() }));
jest.mock("@/offline/lease", () => ({
  DeviceRevokedError: FakeDeviceRevokedError,
  fetchLease: jest.fn(async () => {
    if (leaseRevoked) throw new FakeDeviceRevokedError();
    return null;
  }),
  getDeviceId: async () => "device-1",
  leaseRefreshDue: async () => true,
  markDeviceRevoked: jest.fn(async () => {}),
  recordServerTime: jest.fn(async () => {}),
  refreshPublicKeys: jest.fn(async () => {}),
  storeLease: jest.fn(async () => null),
}));
jest.mock("@/offline/meta", () => ({
  META: { syncFailures: "f", serverTime: "s", lastPulledAt: "p", lastSyncedAt: "l" },
  getMeta: async () => null,
  getMetaNumber: async () => 0,
  setMeta: async () => {},
}));
jest.mock("@/offline/outbox", () => ({
  peekBatch: jest.fn(async () => outbox.map((e) => ({ ...e, type: "FLAG_SET", occurredAt: "2026-12-23T00:00:00Z", payload: {} }))),
  removeEvents: jest.fn(async (ids: string[]) => {
    outbox = outbox.filter((e) => !ids.includes(e.id));
  }),
  markAttemptFailed: jest.fn(async () => {}),
  dropExhaustedEvents: jest.fn(async () => 0),
  refreshOutboxCount: jest.fn(async () => 0),
}));
jest.mock("@/offline/repos/userRepo", () => ({ mergeRemoteState: async () => 0 }));

import { markDeviceRevoked } from "@/offline/lease";
import { markAttemptFailed } from "@/offline/outbox";
import { runSync } from "@/offline/sync";
import { useOfflineStore } from "@/offline/store";

beforeEach(() => {
  posts.length = 0;
  leaseRevoked = false;
  outbox = [{ id: "e1" }, { id: "e2" }];
  pushAnswer = { accepted: ["e1", "e2"], rejected: [] };
  jest.clearAllMocks();
});

it("still uploads answers when the lease call says the device was signed out", async () => {
  leaseRevoked = true;
  const r = await runSync("manual");
  expect(posts.map((p) => p.url)).toEqual(["/v1/sync/push"]);
  expect(r.pushed).toBe(2);
  expect(r.error).toBe("DEVICE_REVOKED");
  expect(useOfflineStore.getState().syncError).toBe("DEVICE_REVOKED");
});

it("drops the lease when the sync answer says the device was signed out", async () => {
  pushAnswer = { accepted: ["e1", "e2"], rejected: [], deviceRevoked: true };
  const r = await runSync("manual");
  expect(markDeviceRevoked).toHaveBeenCalledTimes(1);
  expect(r.error).toBe("DEVICE_REVOKED");
});

it("keeps events the server failed, counts the failure and does not resend them in the same run", async () => {
  pushAnswer = { accepted: ["e1"], rejected: [], failed: [{ id: "e2", reason: "RETRY_LATER" }] };
  const r = await runSync("manual");
  expect(r.ok).toBe(true);
  expect(markAttemptFailed).toHaveBeenCalledWith(["e2"], "RETRY_LATER", true);
  expect(outbox).toEqual([{ id: "e2" }]);
  expect(posts).toHaveLength(1);
});
