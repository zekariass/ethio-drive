import axios from "axios";
import { apiClient } from "@/api";
import { ENV } from "@/config";
import { tokenService } from "@/services/auth/tokenService";
import { refreshTokens } from "@/services/auth/refreshService";
import type { ApiResponse } from "@/types";
import type {
  AuthResponse,
  GuestAuthRequest,
  RegisterRequest,
  LoginRequest,
  GuestUpgradeRequest,
  SocialAuthRequest,
  ForgotPasswordRequest,
  ResetPasswordRequest,
  VerifyEmailRequest,
  ChangePasswordRequest,
  RequestOtpRequest,
  PhoneOtpResponse,
  VerifyOtpRequest,
  RequestEmailCodeRequest,
  EmailCodeResponse,
  VerifyEmailCodeRequest,
} from "@/types/auth";

const AUTH_BASE = "/v1/auth";

function unwrap<T>(data: T | undefined | null, label: string): T {
  if (!data) throw new Error(`${label} returned empty data`);
  return data;
}

// ── Guest ──────────────────────────────────────────────────────────────

/** Create a guest session. No email or password required. */
export async function createGuestUser(
  request: GuestAuthRequest,
): Promise<AuthResponse> {
  const response = await apiClient.post<ApiResponse<AuthResponse>>(
    `${AUTH_BASE}/guest`,
    request,
  );
  return unwrap(response.data.data, "Guest user creation");
}

// ── Register ───────────────────────────────────────────────────────────

/** Register a new user account with email/password. */
export async function registerUser(
  request: RegisterRequest,
): Promise<AuthResponse> {
  const response = await apiClient.post<ApiResponse<AuthResponse>>(
    `${AUTH_BASE}/register`,
    request,
  );
  return unwrap(response.data.data, "Registration");
}

// ── Login ──────────────────────────────────────────────────────────────

/** Login with email and password. */
export async function loginUser(
  request: LoginRequest,
): Promise<AuthResponse> {
  const response = await apiClient.post<ApiResponse<AuthResponse>>(
    `${AUTH_BASE}/login`,
    request,
  );
  return unwrap(response.data.data, "Login");
}

// ── Logout ─────────────────────────────────────────────────────────────

/** Logout the authenticated user. Bearer token sent via interceptor. */
export async function logoutUser(): Promise<void> {
  await apiClient.post<ApiResponse<void>>(`${AUTH_BASE}/logout`);
}

// ── Guest Upgrade ──────────────────────────────────────────────────────────────────

/**
 * Dedicated axios instance for the upgrade call.
 * Uses NO interceptors so the token is guaranteed to be exactly what
 * we read from storage — no interference from refresh or retry logic.
 */
const upgradeClient = axios.create({
  baseURL: ENV.API_BASE_URL,
  timeout: 15000,
  headers: { "Content-Type": "application/json" },
});

/**
 * Ensure we have a fresh access token. If the current token will expire
 * within 2 minutes, proactively refresh it before the upgrade call.
 * If the token is already expired and refresh fails, throws immediately.
 */
async function ensureFreshToken(): Promise<string> {
  let accessToken = await tokenService.getAccessToken();

  if (!accessToken) {
    throw new Error("No access token available for guest upgrade");
  }

  // Decode token to check expiry
  let isExpiringSoon = false;
  try {
    const parts = accessToken.split(".");
    if (parts.length === 3) {
      let base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
      const padding = 4 - (base64.length % 4);
      if (padding !== 4) base64 += "=".repeat(padding);
      const payload = JSON.parse(atob(base64));
      if (typeof payload.exp === "number") {
        const expiresMs = payload.exp * 1000;
        const twoMinutes = 120_000;
        isExpiringSoon = Date.now() >= expiresMs - twoMinutes;
      }
    }
  } catch {
    // Can't decode — proceed with current token, let backend decide
  }

  if (isExpiringSoon) {
    if (__DEV__) console.log("[AuthService] Token expiring/expired, refreshing before upgrade");
    const refreshToken = await tokenService.getRefreshToken();
    if (!refreshToken) {
      throw new Error("No refresh token available for guest upgrade");
    }
    // If refresh fails, let the error propagate — don't send an expired token
    const authResponse = await refreshTokens(refreshToken);
    await tokenService.setAccessToken(authResponse.accessToken);
    await tokenService.setRefreshToken(authResponse.refreshToken);
    accessToken = authResponse.accessToken;
  }

  return accessToken;
}

/**
 * Upgrade guest account to full account.
 * Uses a dedicated client with explicit token attachment to avoid
 * interceptor interference that can cause 401 on retry loops.
 */
export async function upgradeGuestAccount(
  request: GuestUpgradeRequest,
): Promise<AuthResponse> {
  const accessToken = await ensureFreshToken();

  if (__DEV__) {
    console.log(
      "[AuthService] Upgrading guest account, token present:",
      !!accessToken,
      "token length:",
      accessToken.length,
    );
  }

  const response = await upgradeClient.post<ApiResponse<AuthResponse>>(
    `${AUTH_BASE}/upgrade`,
    request,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );
  return unwrap(response.data.data, "Guest upgrade");
}

// ── Social Auth ────────────────────────────────────────────────────────

/**
 * Authenticate with Google.
 * If the caller has a guest Bearer token (attached by interceptor),
 * the backend upgrades the guest account automatically.
 */
export async function loginWithGoogle(
  request: SocialAuthRequest,
): Promise<AuthResponse> {
  const response = await apiClient.post<ApiResponse<AuthResponse>>(
    `${AUTH_BASE}/google`,
    request,
  );
  return unwrap(response.data.data, "Google auth");
}

/**
 * Authenticate with Apple.
 * If the caller has a guest Bearer token (attached by interceptor),
 * the backend upgrades the guest account automatically.
 */
export async function loginWithApple(
  request: SocialAuthRequest,
): Promise<AuthResponse> {
  const response = await apiClient.post<ApiResponse<AuthResponse>>(
    `${AUTH_BASE}/apple`,
    request,
  );
  return unwrap(response.data.data, "Apple auth");
}

// ── Password Management ────────────────────────────────────────────────

/** Request a password reset link. Always returns success (no email enumeration). */
export async function forgotPassword(
  request: ForgotPasswordRequest,
): Promise<string> {
  const response = await apiClient.post<ApiResponse<void>>(
    `${AUTH_BASE}/forgot-password`,
    request,
  );
  return response.data.message ?? "If an account exists, a reset link has been sent.";
}

/** Reset password using token from email. */
export async function resetPassword(
  request: ResetPasswordRequest,
): Promise<string> {
  const response = await apiClient.post<ApiResponse<void>>(
    `${AUTH_BASE}/reset-password`,
    request,
  );
  return response.data.message ?? "Password successfully reset.";
}

// ── Change Password ─────────────────────────────────────────────────────

/** Change password for the authenticated user. Bearer token sent via interceptor. */
export async function changePassword(
  request: ChangePasswordRequest,
): Promise<string> {
  const response = await apiClient.put<ApiResponse<void>>(
    `${AUTH_BASE}/change-password`,
    request,
  );
  return response.data.message ?? "Password changed successfully";
}

// ── Email Verification ─────────────────────────────────────────────────

/** Verify email using the verification token. */
export async function verifyEmail(
  request: VerifyEmailRequest,
): Promise<string> {
  const response = await apiClient.post<ApiResponse<void>>(
    `${AUTH_BASE}/verify-email`,
    request,
  );
  return response.data.message ?? "Email successfully verified.";
}

// ── Phone OTP ──────────────────────────────────────────────────────────

/**
 * Request a 6-digit OTP to be sent to an Ethiopian phone number via SMS.
 * Returns the resendCooldownSeconds from the server response.
 */
export async function requestPhoneOtp(
  request: RequestOtpRequest,
): Promise<PhoneOtpResponse> {
  const response = await apiClient.post<ApiResponse<PhoneOtpResponse>>(
    `${AUTH_BASE}/phone/request-otp`,
    request,
  );
  return unwrap(response.data.data, "Request OTP");
}

/** Which sign-in methods the server allows: GET /v1/auth/methods (public). */
export async function fetchAuthMethods(): Promise<{
  phone?: boolean;
  google?: boolean;
  apple?: boolean;
  email?: boolean;
  emailCode?: boolean;
  guest?: boolean;
}> {
  const response = await apiClient.get<ApiResponse<Record<string, boolean>>>(`${AUTH_BASE}/methods`, {
    timeout: 8000,
  });
  return unwrap(response.data.data, "Auth methods");
}

/**
 * Verify a 6-digit OTP and authenticate the user.
 * Creates a new account automatically if none exists for this phone number.
 */
export async function verifyPhoneOtp(
  request: VerifyOtpRequest,
): Promise<AuthResponse> {
  const response = await apiClient.post<ApiResponse<AuthResponse>>(
    `${AUTH_BASE}/phone/verify-otp`,
    request,
  );
  return unwrap(response.data.data, "Verify OTP");
}

// ── Email code ─────────────────────────────────────────────────────────

/**
 * Ask for a 6-digit sign-in code by email.
 * method "code": a code was sent. method "password": a store-review account;
 * nothing was sent and the app signs in with loginUser instead.
 */
export async function requestEmailCode(
  request: RequestEmailCodeRequest,
): Promise<EmailCodeResponse> {
  const response = await apiClient.post<ApiResponse<EmailCodeResponse>>(
    `${AUTH_BASE}/email/request-code`,
    request,
  );
  return unwrap(response.data.data, "Request email code");
}

/**
 * Verify an emailed 6-digit code and authenticate the user.
 * Creates a new account automatically if none exists for this email.
 * If the caller has a guest Bearer token (attached by interceptor), the guest is upgraded.
 */
export async function verifyEmailCode(
  request: VerifyEmailCodeRequest,
): Promise<AuthResponse> {
  const response = await apiClient.post<ApiResponse<AuthResponse>>(
    `${AUTH_BASE}/email/verify-code`,
    request,
  );
  return unwrap(response.data.data, "Verify email code");
}
