import { useQuery } from "@tanstack/react-query";
import { QUERY_KEYS } from "@/constants";
import { fetchJurisdictions } from "@/services";
import type { JurisdictionResponse } from "@/types";

interface UseJurisdictionsOptions {
  enabled?: boolean;
}

export function useJurisdictions(options?: UseJurisdictionsOptions) {
  return useQuery<JurisdictionResponse[]>({
    queryKey: [QUERY_KEYS.JURISDICTIONS],
    queryFn: fetchJurisdictions,
    enabled: options?.enabled,
  });
}
