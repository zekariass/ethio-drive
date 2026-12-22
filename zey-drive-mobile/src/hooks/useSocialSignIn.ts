import { useState, useCallback } from "react";
import { loginWithGoogle, loginWithApple, upgradeGuestAccount } from "@/services/auth/authService";
import {
  getGoogleIdToken,
  googleFailureDetail,
  getAppleIdToken,
} from "@/services/auth/socialAuthService";
import { useAuthStore } from "@/store/auth";
import { useJurisdictionStore } from "@/store/jurisdiction";
import { extractAuthError, isProviderConflictError } from "@/utils/validation";
import { clearUserDataOnSignIn } from "@/utils/dataClear";
import { isLocalUserId } from "@/services/auth/offlineAuth";
import type { AuthResponse } from "@/types/auth";

interface UseSocialSignInReturn {
  isLoading: boolean;
  error: string | null;
  signInWithGoogle: () => Promise<boolean>;
  signInWithApple: () => Promise<boolean>;
  clearError: () => void;
}

/**
 * Hook that orchestrates social sign-in flows (Google / Apple).
 * Obtains the native ID token, sends it to the backend, saves auth state.
 */
export function useSocialSignIn(): UseSocialSignInReturn {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setAuthFromResponse = useAuthStore((s) => s.setAuthFromResponse);
  const jurisdictionId = useJurisdictionStore((s) => s.jurisdiction?.id ?? null);
  const isGuest = useAuthStore((s) => s.isGuest);
  // An offline ("local:") guest has no server account to upgrade, so it signs in normally.
  const isServerGuest = useAuthStore((s) => s.isGuest && !isLocalUserId(s.userId));

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setIsLoading(true);
    setError(null);

    try {
      const idToken = await getGoogleIdToken();

      let response;
      if (isServerGuest) {
        // Guest → upgrade via POST /auth/upgrade
        response = await upgradeGuestAccount({
          provider: "google",
          idToken,
          jurisdictionId,
          languageIds: [],
        });
        clearUserDataOnSignIn();
      } else {
        response = await loginWithGoogle({
          idToken,
          jurisdictionId,
          languageIds: [],
        });
        if (isGuest) clearUserDataOnSignIn();
      }
      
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
  }, [setAuthFromResponse, jurisdictionId, isGuest, isServerGuest]);

  const signInWithApple = useCallback(async (): Promise<boolean> => {
    setIsLoading(true);
    setError(null);

    try {
      const idToken = await getAppleIdToken();

      let response;
      if (isServerGuest) {
        // Guest → upgrade via POST /auth/upgrade
        response = await upgradeGuestAccount({
          provider: "apple",
          idToken,
          jurisdictionId,
          languageIds: [],
        });
        clearUserDataOnSignIn();
      } else {
        response = await loginWithApple({
          idToken,
          jurisdictionId,
          languageIds: [],
        });
        if (isGuest) clearUserDataOnSignIn();
      }
      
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
  }, [setAuthFromResponse, jurisdictionId, isGuest, isServerGuest]);

  const clearError = useCallback(() => setError(null), []);

  return {
    isLoading,
    error,
    signInWithGoogle,
    signInWithApple,
    clearError,
  };
}
