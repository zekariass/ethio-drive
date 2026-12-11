/**
 * Dependency-free helpers shared by the API client and the auth flow (M-2).
 * Kept separate from localGuest.ts to avoid an import cycle with api/client.
 */
import { isAxiosError } from "axios";

export const LOCAL_USER_PREFIX = "local:";

/** A local (offline-only) guest id, e.g. "local:3f0c…". */
export function isLocalUserId(userId: string | null | undefined): boolean {
  return !!userId && userId.startsWith(LOCAL_USER_PREFIX);
}

/**
 * True for "the server could not be reached" (no response, timeout, DNS),
 * as opposed to the server answering with an error status.
 */
export function isNetworkError(e: unknown): boolean {
  if (isAxiosError(e)) return !e.response;
  const msg = e instanceof Error ? e.message : String(e);
  return /network|timeout|ECONN|ENOTFOUND|Failed to fetch/i.test(msg);
}
