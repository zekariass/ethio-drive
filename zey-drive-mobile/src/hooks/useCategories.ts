import { useQuery } from "@tanstack/react-query";
import { QUERY_KEYS } from "@/constants";
import { fetchCategories } from "@/api/categories";
import type { CategoryResponse } from "@/types/category";

/**
 * Fetch categories for a licence category.
 * Uses GET /api/v1/categories with licenceCategoryId filter.
 * Auth required (interceptor attaches token).
 *
 * @param parentOnly — true = only parents, false = only children, undefined = all
 */
export function useCategories(
  licenceCategoryId: number | null,
  parentOnly?: boolean | null,
) {
  return useQuery<CategoryResponse[]>({
    queryKey: [
      QUERY_KEYS.CATEGORIES,
      licenceCategoryId,
      parentOnly ?? "all",
    ],
    queryFn: () => fetchCategories(licenceCategoryId!, parentOnly),
    enabled: !!licenceCategoryId,
  });
}
