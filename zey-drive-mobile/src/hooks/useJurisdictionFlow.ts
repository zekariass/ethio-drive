import { useEffect, useRef, useState, useCallback } from "react";
import { useJurisdictionStore } from "@/store/jurisdiction";
import { useAuthStore } from "@/store/auth";
import { tokenService } from "@/services/auth/tokenService";
import { sessionStorage } from "@/services/auth/sessionStorage";
import { refreshTokens } from "@/services/auth/refreshService";
import { useJurisdictions } from "./useJurisdictions";
import { useGuestAuth, type GuestAuthStatus } from "./useGuestAuth";
import { captureGuestForMigration } from "@/services/auth/guestMigrationService";
import { isLocalUserId, upgradeLocalGuest } from "@/services/auth/localGuest";
import { isTemporaryError } from "@/services/auth/offlineAuth";
import { useNetworkStatus } from "./useNetworkStatus";
import { useAuthMethodsStore } from "@/store/authMethods";
import { ENV } from "@/config";
import type { JurisdictionResponse, AuthStatus, StoredJurisdiction } from "@/types";

/**
 * M-2: Ethiopia is the only jurisdiction. The first launch uses this default
 * without any network call; the real id is fetched in the background later.
 */
const DEFAULT_JURISDICTION: StoredJurisdiction = {
  id: ENV.DEFAULT_JURISDICTION_ID,
  code: "ET",
  name: "Ethiopia",
  countryCode: "ET",
  provisional: true,
};

export type JurisdictionFlowState =
  | "loading"
  | "noJurisdiction"
  | "authenticating"
  | "authError"
  | "signedOut"
  /** Guest access is off and nobody is signed in: the sign-in screen is the only way in. */
  | "signInRequired"
  | "ready";

export function useJurisdictionFlow() {
  const {
    jurisdiction,
    isLoaded,
    loadJurisdiction,
    setJurisdiction,
  } = useJurisdictionStore();

  const {
    isAuthenticated,
    isLoading: authLoading,
    userType,
    authStatus,
    hydrateSession,
    setGuestSession,
    markSignedOut,
  } = useAuthStore();

  const {
    status: guestStatus,
    error: guestError,
    createGuestSession,
    retry: retryGuest,
  } = useGuestAuth();

  // Track session refresh state for Case B
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);

  const { isOnline } = useNetworkStatus();

  // Which sign-in methods the server allows (cached; refreshed on every launch).
  const guestEnabled = useAuthMethodsStore((s) => s.methods.guest);
  const methodsLoaded = useAuthMethodsStore((s) => s.isLoaded);
  useEffect(() => {
    useAuthMethodsStore.getState().load();
  }, []);

  // M-2: no blocking fetch. With nothing stored, use the built-in default at once.
  useEffect(() => {
    if (isLoaded && !jurisdiction) setJurisdiction(DEFAULT_JURISDICTION);
  }, [isLoaded, jurisdiction, setJurisdiction]);

  // Background correction of the provisional default when online (never blocks the UI).
  const needsFetch = isLoaded && !!jurisdiction?.provisional && isOnline !== false;

  const {
    data: jurisdictions,
    isLoading,
    refetch,
  } = useJurisdictions({ enabled: needsFetch });

  // Prevent duplicate auto-select calls
  const autoSelectTriggered = useRef(false);
  // Prevent duplicate guest auth triggers
  const guestAuthTriggered = useRef(false);
  // Prevent duplicate session refresh triggers
  const sessionRefreshTriggered = useRef(false);

  // Load stored jurisdiction + hydrate auth state on mount
  useEffect(() => {
    loadJurisdiction();
    hydrateSession();
  }, [loadJurisdiction, hydrateSession]);

  // Reset recovery refs when auth is fully cleared externally
  // (e.g. "Continue as guest" button on SignInScreen / SignUpScreen
  // calls markNeedsGuestRecreate which clears userType to null).
  // Without this, the refs stay true and guest re-creation never triggers.
  useEffect(() => {
    if (!isLoaded || authLoading) return;
    if (userType === null && authStatus === "idle" && !isAuthenticated) {
      guestAuthTriggered.current = false;
      sessionRefreshTriggered.current = false;
    }
  }, [isLoaded, authLoading, userType, authStatus, isAuthenticated]);

  // Zey Drive serves one jurisdiction (Ethiopia). Auto-select it — preferring
  // country ET if the server ever returns more — so no selection UI is shown.
  useEffect(() => {
    if (autoSelectTriggered.current) return;
    if (!needsFetch || isLoading || !jurisdictions) return;

    if (jurisdictions.length >= 1) {
      autoSelectTriggered.current = true;
      const j = jurisdictions.find((x) => x.country?.code === "ET") ?? jurisdictions[0];
      setJurisdiction({
        id: j.id,
        code: j.code,
        name: j.name,
        countryCode: j.country.code,
      });
    }
  }, [needsFetch, isLoading, jurisdictions, setJurisdiction]);

  // Session startup logic — Cases A through E
  useEffect(() => {
    if (!isLoaded || !jurisdiction) return;
    if (authLoading) return;

    // CASE A: authenticated → ready (handled by deriveFlowState)
    if (isAuthenticated) return;

    // Signed-out registered user → show sign-in (no refresh attempt)
    if (authStatus === "signedOut") return;

    // CASE B: metadata exists (guest OR user), no access token → try refresh
    if (userType !== null && !sessionRefreshTriggered.current) {
      sessionRefreshTriggered.current = true;
      attemptSessionRefresh();
      return;
    }

    // CASE D: no session metadata at all → first-time guest creation (only when guest access is on)
    if (userType === null && !guestAuthTriggered.current) {
      if (!methodsLoaded || !guestEnabled) return;
      if (guestStatus === "loading") return;
      guestAuthTriggered.current = true;
      createGuestSession(jurisdiction.id);
    }
  }, [
    isLoaded,
    jurisdiction,
    authLoading,
    isAuthenticated,
    userType,
    authStatus,
    guestStatus,
    createGuestSession,
    methodsLoaded,
    guestEnabled,
  ]);

  // Attempt session refresh for Case B
  const attemptSessionRefresh = useCallback(async () => {
    setRefreshing(true);
    setRefreshError(null);

    try {
      const storedRefreshToken = await tokenService.getRefreshToken();

      if (!storedRefreshToken) {
        // CASE C: both tokens missing
        const state = useAuthStore.getState();
        if (state.isGuest && state.userId) {
          // Guest: capture for migration, then trigger recreation
          await captureGuestForMigration(true, state.userId);
          if (__DEV__)
            console.log("[JurisdictionFlow] No refresh token for guest, captured for migration:", state.userId);
          await state.markNeedsGuestRecreate();
        } else {
          // Registered user or unknown: sign out (preserves identity)
          await tokenService.clearTokens();
          markSignedOut();
        }
        setRefreshing(false);
        return;
      }

      const authResponse = await refreshTokens(storedRefreshToken);

      // Save new tokens
      await tokenService.setAccessToken(authResponse.accessToken);
      await tokenService.setRefreshToken(authResponse.refreshToken);

      // Update session metadata (expanded fields)
      const newUserType = authResponse.guest ? "guest" : "user";
      await sessionStorage.setSessionMetadata({
        userType: newUserType,
        userId: authResponse.userId,
        email: authResponse.email ?? null,
        fullName: authResponse.fullName ?? null,
        guest: authResponse.guest,
        authProvider: authResponse.authProvider ?? null,
        activeJurisdictionId: authResponse.activeJurisdictionId ?? null,
      });

      // Update store
      if (authResponse.guest) {
        setGuestSession(authResponse.userId);
      } else {
        useAuthStore.getState().setUserSession(authResponse.userId);
      }
    } catch (err) {
      const state = useAuthStore.getState();
      // M-2: offline (or a busy, briefly broken server) is not a logout. Keep
      // the stored session usable; the API client refreshes the token later.
      if (isTemporaryError(err) && state.userId) {
        if (state.userType === "guest") setGuestSession(state.userId);
        else useAuthStore.getState().setUserSession(state.userId);
        setRefreshing(false);
        return;
      }
      // Refresh rejected by the server — differentiate guest vs registered
      if (state.isGuest && state.userId) {
        // Guest: capture for migration, then trigger recreation
        await captureGuestForMigration(true, state.userId);
        if (__DEV__)
          console.log("[JurisdictionFlow] Guest refresh failed, captured for migration:", state.userId);
        await state.markNeedsGuestRecreate();
      } else {
        // Registered user or unknown: sign out
        await tokenService.clearTokens();
        markSignedOut();
      }
    } finally {
      setRefreshing(false);
    }
  }, [setGuestSession, markSignedOut]);

  // M-2: a local (offline) guest becomes a server guest as soon as we are online.
  const currentUserId = useAuthStore((st) => st.userId);
  useEffect(() => {
    if (!guestEnabled || !jurisdiction || isOnline !== true || !isLocalUserId(currentUserId)) return;
    upgradeLocalGuest(jurisdiction.id).catch(() => {});
  }, [guestEnabled, jurisdiction, isOnline, currentUserId]);

  const handleRetryGuest = () => {
    if (jurisdiction) {
      guestAuthTriggered.current = false;
      retryGuest(jurisdiction.id);
    }
  };

  const handleRetryRefresh = () => {
    if (jurisdiction) {
      sessionRefreshTriggered.current = false;
      setRefreshError(null);
      attemptSessionRefresh();
    }
  };

  // Derive flow state from current data
  const flowState: JurisdictionFlowState = deriveFlowState(
    isLoaded,
    jurisdiction !== null,
    isAuthenticated,
    authLoading,
    needsFetch,
    isLoading,
    jurisdictions,
    guestStatus,
    userType,
    authStatus,
    refreshing,
    refreshError,
    guestEnabled,
    methodsLoaded,
  );

  return {
    flowState,
    jurisdictions: jurisdictions ?? [],
    // M-2: the jurisdiction list never blocks the app (built-in default).
    isError: false,
    guestError,
    refetch,
    retryGuest: handleRetryGuest,
  };
}

export function deriveFlowState(
  isLoaded: boolean,
  hasJurisdiction: boolean,
  isAuthenticated: boolean,
  authLoading: boolean,
  needsFetch: boolean,
  isLoading: boolean,
  jurisdictions: JurisdictionResponse[] | undefined,
  guestStatus: GuestAuthStatus,
  userType: string | null,
  authStatus: AuthStatus,
  refreshing: boolean,
  refreshError: string | null,
  guestEnabled: boolean,
  methodsLoaded: boolean,
): JurisdictionFlowState {
  // Storage not loaded yet or auth state still loading
  if (!isLoaded || authLoading) return "loading";

  // CASE A: Have jurisdiction + already authenticated → ready.
  // Guest access off: a phone still on a guest account must sign in first. The guest session
  // is kept, so signing in upgrades that account and its progress carries over.
  if (hasJurisdiction && isAuthenticated) {
    return userType === "guest" && methodsLoaded && !guestEnabled ? "signInRequired" : "ready";
  }

  // Session refresh in progress (an existing guest or user session)
  if (hasJurisdiction && refreshing) return "authenticating";

  // No session yet: wait for the server's sign-in methods before choosing guest vs sign-in.
  if (hasJurisdiction && userType === null && !methodsLoaded) return "loading";

  // Guest access off: anyone not signed in (no session, signed out, refresh rejected) must sign in.
  // A guest without an access token refreshes first (below), then is caught by CASE A.
  if (hasJurisdiction && methodsLoaded && !guestEnabled && userType !== "guest") return "signInRequired";

  // Explicit sign-out → prompt sign-in (no recovery attempt)
  if (hasJurisdiction && authStatus === "signedOut") return "signedOut";

  // Session refresh in progress (Case B — both guest and user)
  if (hasJurisdiction && refreshing) return "authenticating";

  // Registered user: refresh failed or signed out → signedOut (auth guards handle)
  if (hasJurisdiction && userType === "user" && !isAuthenticated) {
    return "signedOut";
  }

  // Have jurisdiction but not authenticated → guest auth in progress (Case D)
  if (hasJurisdiction && !isAuthenticated) {
    if (guestStatus === "error") return "authError";
    return "authenticating";
  }

  // Waiting for jurisdiction API
  if (needsFetch && isLoading) return "loading";

  // API returned no jurisdiction at all → nothing to auto-select
  if (jurisdictions && jurisdictions.length === 0) return "noJurisdiction";

  // Fallback: still resolving (auto-select in progress, or waiting)
  return "loading";
}
