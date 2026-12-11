import { apiClient } from "./client";
import type { ApiResponse } from "@/types";
import type {
  CategoryResponse,
  StartRevisionSessionRequest,
  RevisionSessionResponse,
} from "@/types/category";

/**
 * Fetch categories for the user's active jurisdiction.
 * Endpoint: GET /api/v1/categories
 *
 * @param licenceCategoryId — required, filter by licence category
 * @param parentOnly — true = only parents, false = only children, undefined = all
 * @param includeStats — include user progress stats (default true on backend)
 */
export async function fetchCategories(
  licenceCategoryId: number,
  parentOnly?: boolean | null,
  includeStats: boolean = true,
): Promise<CategoryResponse[]> {
  const params: Record<string, string | number | boolean> = {
    licenceCategoryId,
    includeStats,
  };
  if (parentOnly != null) {
    params.parentOnly = parentOnly;
  }

  const url = "/v1/categories";

  const response = await apiClient.get<ApiResponse<CategoryResponse[]>>(url, {
    params,
  });

  return response.data.data ?? [];
}

/**
 * Start a revision session for a leaf category.
 * Auth required.
 *
 */
export async function startRevisionSession(
  request: StartRevisionSessionRequest,
): Promise<RevisionSessionResponse> {
  const url = "/v1/content/revision-sessions";

  const response = await apiClient.post<ApiResponse<RevisionSessionResponse>>(
    url,
    request,
  );

  if (!response.data.data) {
    throw new Error("Empty revision session response");
  }

  return response.data.data;
}
