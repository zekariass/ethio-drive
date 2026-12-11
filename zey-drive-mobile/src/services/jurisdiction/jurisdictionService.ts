import { apiClient } from "@/api";
import type { ApiResponse, PageResponse, JurisdictionResponse } from "@/types";

const JURISDICTION_BASE = "/v1/jurisdictions";

export async function fetchJurisdictions(): Promise<JurisdictionResponse[]> {
  const response = await apiClient.get<
    ApiResponse<PageResponse<JurisdictionResponse>>
  >(JURISDICTION_BASE, {
    params: { active: true, size: 100 },
  });

  return response.data.data?.content ?? [];
}

export async function fetchJurisdictionById(
  id: number,
): Promise<JurisdictionResponse | null> {
  const response = await apiClient.get<ApiResponse<JurisdictionResponse>>(
    `${JURISDICTION_BASE}/${id}`,
  );

  return response.data.data ?? null;
}
