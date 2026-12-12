import { useState, useCallback } from "react";
import { fetchJurisdictionLanguages } from "@/api";
import { createGuestUser } from "@/services/auth/authService";
import { tokenService } from "@/services/auth/tokenService";
import { sessionStorage } from "@/services/auth/sessionStorage";
import { useAuthStore } from "@/store/auth";
import { attemptPendingMigration } from "@/services/auth/guestMigrationService";
import { isNetworkError, startLocalGuestSession } from "@/services/auth/localGuest";
import { useAuthMethodsStore } from "@/store/authMethods";

export type GuestAuthStatus = "idle" | "loading" | "success" | "error";

interface UseGuestAuthReturn {
  status: GuestAuthStatus;
  error: string | null;
  createGuestSession: (jurisdictionId: number) => Promise<boolean>;
  retry: (jurisdictionId: number) => Promise<boolean>;
}

// ── Post-creation: migration (fire-and-forget) ───────────────────────

let _postCreationInProgress = false;

async function performPostGuestCreation(newUserId: string): Promise<void> {
  if (_postCreationInProgress) return;
  _postCreationInProgress = true;

  try {
    // Backend migration (only if pendingMigrationOldUserId exists)
    try {
      await attemptPendingMigration(newUserId);
    } catch (err) {
      if (__DEV__)
        console.log("[GuestAuth] Migration attempt failed (non-blocking):", err);
    }
  } finally {
    _postCreationInProgress = false;
  }
}

/**
 * Hook that orchestrates the first-time guest user creation flow:
 * 1. Fetch current jurisdiction languages from backend
 * 2. Create guest user with jurisdictionId + all languageIds
 * 3. Save tokens securely
 * 4. Save session metadata (userType, userId)
 * 5. Update auth store
 * 6. (Fire-and-forget) migration
 *
 * Returns success boolean so caller knows when to navigate.
 */
export function useGuestAuth(): UseGuestAuthReturn {
  const [status, setStatus] = useState<GuestAuthStatus>("idle");
  const [error, setError] = useState<string | null>(null);

  const setGuestSession = useAuthStore((state) => state.setGuestSession);

  const createGuestSession = useCallback(
    async (jurisdictionId: number): Promise<boolean> => {
      setStatus("loading");
      setError(null);

      try {
        // Step 1: Fetch current jurisdiction languages from backend
        const languages = await fetchJurisdictionLanguages(jurisdictionId);

        if (!languages || languages.length === 0) {
          throw new Error("noLanguagesAvailable");
        }

        // Step 2: Extract all language IDs
        const languageIds = languages.map((lang) => lang.id);

        // Step 3: Create guest user
        const authResponse = await createGuestUser({
          jurisdictionId,
          languageIds,
        });

        // Step 4: Save tokens securely
        await tokenService.setAccessToken(authResponse.accessToken);
        await tokenService.setRefreshToken(authResponse.refreshToken);

        // Step 5: Save session metadata
        await sessionStorage.setSessionMetadata({
          userType: "guest",
          userId: authResponse.userId,
        });

        // Step 6: Update auth store
        setGuestSession(authResponse.userId);

        if (__DEV__)
          console.log("[GuestAuth] Guest created:", authResponse.userId);

        // Step 7: Post-creation — migration (non-blocking)
        performPostGuestCreation(authResponse.userId).catch(() => {});

        setStatus("success");
        return true;
      } catch (err) {
        // Guest access switched off on the server: no local guest either; sign-in is required.
        const status = (err as { response?: { status?: number } } | null)?.response?.status;
        if (status === 403) {
          await useAuthMethodsStore.getState().markGuestDisabled();
          setStatus("idle");
          return false;
        }
        // M-2 offline-first: never block the first launch on the network.
        // Run as a local guest; useJurisdictionFlow upgrades it when online.
        if (__DEV__)
          console.log("[GuestAuth] server guest failed, using local guest:", isNetworkError(err) ? "offline" : err);
        try {
          await startLocalGuestSession();
          setStatus("success");
          return true;
        } catch {
          setStatus("error");
          setError("guestSessionFailed");
          return false;
        }
      }
    },
    [setGuestSession],
  );

  const retry = useCallback(
    async (jurisdictionId: number): Promise<boolean> => {
      return createGuestSession(jurisdictionId);
    },
    [createGuestSession],
  );

  return { status, error, createGuestSession, retry };
}
