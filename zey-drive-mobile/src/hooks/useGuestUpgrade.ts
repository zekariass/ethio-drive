import { useState, useCallback } from "react";
import { upgradeGuestAccount } from "@/services/auth/authService";
import {
  getGoogleIdToken,
  googleFailureDetail,
  getAppleIdToken,
} from "@/services/auth/socialAuthService";
import { useAuthStore } from "@/store/auth";
import { useJurisdictionStore } from "@/store/jurisdiction";
import { extractAuthError, isProviderConflictError } from "@/utils/validation";
import { clearUserDataOnSignIn } from "@/utils/dataClear";
import type { GuestUpgradeProvider } from "@/types/auth";

interface UseGuestUpgradeReturn {
  isLoading: boolean;
  error: string | null;
  /** Upgrade guest via email: calls POST /auth/upgrade with provider=email */
  upgradeWithEmail: (
    email: string,
    password: string,
    fullName?: string,
  ) => Promise<boolean>;
  /** Upgrade guest via Google: obtains ID token, calls POST /auth/google */
  upgradeWithGoogle: () => Promise<boolean>;
  /** Upgrade guest via Apple: obtains identity token, calls POST /auth/apple */
  upgradeWithApple: () => Promise<boolean>;
  clearError: () => void;
}

/**
 * Hook that orchestrates guest-account upgrade flows.
 * After a successful upgrade the auth store transitions from guest → user.
 */
export function useGuestUpgrade(): UseGuestUpgradeReturn {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setAuthFromResponse = useAuthStore((s) => s.setAuthFromResponse);
  const jurisdictionId = useJurisdictionStore((s) => s.jurisdiction?.id ?? null);

  const upgradeWithEmail = useCallback(
    async (
      email: string,
      password: string,
      fullName?: string,
    ): Promise<boolean> => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await upgradeGuestAccount({
          provider: "email" as GuestUpgradeProvider,
          email: email.trim(),
          password,
          fullName: fullName?.trim() || null,
          jurisdictionId,
          languageIds: [],
        });
        // Clear old guest data only after upgrade succeeds
        clearUserDataOnSignIn();
        await setAuthFromResponse(response);
        return true;
      } catch (err) {
        setError(extractAuthError(err, "auth.errors.upgradeFailed"));
        return false;
      } finally {
        setIsLoading(false);
      }
    },
    [setAuthFromResponse, jurisdictionId],
  );

  const upgradeWithGoogle = useCallback(async (): Promise<boolean> => {
    setIsLoading(true);
    setError(null);

    try {
      const idToken = await getGoogleIdToken();
      const response = await upgradeGuestAccount({
        provider: "google",
        idToken,
        jurisdictionId,
        languageIds: [],
      });
      // Clear old guest data only after upgrade succeeds
      clearUserDataOnSignIn();
      await setAuthFromResponse(response);
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg === "GOOGLE_SIGN_IN_CANCELLED") {
        // User dismissed the modal — not an error
        return false;
      }
      if (msg === "GOOGLE_NOT_CONFIGURED" || msg === "GOOGLE_SDK_UNAVAILABLE") {
        setError("auth.errors.googleNotConfigured");
      } else if (isProviderConflictError(err)) {
        setError("auth.errors.providerConflict");
      } else {
        const detail = googleFailureDetail(err);
        setError(detail ? `auth.errors.googleFailed|${detail}` : extractAuthError(err, "auth.errors.googleFailed"));
      }
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [setAuthFromResponse, jurisdictionId]);

  const upgradeWithApple = useCallback(async (): Promise<boolean> => {
    setIsLoading(true);
    setError(null);

    try {
      const idToken = await getAppleIdToken();
      const response = await upgradeGuestAccount({
        provider: "apple",
        idToken,
        jurisdictionId,
        languageIds: [],
      });
      // Clear old guest data only after upgrade succeeds
      clearUserDataOnSignIn();
      await setAuthFromResponse(response);
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg === "APPLE_SIGN_IN_CANCELLED") {
        // User dismissed the modal — not an error
        return false;
      }
      if (msg === "APPLE_NOT_AVAILABLE" || msg === "APPLE_SDK_UNAVAILABLE") {
        setError("auth.errors.appleNotAvailable");
      } else if (isProviderConflictError(err)) {
        setError("auth.errors.providerConflict");
      } else {
        setError(extractAuthError(err, "auth.errors.appleFailed"));
      }
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [setAuthFromResponse, jurisdictionId]);

  const clearError = useCallback(() => setError(null), []);

  return {
    isLoading,
    error,
    upgradeWithEmail,
    upgradeWithGoogle,
    upgradeWithApple,
    clearError,
  };
}
