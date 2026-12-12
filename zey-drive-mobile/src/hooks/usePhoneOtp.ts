import { useState, useCallback, useRef, useEffect } from "react";
import { requestPhoneOtp, verifyPhoneOtp } from "@/services/auth/authService";
import { useAuthStore } from "@/store/auth";
import { useJurisdictionStore } from "@/store/jurisdiction";
import { clearUserDataOnSignIn } from "@/utils/dataClear";
import { extractAuthError, extractAuthErrorCode } from "@/utils/validation";

// ── Helpers ─────────────────────────────────────────────────────────

function extractHttpStatus(error: unknown): number | null {
  if (error && typeof error === "object") {
    const e = error as { response?: { status?: number } };
    return e.response?.status ?? null;
  }
  return null;
}

// ── Hook ─────────────────────────────────────────────────────────────

export interface UsePhoneOtpReturn {
  /** True while an API call is in flight. */
  isLoading: boolean;
  /** Human-readable error for the phone input step. */
  requestError: string | null;
  /** Human-readable error for the OTP verification step. */
  verifyError: string | null;
  /** Seconds remaining before the resend button is enabled. 0 = enabled. */
  resendCountdown: number;
  /** True when the user has exceeded max OTP attempts and must request a new one. */
  mustResend: boolean;
  /** Request an OTP for the given phone number. Returns true on success. */
  requestOtp: (phoneNumber: string) => Promise<boolean>;
  /** Verify the OTP. Returns true when authentication succeeded. */
  verifyOtp: (phoneNumber: string, otp: string) => Promise<boolean>;
  /** Resend OTP (same as requestOtp but resets verifyError). */
  resendOtp: (phoneNumber: string) => Promise<boolean>;
  /** Clear the request-step error. */
  clearRequestError: () => void;
  /** Clear the verify-step error. */
  clearVerifyError: () => void;
}

export function usePhoneOtp(): UsePhoneOtpReturn {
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
    return () => {
      if (countdownRef.current) clearInterval(countdownRef.current);
    };
  }, []);

  // ── Request OTP ───────────────────────────────────────────────────

  const requestOtp = useCallback(
    async (phoneNumber: string): Promise<boolean> => {
      setIsLoading(true);
      setRequestError(null);

      try {
        const result = await requestPhoneOtp({ phoneNumber });
        startCountdown(result.resendCooldownSeconds);
        return true;
      } catch (err) {
        const status = extractHttpStatus(err);
        if (status === 429) {
          const msg = extractAuthError(err, "auth.phoneOtp.errors.rateLimited");
          setRequestError(msg);
          // Backend may still send a wait time; honour it by parsing seconds
          const match = (msg ?? "").match(/(\d+)\s*second/i);
          if (match) startCountdown(parseInt(match[1], 10));
        } else {
          setRequestError(extractAuthError(err, "auth.phoneOtp.errors.requestFailed"));
        }
        return false;
      } finally {
        setIsLoading(false);
      }
    },
    [startCountdown],
  );

  // ── Verify OTP ────────────────────────────────────────────────────

  const verifyOtp = useCallback(
    async (phoneNumber: string, otp: string): Promise<boolean> => {
      setIsLoading(true);
      setVerifyError(null);

      try {
        // A signed-in guest is upgraded on the server (same user id, progress kept).
        const response = await verifyPhoneOtp({ phoneNumber, otp, jurisdictionId });

        if (isGuest && response.userId !== currentUserId) {
          // Signed in to a different (existing) account: drop the guest's local data.
          clearUserDataOnSignIn();
        }

        await setAuthFromResponse(response);
        return true;
      } catch (err) {
        const status = extractHttpStatus(err);
        const code = extractAuthErrorCode(err);

        if (status === 401) {
          setVerifyError(extractAuthError(err, "auth.phoneOtp.errors.invalidOtp"));
        } else if (status === 429) {
          const msg = extractAuthError(err, "auth.phoneOtp.errors.tooManyAttempts");
          setVerifyError(msg);
          if (code === "TOO_MANY_REQUESTS") {
            setMustResend(true);
          }
        } else if (status === 400) {
          setVerifyError(extractAuthError(err, "auth.phoneOtp.errors.validationError"));
        } else {
          setVerifyError(extractAuthError(err, "auth.phoneOtp.errors.verifyFailed"));
        }
        return false;
      } finally {
        setIsLoading(false);
      }
    },
    [isGuest, currentUserId, jurisdictionId, setAuthFromResponse],
  );

  // ── Resend OTP ────────────────────────────────────────────────────

  const resendOtp = useCallback(
    async (phoneNumber: string): Promise<boolean> => {
      setVerifyError(null);
      setMustResend(false);
      return requestOtp(phoneNumber);
    },
    [requestOtp],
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
    requestOtp,
    verifyOtp,
    resendOtp,
    clearRequestError,
    clearVerifyError,
  };
}
