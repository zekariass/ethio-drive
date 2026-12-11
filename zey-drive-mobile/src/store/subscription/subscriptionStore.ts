import { create } from "zustand";
import type { BackendSubscription } from "@/types/profile";
import type { EntitlementInfo } from "@/types/billing";

interface SubscriptionState {
  /** Whether the user has an active subscription (backend entitlement) */
  isPremium: boolean;
  /** Whether the backend subscription check has completed at least once */
  backendSubscriptionChecked: boolean;
  /** Raw backend subscription data (if available) */
  backendSubscription: BackendSubscription | null;
  /** Entitlement info from a succeeded payment (if available) */
  entitlement: EntitlementInfo | null;
  /** Loading state for subscription operations */
  isLoading: boolean;
  /** Latest error from subscription operations */
  error: string | null;
  /** Timestamp of last successful subscription refresh */
  lastUpdatedAt: number | null;

  // ── Actions ────────────────────────────────────────────────────────

  /** Set backend subscription result from /users/me */
  setBackendSubscription: (subscription: BackendSubscription | null) => void;

  /** Set entitlement info from a succeeded payment */
  setEntitlement: (entitlement: EntitlementInfo | null) => void;

  /** Mark premium state as unknown (e.g. after logout) */
  markPremiumUnknown: () => void;

  /** Set loading state */
  setLoading: (loading: boolean) => void;

  /** Set error */
  setError: (error: string | null) => void;

  /** Full reset — for app data clear */
  reset: () => void;
}

const initialState = {
  isPremium: false,
  backendSubscriptionChecked: false,
  backendSubscription: null as BackendSubscription | null,
  entitlement: null as EntitlementInfo | null,
  isLoading: false,
  error: null as string | null,
  lastUpdatedAt: null as number | null,
};

export const useSubscriptionStore = create<SubscriptionState>()((set) => ({
  ...initialState,

  setBackendSubscription: (subscription) =>
    set({
      backendSubscriptionChecked: true,
      backendSubscription: subscription,
      isPremium: subscription?.isActive === true,
      error: null,
      lastUpdatedAt: Date.now(),
    }),

  setEntitlement: (entitlement) =>
    set({
      entitlement,
      isPremium:
        entitlement?.entitlementStatus === "active" ||
        entitlement?.entitlementStatus === "active_recurring",
      error: null,
      lastUpdatedAt: Date.now(),
    }),

  markPremiumUnknown: () =>
    set({
      isPremium: false,
      backendSubscriptionChecked: false,
      backendSubscription: null,
      entitlement: null,
      error: null,
      lastUpdatedAt: null,
    }),

  setLoading: (loading) => set({ isLoading: loading }),

  setError: (error) => set({ error, isLoading: false }),

  reset: () => set(initialState),
}));
