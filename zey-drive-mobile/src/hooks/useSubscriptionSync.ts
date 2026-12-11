import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import type { AppStateStatus } from "react-native";
import { useAuthStore } from "@/store/auth";
import { useSubscriptionStore } from "@/store/subscription";
import { checkBackendSubscription } from "@/services/subscriptionService";

/**
 * Syncs subscription status from the backend on:
 * 1. App startup (after auth is ready)
 * 2. App returning to foreground
 *
 * Checks the backend /users/me subscription field.
 */
export function useSubscriptionSync(): void {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const userId = useAuthStore((s) => s.userId);
  const setBackendSubscription = useSubscriptionStore(
    (s) => s.setBackendSubscription,
  );
  const syncedRef = useRef(false);
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);

  // Sync on startup once auth is ready
  useEffect(() => {
    if (!isAuthenticated || !userId) {
      syncedRef.current = false;
      return;
    }
    if (syncedRef.current) return;

    syncedRef.current = true;

    const syncSubscription = async () => {
      try {
        await checkBackendSubscription({ force: true });
        if (__DEV__) {
          console.log("[SubscriptionSync] Backend subscription checked");
        }
      } catch (err) {
        if (__DEV__)
          console.log("[SubscriptionSync] Backend check failed:", err);
      }
    };

    syncSubscription();
  }, [isAuthenticated, userId, setBackendSubscription]);

  // Sync when app comes to foreground
  useEffect(() => {
    if (!isAuthenticated || !userId) return;

    const handleAppState = (nextState: AppStateStatus) => {
      if (
        appStateRef.current.match(/inactive|background/) &&
        nextState === "active"
      ) {
        const syncOnForeground = async () => {
          try {
            await checkBackendSubscription({ force: true });
          } catch {
            // Silent failure
          }
        };

        syncOnForeground();
      }
      appStateRef.current = nextState;
    };

    const subscription = AppState.addEventListener("change", handleAppState);
    return () => subscription.remove();
  }, [isAuthenticated, userId, setBackendSubscription]);
}
