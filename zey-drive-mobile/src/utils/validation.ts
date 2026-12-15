// ── Email ──────────────────────────────────────────────────────────────

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email.trim());
}

// ── Password (mirrors backend: 8-128 chars, upper, lower, digit, special) ──

const PASSWORD_MIN = 8;
const PASSWORD_MAX = 128;
const HAS_UPPERCASE = /[A-Z]/;
const HAS_LOWERCASE = /[a-z]/;
const HAS_DIGIT = /\d/;
const HAS_SPECIAL = /[@$!%*?&]/;

export interface PasswordValidation {
  valid: boolean;
  tooShort: boolean;
  tooLong: boolean;
  missingUppercase: boolean;
  missingLowercase: boolean;
  missingDigit: boolean;
  missingSpecial: boolean;
}

export function validatePassword(password: string): PasswordValidation {
  const tooShort = password.length < PASSWORD_MIN;
  const tooLong = password.length > PASSWORD_MAX;
  const missingUppercase = !HAS_UPPERCASE.test(password);
  const missingLowercase = !HAS_LOWERCASE.test(password);
  const missingDigit = !HAS_DIGIT.test(password);
  const missingSpecial = !HAS_SPECIAL.test(password);

  const valid =
    !tooShort &&
    !tooLong &&
    !missingUppercase &&
    !missingLowercase &&
    !missingDigit &&
    !missingSpecial;

  return {
    valid,
    tooShort,
    tooLong,
    missingUppercase,
    missingLowercase,
    missingDigit,
    missingSpecial,
  };
}

// ── Helpers ────────────────────────────────────────────────────────────

/**
 * Extract a user-friendly error message from an Axios error response.
 * Falls back to a generic message when the response shape is unexpected.
 */
export function extractAuthError(error: unknown, fallback: string): string {
  // The server's text is English only; this one is translated.
  if (extractAuthErrorCode(error) === "ACCOUNT_DEACTIVATED") return "auth.errors.accountDeactivated";

  if (error && typeof error === "object") {
    const axiosError = error as {
      response?: { data?: { error?: { message?: string }; message?: string } };
      message?: string;
    };

    const backendError = axiosError.response?.data?.error?.message;
    if (backendError) return backendError;

    const backendMessage = axiosError.response?.data?.message;
    if (backendMessage) return backendMessage;

    if (axiosError.message === "Network Error") return "NETWORK_ERROR";
  }

  return fallback;
}

/**
 * Extract a backend error code (e.g. "EMAIL_ALREADY_EXISTS") from an Axios error.
 */
export function extractAuthErrorCode(error: unknown): string | null {
  if (error && typeof error === "object") {
    const axiosError = error as {
      response?: { data?: { error?: { code?: string } } };
    };
    return axiosError.response?.data?.error?.code ?? null;
  }
  return null;
}

/**
 * Check if an Axios error represents a provider conflict (HTTP 409).
 * This occurs when a user tries to link Google and Apple to the same email.
 */
export function isProviderConflictError(error: unknown): boolean {
  if (error && typeof error === "object") {
    const axiosError = error as {
      response?: { status?: number };
    };
    return axiosError.response?.status === 409;
  }
  return false;
}
