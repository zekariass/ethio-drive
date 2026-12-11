import { useQuery } from "@tanstack/react-query";
import { QUERY_KEYS } from "@/constants";
import { useJurisdictionStore } from "@/store/jurisdiction";
import { fetchLicenceCategories } from "@/api";
import type { LicenceCategoryResponse } from "@/types/licenceCategory";

/**
 * Fetch licence categories for the currently saved jurisdiction.
 * This is a public endpoint — no auth required.
 */
export function useLicenceCategories() {
  const jurisdiction = useJurisdictionStore((s) => s.jurisdiction);
  const jurisdictionId = jurisdiction?.id ?? null;

  return useQuery<LicenceCategoryResponse[]>({
    queryKey: [QUERY_KEYS.LICENCE_CATEGORIES, jurisdictionId],
    queryFn: () => fetchLicenceCategories(jurisdictionId!),
    enabled: !!jurisdictionId,
  });
}
