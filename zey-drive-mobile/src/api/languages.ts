import { apiClient } from "./client";
import type { ApiResponse, LanguageInfo } from "@/types";
import type { UserLanguageResponse } from "@/types/language";

const JURISDICTION_LANGUAGES_BASE = "/v1/jurisdictions";
const USER_LANGUAGES_BASE = "/v1/user/languages";

/** Fetch active languages for a jurisdiction (public, no auth required) */
export async function fetchJurisdictionLanguages(
  jurisdictionId: number,
): Promise<LanguageInfo[]> {
  const response = await apiClient.get<ApiResponse<LanguageInfo[]>>(
    `${JURISDICTION_LANGUAGES_BASE}/${jurisdictionId}/languages`,
  );
  return response.data.data ?? [];
}

/** Fetch authenticated user's language preferences as a flat list (auth required) */
export async function fetchUserLanguagesList(): Promise<
  UserLanguageResponse[]
> {
  const response = await apiClient.get<ApiResponse<UserLanguageResponse[]>>(
    `${USER_LANGUAGES_BASE}/list`,
  );
  return response.data.data ?? [];
}
