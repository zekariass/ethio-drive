import { useState, useCallback, useRef, useEffect } from "react";
import { requestEmailCode, verifyEmailCode } from "@/services/auth/authService";
import { useAuthStore } from "@/store/auth";
import { useJurisdictionStore } from "@/store/jurisdiction";
import { clearUserDataOnSignIn } from "@/utils/dataClear";
import { extractAuthError, extractAuthErrorCode } from "@/utils/validation";
import type { EmailCodeResponse } from "@/types/auth";

// ── Helpers ─────────────────────────────────────────────────────────

function extractHttpStatus(error: unknown): number | null {
  if (error && typeof error === "object") {
    const e = error as { response?: { status?: number } };
    return e.response?.status ?? null;
  }
  return null;
}

/** extractAuthError, with "no connection" shown as a translated message. */
function errorText(error: unknown, fallback: string): string {
  const msg = extractAuthError(error, fallback);
  return msg === "NETWORK_ERROR" ? "auth.phoneOtp.errors.networkError" : msg;
}

// ── Hook ─────────────────────────────────────────────────────────────

export interface UseEmailCodeReturn {
  /** True while an API call is in flight. */
  isLoading: boolean;
  /** Human-readable error (or i18n key) for the email input step. */
  requestError: string | null;
  /** Human-readable error (or i18n key) for the code step. */
  verifyError: string | null;
  /** Seconds remaining before the resend button is enabled. 0 = enabled. */
  resendCountdown: number;
  /** True when the user has exceeded max code attempts and must request a new one. */
  mustResend: boolean;
  /**
   * Ask the server how this email signs in. method "code": a code was emailed;
   * "password": a store-review account (nothing sent). Returns null on error.
   */
  requestCode: (email: string) => Promise<EmailCodeResponse | null>;
  /** Verify the emailed code. Returns true when authentication succeeded. */
  verifyCode: (email: string, code: string) => Promise<boolean>;
  /** Send a new code (resets the verify error). Returns true when a code was sent. */
  resendCode: (email: string) => Promise<boolean>;
  /** Clear the request-step error. */
  clearRequestError: () => void;
  /** Clear the verify-step error. */
  clearVerifyError: () => void;
}

/**
 * Email + 6-digit code sign-in; mirrors usePhoneOtp.
 * initialCooldownSeconds: the cooldown the request step already received, so the
 * code screen does not offer "Resend" straight away.
 */
export function useEmailCode(initialCooldownSeconds = 0): UseEmailCodeReturn {
  const [isLoading, setIsLoading] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [resendCountdown, setResendCountdown] = useState(0);
  const [mustResend, setMustResend] = useState(false);

  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const setAuthFromResponse = useAuthStore((s) => s.setAuthFromResponse);
  const isGuest = useAuthStore((s) => s.isGuest);
  const currentUserId = useAuthStore((s) => s.userId);
  const jurisdictionId = useJurisdictionStore((s) => s.jurisdiction?.id ?? null);

  // ── Countdown ticker ──────────────────────────────────────────────

  const startCountdown = useCallback((seconds: number) => {
    if (countdownRef.current) clearInterval(countdownRef.current);
    if (!(seconds > 0)) {
      countdownRef.current = null;
      setResendCountdown(0);
      return;
    }
    setResendCountdown(seconds);
    countdownRef.current = setInterval(() => {
      setResendCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(countdownRef.current!);
          countdownRef.current = null;
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, []);

  useEffect(() => {
    if (initialCooldownSeconds > 0) startCountdown(initialCooldownSeconds);
    return () => {
      if (countdownRef.current) clearInterval(countdownRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Request code ──────────────────────────────────────────────────

  const requestCode = useCallback(
    async (email: string): Promise<EmailCodeResponse | null> => {
      setIsLoading(true);
      setRequestError(null);

      try {
        const result = await requestEmailCode({ email });
        if (result.method === "code") startCountdown(result.resendCooldownSeconds);
        return result;
      } catch (err) {
        const status = extractHttpStatus(err);
        const code = extractAuthErrorCode(err);
        if (code === "AUTH_METHOD_DISABLED") {
          setRequestError("auth.emailCode.errors.disabled");
        } else if (status === 429) {
          const msg = errorText(err, "auth.phoneOtp.errors.rateLimited");
          setRequestError(msg);
          // Backend may still send a wait time; honour it by parsing seconds
          const match = (msg ?? "").match(/(\d+)\s*second/i);
          if (match) startCountdown(parseInt(match[1], 10));
        } else if (status === 400) {
          setRequestError(errorText(err, "auth.validation.emailInvalid"));
        } else {
          setRequestError(errorText(err, "auth.phoneOtp.errors.requestFailed"));
        }
        return null;
      } finally {
        setIsLoading(false);
      }
    },
    [startCountdown],
  );

  // ── Verify code ───────────────────────────────────────────────────

  const verifyCode = useCallback(
    async (email: string, code: string): Promise<boolean> => {
      setIsLoading(true);
      setVerifyError(null);

      try {
        // A signed-in guest is upgraded on the server (same user id, progress kept).
        const response = await verifyEmailCode({ email, code, jurisdictionId });

        if (isGuest && response.userId !== currentUserId) {
          // Signed in to a different (existing) account: drop the guest's local data.
          clearUserDataOnSignIn();
        }

        await setAuthFromResponse(response);
        return true;
      } catch (err) {
        const status = extractHttpStatus(err);
        const errCode = extractAuthErrorCode(err);

        if (status === 401) {
          setVerifyError(errorText(err, "auth.phoneOtp.errors.invalidOtp"));
        } else if (status === 429) {
          setVerifyError(errorText(err, "auth.phoneOtp.errors.tooManyAttempts"));
          if (errCode === "TOO_MANY_REQUESTS") {
            setMustResend(true);
          }
        } else if (errCode === "AUTH_METHOD_DISABLED") {
          setVerifyError("auth.emailCode.errors.disabled");
        } else if (status === 400) {
          setVerifyError(errorText(err, "auth.phoneOtp.errors.validationError"));
        } else {
          setVerifyError(errorText(err, "auth.phoneOtp.errors.verifyFailed"));
        }
        return false;
      } finally {
        setIsLoading(false);
      }
    },
    [isGuest, currentUserId, jurisdictionId, setAuthFromResponse],
  );

  // ── Resend code ───────────────────────────────────────────────────

  const resendCode = useCallback(
    async (email: string): Promise<boolean> => {
      setVerifyError(null);
      setMustResend(false);
      const result = await requestCode(email);
      return result?.method === "code";
    },
    [requestCode],
  );

  // ── Clear helpers ─────────────────────────────────────────────────

  const clearRequestError = useCallback(() => setRequestError(null), []);
  const clearVerifyError = useCallback(() => setVerifyError(null), []);

  return {
    isLoading,
    requestError,
    verifyError,
    resendCountdown,
    mustResend,
    requestCode,
    verifyCode,
    resendCode,
    clearRequestError,
    clearVerifyError,
  };
}
