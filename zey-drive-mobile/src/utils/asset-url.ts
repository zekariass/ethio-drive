import { ENV } from "../config";

/**
 * Resolves a full URL from an asset path.
 * Asset URLs from the backend can be:
 *   - Absolute: "https://..." → returned as-is
 *   - Relative: "questions/2/abc.webp" or "/tips/6/abc.webp"
 * Prepends ASSETS_BASE_URL (R2 public bucket) with a "/" separator.
 */
export const getAssetUrl = (relativeUrl: string | undefined | null): string => {
  if (!relativeUrl) return "";
  if (relativeUrl.startsWith("http")) return relativeUrl;
  const base = ENV.ASSETS_BASE_URL.endsWith("/")
    ? ENV.ASSETS_BASE_URL.slice(0, -1)
    : ENV.ASSETS_BASE_URL;
  const path = relativeUrl.startsWith("/") ? relativeUrl : `/${relativeUrl}`;
  return `${base}${path}`;
};
