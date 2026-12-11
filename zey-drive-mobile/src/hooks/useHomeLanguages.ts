import { useState, useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { QUERY_KEYS } from "@/constants";
import { useAuthStore } from "@/store/auth";
import { useJurisdictionStore } from "@/store/jurisdiction";
import { fetchJurisdictionLanguages, fetchUserLanguagesList } from "@/api";
import { appStorage } from "@/utils/appStorage";
import type { LanguageInfo } from "@/types";

/**
 * Smart language-loading hook for the Home screen.
 *
 * Priority:
 * 1. Cached languages in local storage → show immediately while fetching
 * 2. Authenticated user → fetch user languages from backend (always runs)
 * 3. Unauthenticated → fetch jurisdiction languages from backend
 *
 * On successful fetch, updates local storage cache.
 * Cache is cleared by ProfileScreen after language add/delete.
 */
export function useHomeLanguages() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const jurisdiction = useJurisdictionStore((s) => s.jurisdiction);
  const jurisdictionId = jurisdiction?.id ?? null;

  const [cachedLanguages, setCachedLanguages] = useState<
    LanguageInfo[] | null
  >(null);
  const [cacheChecked, setCacheChecked] = useState(false);

  // Load cached languages from local storage on mount
  useEffect(() => {
    (async () => {
      try {
        const raw = await appStorage.getItem(appStorage.KEYS.CACHED_LANGUAGES);
        if (raw) {
          setCachedLanguages(JSON.parse(raw));
        }
      } catch {
        // ignore parse errors
      } finally {
        setCacheChecked(true);
      }
    })();
  }, []);

  // Always fetch jurisdiction languages — source of truth for metadata
  // (direction, shortDisplayName, displayName are null in user language responses)
  const jurisdictionQuery = useQuery<LanguageInfo[]>({
    queryKey: [QUERY_KEYS.JURISDICTION_LANGUAGES, jurisdictionId],
    queryFn: () => fetchJurisdictionLanguages(jurisdictionId!),
    enabled: !!jurisdictionId,
  });

  // Authenticated → also fetch user languages to know which ones the user has
  // Always enabled so invalidateQueries from ProfileScreen triggers a refetch
  const userQuery = useQuery({
    queryKey: [QUERY_KEYS.USER_LANGUAGES],
    queryFn: fetchUserLanguagesList,
    enabled: isAuthenticated,
  });

  // Build final language list:
  // - Authenticated: jurisdiction languages filtered to user's selected language IDs
  //   (jurisdiction data has complete metadata; user data provides the filter)
  // - Unauthenticated: all jurisdiction languages
  const fetchedLanguages: LanguageInfo[] | undefined = useMemo(() => {
    const jLangs = jurisdictionQuery.data;
    if (!jLangs) return undefined;

    if (isAuthenticated && userQuery.data) {
      // Build a set of language IDs the user has
      const userLangIds = new Set(userQuery.data.map((ul) => ul.language.id));
      return jLangs.filter((lang) => userLangIds.has(lang.id));
    }

    // Unauthenticated or user query still loading — show all jurisdiction languages
    return jLangs;
  }, [isAuthenticated, jurisdictionQuery.data, userQuery.data]);

  // Update local storage cache whenever fresh data arrives
  useEffect(() => {
    if (fetchedLanguages && fetchedLanguages.length > 0) {
      appStorage.setItem(
        appStorage.KEYS.CACHED_LANGUAGES,
        JSON.stringify(fetchedLanguages),
      );
      setCachedLanguages(fetchedLanguages);
    }
  }, [fetchedLanguages]);

  // Prefer fresh fetched data; fall back to cache while loading
  const languages = fetchedLanguages ?? cachedLanguages ?? [];

  return {
    languages,
    isLoading: !cacheChecked && languages.length === 0,
    isError: jurisdictionQuery.isError,
    refetch: jurisdictionQuery.refetch,
  };
}
