import { useState, useCallback } from "react";
import { loginUser } from "@/services/auth/authService";
import { useAuthStore } from "@/store/auth";
import { extractAuthError } from "@/utils/validation";
import { clearUserDataOnSignIn } from "@/utils/dataClear";

interface UseSignInReturn {
  isLoading: boolean;
  error: string | null;
  signIn: (email: string, password: string) => Promise<boolean>;
  clearError: () => void;
}

/**
 * Hook that orchestrates the email/password sign-in flow.
 * Calls the backend, saves tokens + metadata, and updates auth store.
 */
export function useSignIn(): UseSignInReturn {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setAuthFromResponse = useAuthStore((s) => s.setAuthFromResponse);
  const isGuest = useAuthStore((s) => s.isGuest);

  const signIn = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await loginUser({ email: email.trim(), password });
        
        // Clear old guest data if transitioning from guest to user
        if (isGuest) {
          clearUserDataOnSignIn();
        }
        
        await setAuthFromResponse(response);

        return true;
      } catch (err) {
        setError(extractAuthError(err, "auth.errors.loginFailed"));
        return false;
      } finally {
        setIsLoading(false);
      }
    },
    [setAuthFromResponse, isGuest],
  );

  const clearError = useCallback(() => setError(null), []);

  return { isLoading, error, signIn, clearError };
}
