/**
 * Hook that exposes mobile subscription status from the subscription store.
 *
 * This is the single source of truth for mobile paid-feature access.
 * Subscription is active when the backend /users/me profile reports an
 * active subscription.
 *
 * Loading is true while the backend subscription check is still being
 * resolved, so the UI does not prematurely show a paywall.
 */

import { useSubscriptionStore } from "@/store/subscription";
import { useSubscription } from "@/hooks/useSubscription";

interface MobileSubscriptionStatus {
  /** Whether the user has an active subscription (backend) */
  hasActiveMobileSubscription: boolean;
  /** Whether the subscription status is currently being loaded */
  isLoading: boolean;
  /** Error from fetching subscription status */
  error: Error | null;
  /** Refresh the subscription status */
  refresh: () => void;
}

export function useMobileSubscriptionStatus(): MobileSubscriptionStatus {
  const isPremium = useSubscriptionStore((s) => s.isPremium);
  const backendSubscriptionChecked = useSubscriptionStore(
    (s) => s.backendSubscriptionChecked,
  );
  const storeIsLoading = useSubscriptionStore((s) => s.isLoading);
  const errorStr = useSubscriptionStore((s) => s.error);
  const { refresh } = useSubscription();

  // Still loading if:
  // - a subscription operation is in progress, OR
  // - the backend hasn't been checked yet
  const isLoading = storeIsLoading || !backendSubscriptionChecked;

  return {
    hasActiveMobileSubscription: isPremium,
    isLoading,
    error: errorStr ? new Error(errorStr) : null,
    refresh,
  };
}
