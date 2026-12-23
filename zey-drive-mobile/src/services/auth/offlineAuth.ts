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

/**
 * True when a failed call says nothing about the session: the server was
 * unreachable, busy (429) or broken for a moment (5xx, e.g. during a deploy).
 * A refresh that fails this way must not sign the user out.
 */
export function isTemporaryError(e: unknown): boolean {
  if (isNetworkError(e)) return true;
  const status = isAxiosError(e) ? e.response?.status : undefined;
  return status === 429 || (status !== undefined && status >= 500);
}
