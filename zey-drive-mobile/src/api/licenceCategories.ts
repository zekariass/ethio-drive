import { apiClient } from "./client";
import type { ApiResponse } from "@/types";
import type { LicenceCategoryResponse } from "@/types/licenceCategory";

const CONTENT_BASE = "/v1/content";

/** Fetch licence categories for a jurisdiction (public endpoint) */
export async function fetchLicenceCategories(
  jurisdictionId: number,
): Promise<LicenceCategoryResponse[]> {
  const url = `${CONTENT_BASE}/jurisdictions/${jurisdictionId}/licence-categories`;

  const response = await apiClient.get<ApiResponse<LicenceCategoryResponse[]>>(url);

  return response.data.data ?? [];
}
