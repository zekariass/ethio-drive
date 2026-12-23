import { queryClient } from "@/config/queryClient";
import { useUserStore } from "@/store/user";
import { useFlaggedQuestionsStore } from "@/store/flagged-questions";
import { useTrafficSignsStore } from "@/store/traffic-signs";
import { useSubscriptionStore } from "@/store/subscription";
import { useRevisionStore } from "@/store/revision";
import { useComplianceStore } from "@/store/compliance";
import { useMockTestStore } from "@/store/mock-test";
import { clearLease } from "@/offline/lease";
import { runSync } from "@/offline/sync";
import { clearUserData } from "@/offline/repos/userRepo";
import { useAuthStore } from "@/store/auth";

/**
 * Clears all user-specific cached data when transitioning from guest to user.
 * This ensures that old guest data is not displayed after sign-in/upgrade.
 *
 * This function:
 * - Resets all Zustand stores that contain user-specific data
 * - Clears the React Query cache so screens re-fetch fresh data
 */
export function clearUserDataOnSignIn(): void {
  // Reset Zustand stores that hold user-specific data
  useUserStore.getState().reset();
  useFlaggedQuestionsStore.getState().reset();
  useTrafficSignsStore.getState().reset();
  useSubscriptionStore.getState().reset();
  useRevisionStore.getState().resetSession();
  useComplianceStore.getState().reset();
  useMockTestStore.getState().clearTest();

  // Clear React Query cache so all queries re-fetch with new auth
  queryClient.clear();

  // M-2: the offline lease belongs to the previous identity. Drop it and fetch
  // one for the new account (also pushes the device outbox under that account).
  clearLease()
    .then(() => runSync("login"))
    .catch(() => {});
}

let watchingAccounts = false;

/**
 * When a different registered account signs in on this device (A signed out, B signs in), drop A's
 * local data: progress, flags, bookmarks, the outbox (its events must not be pushed under B) and,
 * above all, A's premium lease, which would otherwise keep B premium until it expires. Runs once
 * B's tokens are stored, so the sync that follows fetches B's own lease. Call once at app start.
 */
export function watchAccountSwitch(): void {
  if (watchingAccounts) return;
  watchingAccounts = true;
  useAuthStore.subscribe((state, prev) => {
    const switched =
      state.authStatus === "authenticated" &&
      state.userType === "user" &&
      !!state.userId &&
      prev.userType === "user" &&
      !!prev.userId &&
      prev.userId !== state.userId;
    if (!switched) return;
    clearUserData()
      .catch(() => {})
      .finally(() => clearUserDataOnSignIn());
  });
}
