import { appStorage } from "@/utils/appStorage";
import { apiClient } from "@/api";
import type { ApiResponse } from "@/types";

// ── Pending migration storage ─────────────────────────────────────────

/**
 * Store the old guest userId for later migration.
 * Overwrites any previously stored value (only one is kept).
 */
export async function setPendingMigrationOldUserId(
  userId: string,
): Promise<void> {
  await appStorage.setItem(
    appStorage.KEYS.PENDING_MIGRATION_OLD_USER_ID,
    userId,
  );
  if (__DEV__)
    console.log(
      "[GuestMigration] Stored pendingMigrationOldUserId:",
      userId,
    );
}

export async function getPendingMigrationOldUserId(): Promise<string | null> {
  return appStorage.getItem(appStorage.KEYS.PENDING_MIGRATION_OLD_USER_ID);
}

export async function clearPendingMigrationOldUserId(): Promise<void> {
  await appStorage.removeItem(appStorage.KEYS.PENDING_MIGRATION_OLD_USER_ID);
  if (__DEV__)
    console.log("[GuestMigration] Cleared pendingMigrationOldUserId");
}

// ── Capture helper ────────────────────────────────────────────────────

/**
 * If the current user is a guest with a userId, store that userId
 * as pendingMigrationOldUserId before the auth state is cleared.
 *
 * Call this BEFORE markNeedsGuestRecreate / clearing auth state.
 *
 * @param isGuest  Whether the current user is a guest.
 * @param userId   The current user's userId (may be null).
 */
export async function captureGuestForMigration(
  isGuest: boolean,
  userId: string | null,
): Promise<void> {
  if (!isGuest || !userId) return;
  await setPendingMigrationOldUserId(userId);
}

// ── Backend migration request ─────────────────────────────────────────

/**
 * Ask the backend to migrate history from `oldUserId` (previous guest)
 * to the currently authenticated guest user (derived from access token).
 *
 * Returns true on success, false on failure (never throws).
 */
export async function requestGuestMigration(
  oldUserId: string,
): Promise<boolean> {
  try {
    if (__DEV__)
      console.log(
        "[GuestMigration] Requesting migration for oldUserId:",
        oldUserId,
      );

    await apiClient.post<ApiResponse<void>>(
      "/v1/users/guest/migrate-history",
      { old_user_id: oldUserId },
    );

    if (__DEV__)
      console.log("[GuestMigration] Migration succeeded for:", oldUserId);
    return true;
  } catch (error) {
    if (__DEV__)
      console.log("[GuestMigration] Migration failed:", error);
    return false;
  }
}

// ── Post-creation migration orchestrator ──────────────────────────────

/**
 * After a new guest user is created, check if migration is needed
 * and execute it once. Safe to call — will not retry on failure
 * (pendingMigrationOldUserId is preserved for later retry).
 *
 * @param newUserId  The newly created guest user's userId.
 */
export async function attemptPendingMigration(
  newUserId: string,
): Promise<void> {
  const oldUserId = await getPendingMigrationOldUserId();

  if (!oldUserId) return;

  // Guard: don't migrate to self
  if (oldUserId === newUserId) {
    await clearPendingMigrationOldUserId();
    return;
  }

  const success = await requestGuestMigration(oldUserId);

  if (success) {
    await clearPendingMigrationOldUserId();
  }
  // On failure: keep pendingMigrationOldUserId for retry on next guest creation / app start
}
