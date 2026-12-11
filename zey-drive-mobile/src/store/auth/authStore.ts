import { create } from "zustand";
import { tokenService } from "@/services/auth/tokenService";
import { sessionStorage } from "@/services/auth/sessionStorage";
import type { AuthResponse, AuthStatus, SessionMetadata, UserType } from "@/types/auth";

// ── Helper: derive SessionMetadata from AuthResponse ──────────────────

function metadataFromAuthResponse(r: AuthResponse): SessionMetadata {
  return {
    userType: r.guest ? "guest" : "user",
    userId: r.userId,
    email: r.email ?? null,
    fullName: r.fullName ?? null,
    guest: r.guest,
    authProvider: r.authProvider ?? null,
    activeJurisdictionId: r.activeJurisdictionId ?? null,
  };
}

// ── Store interface ───────────────────────────────────────────────────

interface AuthState {
  isAuthenticated: boolean;
  isGuest: boolean;
  userType: UserType | null;
  userId: string | null;
  email: string | null;
  fullName: string | null;
  authProvider: string | null;
  authStatus: AuthStatus;
  isLoading: boolean;

  /**
   * Set auth state from any AuthResponse (login, register, refresh,
   * guest creation, upgrade, social auth).
   * Persists tokens + session metadata, updates Zustand.
   */
  setAuthFromResponse: (response: AuthResponse) => Promise<void>;

  /** Convenience: set guest session (userId only — for backward compat) */
  setGuestSession: (userId: string) => void;

  /** Convenience: set registered-user session (userId only) */
  setUserSession: (userId: string) => void;

  /**
   * Hydrate auth state from persisted session metadata + tokens.
   * Does NOT create new sessions — only restores existing ones.
   */
  hydrateSession: () => Promise<void>;

  /** Mark session as expired (guest or user) without destroying metadata */
  markSessionExpired: () => void;

  /**
   * Mark registered user as signed out.
   * Preserves userType, userId, email, authProvider in store and metadata.
   * Clears tokens only.
   */
  markSignedOut: () => void;

  /**
   * Mark guest session as needing re-creation.
   * Clears tokens + metadata so useJurisdictionFlow auto-creates a new guest.
   */
  markNeedsGuestRecreate: () => Promise<void>;

  /**
   * Full reset — clears tokens, metadata, and store.
   * Only for explicit app-data reset, NOT for normal signout.
   */
  clearAuth: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()((set) => ({
  isAuthenticated: false,
  isGuest: false,
  userType: null,
  userId: null,
  email: null,
  fullName: null,
  authProvider: null,
  authStatus: "idle",
  isLoading: true,

  setAuthFromResponse: async (response) => {
    const userType: UserType = response.guest ? "guest" : "user";

    // 1. Save tokens securely
    await tokenService.setAccessToken(response.accessToken);
    await tokenService.setRefreshToken(response.refreshToken);

    // 2. Save session metadata to AsyncStorage
    await sessionStorage.setSessionMetadata(metadataFromAuthResponse(response));

    // 3. Update Zustand store
    set({
      isAuthenticated: true,
      isGuest: response.guest,
      userType,
      userId: response.userId,
      email: response.email ?? null,
      fullName: response.fullName ?? null,
      authProvider: response.authProvider ?? null,
      authStatus: "authenticated",
      isLoading: false,
    });
  },

  setGuestSession: (userId) => {
    set({
      isAuthenticated: true,
      isGuest: true,
      userType: "guest",
      userId,
      authStatus: "authenticated",
      isLoading: false,
    });
  },

  setUserSession: (userId) => {
    set({
      isAuthenticated: true,
      isGuest: false,
      userType: "user",
      userId,
      authStatus: "authenticated",
      isLoading: false,
    });
  },

  hydrateSession: async () => {
    try {
      const metadata = await sessionStorage.getSessionMetadata();
      const hasToken = await tokenService.hasAccessToken();

      if (metadata && hasToken) {
        // CASE A: session metadata + access token exist → authenticated
        set({
          isAuthenticated: true,
          isGuest: metadata.userType === "guest",
          userType: metadata.userType,
          userId: metadata.userId,
          email: metadata.email ?? null,
          fullName: metadata.fullName ?? null,
          authProvider: metadata.authProvider ?? null,
          authStatus: "authenticated",
          isLoading: false,
        });
        return;
      }

      if (metadata && !hasToken && metadata.userId?.startsWith("local:")) {
        // M-2: offline local guest (no server account yet) — usable immediately.
        set({
          isAuthenticated: true,
          isGuest: true,
          userType: "guest",
          userId: metadata.userId,
          authStatus: "authenticated",
          isLoading: false,
        });
        return;
      }

      if (metadata && !hasToken) {
        // Access token missing but metadata exists — caller must handle
        // refresh (Case B) or session recovery (Case C/D)
        set({
          isAuthenticated: false,
          isGuest: metadata.userType === "guest",
          userType: metadata.userType,
          userId: metadata.userId,
          email: metadata.email ?? null,
          fullName: metadata.fullName ?? null,
          authProvider: metadata.authProvider ?? null,
          authStatus: "idle",
          isLoading: false,
        });
        return;
      }

      // No session metadata at all → fresh state (Case E)
      set({ isLoading: false, authStatus: "idle" });
    } catch {
      set({ isLoading: false, authStatus: "error" });
    }
  },

  markSessionExpired: () => {
    set({
      isAuthenticated: false,
      authStatus: "sessionExpired",
    });
  },

  markSignedOut: () => {
    // Preserve identity fields so the app knows this device belongs
    // to a registered account and should prompt sign-in, not create a guest.
    set({
      isAuthenticated: false,
      isGuest: false,
      authStatus: "signedOut",
      // userType, userId, email, fullName, authProvider stay as-is
    });
  },

  markNeedsGuestRecreate: async () => {
    await tokenService.clearTokens();
    await sessionStorage.clearSessionMetadata();
    set({
      isAuthenticated: false,
      isGuest: false,
      userType: null,
      userId: null,
      email: null,
      fullName: null,
      authProvider: null,
      authStatus: "idle",
      isLoading: false,
    });
  },

  clearAuth: async () => {
    await tokenService.clearTokens();
    await sessionStorage.clearSessionMetadata();
    set({
      isAuthenticated: false,
      isGuest: false,
      userType: null,
      userId: null,
      email: null,
      fullName: null,
      authProvider: null,
      authStatus: "idle",
      isLoading: false,
    });
  },
}));
