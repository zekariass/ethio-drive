import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation } from "@react-navigation/native";
import { MapPin, Signpost } from "lucide-react-native";
import { EmptyState, ErrorState, Header, Screen, Skeleton } from "@/components/ui";
import { LanguageButton } from "@/components/language";
import { TrafficSignCategoryCard } from "@/components/traffic-signs";
import { useTrafficSignsStore } from "@/store/traffic-signs";
import { useJurisdictionStore } from "@/store/jurisdiction";
import { useLanguageStore } from "@/store/language";
import { fetchTrafficSignCategories } from "@/api/traffic-signs";
import type { AppNavigation } from "@/navigation/types";
import type { TrafficSignCategory } from "@/types/traffic-signs";

/** Splits items into rows of two for the grid. */
function pairs<T>(items: T[]): [T, T | undefined][] {
  const rows: [T, T | undefined][] = [];
  for (let i = 0; i < items.length; i += 2) rows.push([items[i], items[i + 1]]);
  return rows;
}

export function TrafficSignCategoriesScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();

  const jurisdiction = useJurisdictionStore((s) => s.jurisdiction);
  const jurisdictionId = jurisdiction?.id ?? null;
  const language = useLanguageStore((s) => s.language);

  const categories = useTrafficSignsStore((s) => s.categories);
  const setCategories = useTrafficSignsStore((s) => s.setCategories);
  const isLoading = useTrafficSignsStore((s) => s.isLoading);
  const setIsLoading = useTrafficSignsStore((s) => s.setIsLoading);
  const error = useTrafficSignsStore((s) => s.error);
  const setError = useTrafficSignsStore((s) => s.setError);

  const [hasLoaded, setHasLoaded] = useState(false);

  const fetchCategories = useCallback(async () => {
    if (!jurisdictionId) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchTrafficSignCategories(jurisdictionId);
      setCategories(data);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : t("trafficSigns.categories.failedToLoad");
      setError(message);
    } finally {
      setIsLoading(false);
      setHasLoaded(true);
    }
  }, [jurisdictionId, setCategories, setIsLoading, setError, t]);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const openCategory = useCallback(
    (category: TrafficSignCategory) => navigation.navigate("TrafficSignDetailScreen", { categoryId: category.id }),
    [navigation],
  );

  const activeCategories = useMemo(
    () => (categories ?? []).filter((c) => c.isActive !== false),
    [categories],
  );

  const header = (
    <Header title={t("trafficSigns.categories.title")} onBack={() => navigation.goBack()} right={<LanguageButton />} />
  );

  let body: ReactNode;
  if (!jurisdictionId) {
    body = (
      <EmptyState
        icon={MapPin}
        title={t("categories.missingJurisdictionTitle")}
        message={t("categories.missingJurisdictionMessage")}
      />
    );
  } else if (isLoading || !hasLoaded) {
    body = (
      <View className="gap-3 pt-2">
        {[0, 1, 2].map((row) => (
          <View key={row} className="flex-row gap-3">
            <View className="flex-1">
              <Skeleton height={176} radius={16} />
            </View>
            <View className="flex-1">
              <Skeleton height={176} radius={16} />
            </View>
          </View>
        ))}
      </View>
    );
  } else if (error) {
    body = <ErrorState title={t("trafficSigns.categories.failedToLoad")} message={error} onRetry={fetchCategories} />;
  } else if (activeCategories.length === 0) {
    body = (
      <EmptyState
        icon={Signpost}
        title={t("trafficSigns.categories.emptyTitle")}
        message={t("trafficSigns.categories.emptyDescription")}
      />
    );
  }

  if (body) {
    return (
      <Screen edges={["top", "bottom"]} header={header}>
        {body}
      </Screen>
    );
  }

  return (
    <Screen scroll edges={["top", "bottom"]} header={header} contentClassName="pt-2">
      <View className="w-full max-w-[680px] gap-3 self-center">
        {pairs(activeCategories).map(([left, right]) => (
          <View key={left.id} className="flex-row gap-3">
            {/* M-2: per-category sign count from the content pack (hidden until available) */}
            <TrafficSignCategoryCard category={left} selectedLanguage={language} onPress={() => openCategory(left)} />
            {right ? (
              <TrafficSignCategoryCard category={right} selectedLanguage={language} onPress={() => openCategory(right)} />
            ) : (
              <View className="flex-1" />
            )}
          </View>
        ))}
      </View>
    </Screen>
  );
}
