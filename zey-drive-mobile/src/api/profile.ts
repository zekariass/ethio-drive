import { apiClient } from "./client";
import type {
  Country,
  Jurisdiction,
  UserJurisdiction,
  JurisdictionLanguage,
  AddJurisdictionRequest,
  BulkAddLanguagesRequest,
  BackendSubscription,
} from "@/types/profile";

// ── User Jurisdictions ──────────────────────────────────────────────

/** GET /v1/users/me/jurisdictions */
export async function fetchUserJurisdictions(): Promise<UserJurisdiction[]> {
  const response = await apiClient.get("/v1/users/me/jurisdictions");
  const data = response.data?.data ?? response.data;
  return Array.isArray(data) ? data : [];
}

/** POST /v1/users/me/jurisdictions — body: { jurisdictionId } */
export async function addUserJurisdiction(
  request: AddJurisdictionRequest,
): Promise<void> {
  await apiClient.post("/v1/users/me/jurisdictions", request);
}

/** DELETE /v1/users/me/jurisdictions/{id} */
export async function removeUserJurisdiction(id: number): Promise<void> {
  await apiClient.delete(`/v1/users/me/jurisdictions/${id}`);
}

/** PATCH /v1/users/me/jurisdictions/{id}/activate */
export async function activateUserJurisdiction(id: number): Promise<void> {
  await apiClient.patch(`/v1/users/me/jurisdictions/${id}/activate`);
}

// ── Countries & Available Jurisdictions (Compliance) ────────────────

/** GET /v1/countries?active=true */
export async function fetchCountries(
  activeOnly = true,
): Promise<Country[]> {
  const response = await apiClient.get("/v1/countries", {
    params: { active: activeOnly },
  });
  return response.data?.data ?? response.data;
}

/** GET /v1/jurisdictions?countryId={}&active=true — paginated, extract content */
export async function fetchAvailableJurisdictions(
  countryId: number,
  activeOnly = true,
): Promise<Jurisdiction[]> {
  const response = await apiClient.get("/v1/jurisdictions", {
    params: { countryId, active: activeOnly },
  });
  const data = response.data?.data ?? response.data;
  // Backend returns paginated: { content: [...] }
  if (data?.content && Array.isArray(data.content)) {
    return data.content;
  }
  if (Array.isArray(data)) {
    return data;
  }
  return [];
}

// ── Jurisdiction Languages ──────────────────────────────────────────

/** GET /v1/jurisdictions/{id}/languages */
export async function fetchJurisdictionLanguagesForProfile(
  jurisdictionId: number,
): Promise<JurisdictionLanguage[]> {
  const response = await apiClient.get(
    `/v1/jurisdictions/${jurisdictionId}/languages`,
  );
  const data = response.data?.data ?? response.data;
  return Array.isArray(data) ? data : [];
}

// ── User Languages ──────────────────────────────────────────────────

/** POST /v1/user/languages/bulk — body: { jurisdictionId, languageIds } */
export async function bulkAddUserLanguages(
  request: BulkAddLanguagesRequest,
): Promise<void> {
  await apiClient.post("/v1/user/languages/bulk", request);
}

/** DELETE /v1/user/languages/{id} */
export async function deleteUserLanguage(id: number): Promise<void> {
  await apiClient.delete(`/v1/user/languages/${id}`);
}

// ── User Profile (refresh) ──────────────────────────────────────────

/**
 * GET /v1/users/me — full user profile.
 * Returns the AuthResponse-shaped object with userLanguages, activeJurisdictionId, etc.
 */
export async function fetchUserProfile(): Promise<{
  userId: string;
  email: string;
  fullName: string | null;
  role: string;
  authProvider: string;
  guest: boolean;
  emailVerified: boolean;
  activeJurisdictionId?: number | null;
  activeJurisdiction?: { id: number; code?: string; name?: string } | null;
  userLanguages: Array<{
    id: number;
    jurisdictionId: number;
    jurisdictionCode: string;
    language: {
      id: number;
      code: string;
      name: string;
      displayName: string;
      shortDisplayName: string;
      flagUrl: string;
      direction: "ltr" | "rtl";
    };
  }>;
  createdAt?: string;
  subscription?: BackendSubscription | null;
}> {
  const response = await apiClient.get("/v1/users/me");
  const data = response.data?.data ?? response.data;
  return data ?? null;
}

/**
 * Fetch only the backend subscription status from /v1/users/me.
 * Returns null if the subscription field is missing or the request fails.
 */
export async function fetchBackendSubscription(): Promise<BackendSubscription | null> {
  try {
    const profile = await fetchUserProfile();
    return profile?.subscription ?? null;
  } catch {
    return null;
  }
}

// ── Account Deletion ─────────────────────────────────────────────────

/**
 * DELETE /v1/users/me — deactivate the current user's account.
 */
export async function deleteAccount(): Promise<void> {
  await apiClient.delete("/v1/users/me");
}
