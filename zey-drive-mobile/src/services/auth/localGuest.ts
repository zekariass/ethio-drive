/**
 * Offline-first identity (M-2).
 *
 * The first launch must work without network, so when the server guest cannot
 * be created the app runs as a *local guest* (`userId = "local:<uuid>"`). All
 * learning data lives in user.db (device-scoped) and its outbox, so nothing is
 * lost: as soon as the network returns a real guest is created, the session
 * switches to it, and the outbox is pushed under that account.
 */
import * as Crypto from "expo-crypto";
import { fetchJurisdictionLanguages } from "@/api";
import { createGuestUser } from "@/services/auth/authService";
import { sessionStorage } from "@/services/auth/sessionStorage";
import { useAuthStore } from "@/store/auth";
import { runSync } from "@/offline/sync";
import { LOCAL_USER_PREFIX, isLocalUserId, isNetworkError } from "./offlineAuth";

export { LOCAL_USER_PREFIX, isLocalUserId, isNetworkError } from "./offlineAuth";

/** Start (or keep) a local-only guest session. */
export async function startLocalGuestSession(): Promise<string> {
  const existing = useAuthStore.getState().userId;
  const userId = isLocalUserId(existing) ? existing! : `${LOCAL_USER_PREFIX}${Crypto.randomUUID()}`;
  await sessionStorage.setSessionMetadata({ userType: "guest", userId, guest: true });
  useAuthStore.getState().setGuestSession(userId);
  if (__DEV__) console.log("[LocalGuest] running offline as", userId);
  return userId;
}

let upgrading: Promise<boolean> | null = null;

/**
 * Replace a local guest with a real server guest. Safe to call repeatedly
 * (single-flight); returns true when the session is now server-backed.
 */
export function upgradeLocalGuest(jurisdictionId: number): Promise<boolean> {
  if (!isLocalUserId(useAuthStore.getState().userId)) return Promise.resolve(true);
  if (upgrading) return upgrading;
  upgrading = (async () => {
    try {
      const languages = await fetchJurisdictionLanguages(jurisdictionId);
      const authResponse = await createGuestUser({
        jurisdictionId,
        languageIds: (languages ?? []).map((l) => l.id),
      });
      // Still local? (the user may have signed in meanwhile)
      if (!isLocalUserId(useAuthStore.getState().userId)) return true;
      await useAuthStore.getState().setAuthFromResponse(authResponse);
      if (__DEV__) console.log("[LocalGuest] upgraded to server guest", authResponse.userId);
      // Push the offline outbox and fetch a lease under the new account.
      runSync("login").catch(() => {});
      return true;
    } catch (e) {
      if (__DEV__) console.log("[LocalGuest] upgrade failed:", isNetworkError(e) ? "offline" : e);
      return false;
    } finally {
      upgrading = null;
    }
  })();
  return upgrading;
}
