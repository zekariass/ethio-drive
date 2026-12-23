import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";
import { ENV } from "@/config";
import { tokenService } from "@/services/auth/tokenService";
import { sessionStorage } from "@/services/auth/sessionStorage";
import { refreshTokens } from "@/services/auth/refreshService";
import { useAuthStore } from "@/store/auth";
import { appStorage } from "@/utils/appStorage";
import { isLocalUserId, isTemporaryError } from "@/services/auth/offlineAuth";

export const apiClient = axios.create({
  baseURL: ENV.API_BASE_URL,
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

// ── Token-expiry helpers ────────────────────────────────────────────

/** Proactive refresh threshold — refresh if token expires within this window */
const TOKEN_REFRESH_THRESHOLD_MS = 60_000; // 60 seconds

/**
 * Decode a base64url-encoded JWT payload and return the `exp` claim in ms.
 * Returns null if the token cannot be decoded.
 */
function getTokenExpiryMs(token: string): number | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    // base64url → base64
    let base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padding = 4 - (base64.length % 4);
    if (padding !== 4) base64 += "=".repeat(padding);

    const payload = JSON.parse(atob(base64));
    if (typeof payload.exp !== "number") return null;
    return payload.exp * 1000;
  } catch {
    return null;
  }
}

/** True when the access token will expire within the threshold window. */
function isTokenExpiringSoon(token: string): boolean {
  const expiryMs = getTokenExpiryMs(token);
  if (expiryMs === null) return false; // Cannot decode — let the backend decide
  return Date.now() >= expiryMs - TOKEN_REFRESH_THRESHOLD_MS;
}

// ── Shared single-flight refresh ────────────────────────────────────

let refreshPromise: Promise<string> | null = null;

/**
 * Execute a single token refresh against the backend.
 * Saves new tokens to SecureStore, updates session metadata & Zustand.
 * Throws on failure — callers decide how to handle.
 */
async function executeRefresh(): Promise<string> {
  const storedRefreshToken = await tokenService.getRefreshToken();
  if (!storedRefreshToken) {
    throw new Error("No refresh token available");
  }

  // refreshTokens uses a dedicated axios instance (refreshClient)
  // — no Authorization header, no interceptors, no infinite loops.
  const authResponse = await refreshTokens(storedRefreshToken);

  // Persist new tokens
  await tokenService.setAccessToken(authResponse.accessToken);
  await tokenService.setRefreshToken(authResponse.refreshToken);

  // Update session metadata (userType may change if guest upgraded)
  const userType = authResponse.guest ? "guest" : "user";
  await sessionStorage.setSessionMetadata({
    userType,
    userId: authResponse.userId,
    email: authResponse.email ?? null,
    fullName: authResponse.fullName ?? null,
    guest: authResponse.guest,
    authProvider: authResponse.authProvider ?? null,
    activeJurisdictionId: authResponse.activeJurisdictionId ?? null,
  });

  // Update Zustand store
  if (authResponse.guest) {
    useAuthStore.getState().setGuestSession(authResponse.userId);
  } else {
    useAuthStore.getState().setUserSession(authResponse.userId);
  }

  return authResponse.accessToken;
}

/**
 * Get a single-flight refresh promise.
 * Concurrent callers share the same in-flight request.
 * Once the promise settles the slot is cleared for future calls.
 */
function getRefreshPromise(): Promise<string> {
  if (!refreshPromise) {
    refreshPromise = executeRefresh().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

// ── Request Interceptor (proactive refresh) ─────────────────────────
apiClient.interceptors.request.use(
  async (config) => {
    let accessToken = await tokenService.getAccessToken();

    // Proactive: if token exists but will expire soon, refresh first
    if (accessToken && isTokenExpiringSoon(accessToken)) {
      try {
        accessToken = await getRefreshPromise();
      } catch {
        // Proactive refresh failed — proceed with current token.
        // The reactive 401 interceptor will handle if backend rejects.
      }
    }

    if (accessToken) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// ── Auth endpoints that must never trigger a 401 refresh ────────────
const AUTH_SKIP_PATHS = [
  "/v1/auth/login",
  "/v1/auth/register",
  "/v1/auth/guest",
  "/v1/auth/logout",
  "/v1/auth/refresh",
  "/v1/auth/google",
  "/v1/auth/apple",
  "/v1/auth/forgot-password",
  "/v1/auth/reset-password",
  "/v1/auth/verify-email",
  "/v1/auth/phone/request-otp",
  "/v1/auth/phone/verify-otp",
  "/v1/auth/email/request-code",
  "/v1/auth/email/verify-code",
  "/v1/auth/methods",
  "/v1/users/guest/migrate-history",
];

function isAuthEndpoint(url?: string): boolean {
  if (!url) return false;
  return AUTH_SKIP_PATHS.some((p) => url.includes(p));
}

// Endpoints where 401 should NOT destroy the session (guest-upgrade).
// We still attempt token refresh + retry, but if that also fails we
// let the caller handle the error instead of wiping the guest session.
const SOFT_FAIL_PATHS = ["/v1/auth/upgrade"];

function isSoftFailEndpoint(url?: string): boolean {
  if (!url) return false;
  return SOFT_FAIL_PATHS.some((p) => url.includes(p));
}

/**
 * Handle unrecoverable auth failure after token refresh has already
 * been attempted.
 *
 * - Registered users: clear tokens and mark signed-out so auth guards
 *   redirect to the sign-in screen.
 * - Guest users: capture the current userId for migration, then clear
 *   all auth state so useJurisdictionFlow auto-creates a new guest.
 */
async function handleAuthFailure(): Promise<void> {
  const { isGuest, userId } = useAuthStore.getState();

  // M-2: a local (offline) guest has no server session to lose.
  if (isLocalUserId(userId)) return;

  if (isGuest && userId) {
    // Guest: store old userId for post-recreation migration
    await appStorage.setItem(
      appStorage.KEYS.PENDING_MIGRATION_OLD_USER_ID,
      userId,
    );
    if (__DEV__)
      console.log("[API] Captured guest userId for migration:", userId);
    await useAuthStore.getState().markNeedsGuestRecreate();
  } else {
    // Registered user (or no userId): sign out
    await tokenService.clearTokens();
    useAuthStore.getState().markSignedOut();
  }
}

// ── Response Interceptor (reactive 401/403 handling) ─────────────────
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as
      | InternalAxiosRequestConfig & { _retry?: boolean }
      | undefined;
    const status = error.response?.status;

    // ── 403 Forbidden — permission / subscription issue ──────────
    if (status === 403) {
      if (__DEV__) console.log("[API] 403 Forbidden:", originalRequest?.url);
      return Promise.reject(error);
    }

    // Only handle 401 from here on
    if (!originalRequest || status !== 401) {
      return Promise.reject(error);
    }

    // Never refresh for auth endpoints themselves
    if (isAuthEndpoint(originalRequest.url)) {
      if (__DEV__)
        console.log(
          "[API] 401 on auth endpoint, skipping refresh:",
          originalRequest.url,
        );
      return Promise.reject(error);
    }

    // Retried request still returned 401 — clear auth once and bail
    if (originalRequest._retry) {
      if (__DEV__)
        console.log(
          "[API] 401 after retry, clearing auth:",
          originalRequest.url,
        );
      if (!isSoftFailEndpoint(originalRequest.url)) {
        await handleAuthFailure();
      }
      return Promise.reject(error);
    }
    originalRequest._retry = true;

    try {
      if (__DEV__)
        console.log(
          "[API] 401 received, attempting token refresh for:",
          originalRequest.url,
        );
      const newToken = await getRefreshPromise();
      originalRequest.headers.Authorization = `Bearer ${newToken}`;
      return apiClient(originalRequest);
    } catch (refreshError) {
      // M-2: being offline is not a logout, and neither is a busy or briefly
      // broken server (429, 5xx). Only a refresh the server rejected (400,
      // 401, 403, or no refresh token) clears the session.
      if (isTemporaryError(refreshError)) {
        if (__DEV__) console.log("[API] Token refresh failed for now (offline or server busy), keeping session");
        return Promise.reject(refreshError);
      }
      if (__DEV__) console.log("[API] Token refresh failed, clearing auth");
      if (!isSoftFailEndpoint(originalRequest.url)) {
        await handleAuthFailure();
      }
      return Promise.reject(refreshError);
    }
  },
);
