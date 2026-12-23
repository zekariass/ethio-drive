import { useState, useCallback } from "react";
import { logoutUser } from "@/services/auth/authService";
import { tokenService } from "@/services/auth/tokenService";
import { useAuthStore } from "@/store/auth";
import { useSubscriptionStore } from "@/store/subscription";
import { clearLease } from "@/offline/lease";

interface UseLogoutReturn {
  isLoading: boolean;
  logout: () => Promise<void>;
}

/**
 * Hook that orchestrates the registered-user sign-out flow.
 *
 * 1. Calls POST /auth/logout (best-effort — failures are ignored).
 * 2. Clears tokens from SecureStore.
 * 3. Marks the store as "signedOut" (preserves identity metadata).
 * 4. Marks premium state as unknown and drops the offline premium lease
 *    (it belongs to this account; signed out, the device is on the free tier).
 *
 * Guest users must NOT call this — the UI should not expose sign-out
 * for guests.
 */
export function useLogout(): UseLogoutReturn {
  const [isLoading, setIsLoading] = useState(false);

  const markSignedOut = useAuthStore((s) => s.markSignedOut);
  const markPremiumUnknown = useSubscriptionStore((s) => s.markPremiumUnknown);

  const logout = useCallback(async () => {
    setIsLoading(true);

    try {
      // Best-effort backend logout — don't block on failure
      await logoutUser().catch(() => {});
    } finally {
      // Always clear tokens and update store
      await tokenService.clearTokens();
      markSignedOut();
      markPremiumUnknown();
      await clearLease().catch(() => {});
      setIsLoading(false);
    }
  }, [markSignedOut, markPremiumUnknown]);

  return { isLoading, logout };
}
