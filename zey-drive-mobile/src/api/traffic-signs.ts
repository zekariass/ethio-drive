import { apiClient } from "./client";
import type {
  TrafficSignCategory,
  TrafficSignsPage,
} from "@/types/traffic-signs";

/**
 * GET /api/v1/traffic-sign-categories/jurisdiction/{jurisdictionId}
 * Returns all traffic sign categories for the given jurisdiction.
 */
export async function fetchTrafficSignCategories(
  jurisdictionId: number,
): Promise<TrafficSignCategory[]> {
  const response = await apiClient.get(
    `/v1/traffic-sign-categories/jurisdiction/${jurisdictionId}`,
  );

  // Backend wraps responses in { data: <payload> }
  const payload = response.data?.data ?? response.data;

  if (Array.isArray(payload)) return payload;
  if (payload && Array.isArray(payload.content)) return payload.content;
  return [];
}

/**
 * GET /api/v1/traffic-signs/category/{categoryId}?page={p}&size={s}
 * Returns a paginated list of signs for the given category.
 */
export async function fetchTrafficSignsByCategory(
  categoryId: number,
  page: number,
  size: number = 10,
): Promise<TrafficSignsPage> {
  const response = await apiClient.get(
    `/v1/traffic-signs/category/${categoryId}`,
    { params: { page, size } },
  );
  // Backend wraps responses in { data: <payload> }
  const payload = response.data?.data ?? response.data;
  return payload as TrafficSignsPage;
}
