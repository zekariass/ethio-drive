import { useAuthStore } from "@/store/auth";
import { useSubscriptionStore } from "@/store/subscription";
import { sessionStorage } from "@/services/auth/sessionStorage";
import { fetchBackendSubscription } from "@/api/profile";
import type { BackendSubscription } from "@/types/profile";

// ── Auth state inspection ────────────────────────────────────────────

export type SubscriptionAuthCase =
  | "registered"
  | "guest"
  | "signedOutWithMetadata"
  | "noSession";

export async function resolveAuthCase(): Promise<SubscriptionAuthCase> {
  const { isAuthenticated, isGuest, userType, userId } =
    useAuthStore.getState();

  if (isAuthenticated && !isGuest) return "registered";
  if (isAuthenticated && isGuest) return "guest";

  // Not authenticated — check persisted metadata
  const metadata = await sessionStorage.getSessionMetadata();

  if (metadata && metadata.userType === "user" && metadata.userId) {
    return "signedOutWithMetadata";
  }

  if (metadata && metadata.userType === "guest" && metadata.userId) {
    // Guest metadata exists but not authenticated — treat as needing re-auth
    return "signedOutWithMetadata";
  }

  return "noSession";
}

export function getCurrentUserId(): string | null {
  return useAuthStore.getState().userId;
}

// ── Backend subscription check ───────────────────────────────────────

/**
 * Check the backend /users/me subscription status.
 * Updates the subscription store with the result.
 * If the store already has a checked backend subscription, reuses it
 * unless `force` is true.
 */
export async function checkBackendSubscription(
  options?: { force?: boolean },
): Promise<BackendSubscription | null> {
  const store = useSubscriptionStore.getState();

  if (store.backendSubscriptionChecked && !options?.force) {
    return store.backendSubscription;
  }

  const subscription = await fetchBackendSubscription();
  useSubscriptionStore.getState().setBackendSubscription(subscription);
  return subscription;
}

// ── Re-exports for convenience ───────────────────────────────────────

export {
  fetchPaymentChannels,
  fetchManualTransferOptions,
  fetchManualTransferMethods,
  fetchSubscriptionPackages,
  createOnlinePayment,
  submitManualTransferVerification,
  getPaymentById,
  getPaymentByReference,
  fetchPaymentHistory,
  BillingApiError,
} from "@/api/billing";
