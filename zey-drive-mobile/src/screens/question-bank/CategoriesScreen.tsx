import { useCallback, useMemo, useState } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation, useRoute, useFocusEffect } from "@react-navigation/native";
import type { RouteProp } from "@react-navigation/native";
import { ClipboardList, Library, Map as MapIcon, TriangleAlert } from "lucide-react-native";
import { EmptyState, ErrorState, Header, Screen, SectionHeader, Text } from "@/components/ui";
import { LanguageButton } from "@/components/language";
import {
  CategoryCard,
  CategoryListSkeleton,
  OverallProgress,
  PracticeQuickLinks,
  UpgradeModal,
} from "@/components/categories";
import type { AppNavigation, RootStackParamList } from "@/navigation/types";
import { goToTab } from "@/navigation/helpers";
import { useCategories } from "@/hooks/useCategories";
import { useStartRevisionSession } from "@/hooks/useStartRevisionSession";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { useSubscriptionStore } from "@/store/subscription";
import { useLanguageStore } from "@/store/language";
import { useJurisdictionStore } from "@/store/jurisdiction";
import { useLicenceCategoryStore } from "@/store/licenceCategory/licenceCategoryStore";
import { getTranslatedText } from "@/utils/contentTranslation";
import type { CategoryResponse } from "@/types/category";

type CategoriesRouteProp = RouteProp<RootStackParamList, "Categories">;

/**
 * Practice topics. Root of the "Practice" tab (large header, no back) and also
 * pushed as "Categories" for a subcategory drill-down (compact header with back).
 */
export function CategoriesScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();
  const route = useRoute<CategoriesRouteProp>();
  const { colors } = useResolvedTheme();
  const isTabRoot = route.name === ("Practice" as string);

  // Practice tab root has no params: fall back to the selected licence category.
  const storedLicenceCategoryId = useLicenceCategoryStore((s) => s.selectedLicenceCategoryId);
  const licenceCategoryId = route.params?.licenceCategoryId ?? storedLicenceCategoryId ?? 0;
  const parentId = route.params?.parentId;
  const parentName = route.params?.parentName;

  const selectedLanguageCode = useLanguageStore((s) => s.language);
  const jurisdiction = useJurisdictionStore((s) => s.jurisdiction);

  // Subscription status — read non-reactively to avoid re-renders while
  // the screen is frozen behind PaywallScreen (react-native-screens freeze
  // + Zustand useSyncExternalStore can lose navigation context).
  const [hasActiveMobileSubscription, setHasActiveMobileSubscription] = useState(
    () => useSubscriptionStore.getState().isPremium,
  );
  const [upgradeModalVisible, setUpgradeModalVisible] = useState(false);
  const [loadingCategoryId, setLoadingCategoryId] = useState<number | null>(null);

  const {
    data: categories = [],
    isLoading,
    isError,
    error,
    refetch,
    isRefetching,
  } = useCategories(licenceCategoryId);

  // Refresh subscription status + categories when screen gains focus
  useFocusEffect(
    useCallback(() => {
      setHasActiveMobileSubscription(useSubscriptionStore.getState().isPremium);
      refetch();
    }, [refetch]),
  );

  // Root categories (parentCategoryId === null) or children of parentId
  const displayedCategories = useMemo(() => {
    if (parentId != null) {
      return categories.filter((c) => c.parentCategoryId === parentId);
    }
    return categories.filter((c) => c.parentCategoryId === null);
  }, [categories, parentId]);

  const {
    startSession,
    isError: isSessionError,
    error: sessionError,
  } = useStartRevisionSession();

  // ── Handlers ──────────────────────────────────────────────────────────

  const handleCategoryPress = useCallback(
    async (category: CategoryResponse) => {
      const hasSubcategories = (category.subcategories ?? []).length > 0;

      if (hasSubcategories) {
        navigation.push("Categories", {
          licenceCategoryId,
          parentId: category.id,
          parentName: getTranslatedText(category, "name", selectedLanguageCode),
        });
        return;
      }

      // Leaf category — check session state
      const hasIncomplete = category.hasIncompleteSession === true;
      const hasCompleted = (category.completedSessionIds ?? []).length > 0;

      if (hasIncomplete || !hasCompleted) {
        setLoadingCategoryId(category.id);
        // Start or resume session, then navigate based on result
        const data = await startSession({
          categoryId: category.id,
          licenceCategoryId,
          restart: false,
        });
        setLoadingCategoryId(null);
        if (!data) return;

        if (data.allQuestionsAttempted) {
          navigation.navigate("PracticeHistoryScreen", {
            categoryId: category.id,
            licenceCategoryId,
          });
        } else {
          navigation.navigate("QuestionScreen");
        }
      } else {
        // All sessions complete — go straight to history
        navigation.navigate("PracticeHistoryScreen", {
          categoryId: category.id,
          licenceCategoryId,
        });
      }
    },
    [licenceCategoryId, selectedLanguageCode, navigation, startSession],
  );

  const handleLockedPress = useCallback(() => {
    setUpgradeModalVisible(true);
  }, []);

  const handleHistoryPress = useCallback(
    (category: CategoryResponse) => {
      const isLocked = (category.isLocked ?? false) && !hasActiveMobileSubscription;
      if (isLocked) {
        setUpgradeModalVisible(true);
        return;
      }
      setLoadingCategoryId(category.id);
      startSession({
        categoryId: category.id,
        licenceCategoryId,
        restart: false,
      }).then((data) => {
        setLoadingCategoryId(null);
        if (!data) return;
        navigation.navigate("PracticeHistoryScreen", {
          categoryId: category.id,
          licenceCategoryId,
        });
      });
    },
    [licenceCategoryId, navigation, startSession, hasActiveMobileSubscription],
  );

  const handleUpgrade = useCallback(() => {
    setUpgradeModalVisible(false);
    navigation.navigate("PaywallScreen", {
      fromCategories: { licenceCategoryId, parentId, parentName },
    });
  }, [navigation, licenceCategoryId, parentId, parentName]);

  const handleRefresh = useCallback(() => {
    refetch();
  }, [refetch]);

  const goBackOrHome = useCallback(() => {
    if (!isTabRoot && navigation.canGoBack()) navigation.goBack();
    else goToTab(navigation, "Home");
  }, [isTabRoot, navigation]);

  // ── Header ────────────────────────────────────────────────────────────

  const header = isTabRoot ? (
    <Header size="large" title={t("practice.title")} subtitle={t("practice.subtitle")} right={<LanguageButton />} />
  ) : (
    <Header
      title={parentName ?? t("practice.title")}
      onBack={navigation.canGoBack() ? navigation.goBack : undefined}
      right={<LanguageButton />}
    />
  );
  const edges = isTabRoot ? (["top"] as const) : (["top", "bottom"] as const);

  // ── Guards ────────────────────────────────────────────────────────────

  if (!jurisdiction || !licenceCategoryId) {
    const noJurisdiction = !jurisdiction;
    return (
      <Screen header={header} edges={[...edges]}>
        <EmptyState
          icon={noJurisdiction ? MapIcon : ClipboardList}
          title={t(noJurisdiction ? "categories.missingJurisdictionTitle" : "categories.missingLicenceCategoryTitle")}
          message={t(
            noJurisdiction ? "categories.missingJurisdictionMessage" : "categories.missingLicenceCategoryMessage",
          )}
          actionLabel={isTabRoot ? t("tabs.home") : t("common.back")}
          onAction={goBackOrHome}
        />
      </Screen>
    );
  }

  const showList = !isLoading && !isError && displayedCategories.length > 0;

  return (
    <Screen
      scroll
      header={header}
      edges={[...edges]}
      refreshing={isRefetching}
      onRefresh={handleRefresh}
      contentClassName="pt-2"
    >
      <View className="gap-4">
        {isTabRoot && parentId == null ? (
          <PracticeQuickLinks onFlaggedPress={() => navigation.navigate("FlaggedQuestionsScreen")} />
        ) : null}

        {isSessionError ? (
          <View className="flex-row items-start gap-2 rounded-control bg-danger-tint p-3 dark:bg-danger-tint-dark">
            <TriangleAlert size={18} color={colors.danger} />
            <Text variant="callout" tone="danger" className="flex-1">
              {sessionError?.message ?? t("categories.sessionError")}
            </Text>
          </View>
        ) : null}

        {showList ? <OverallProgress categories={displayedCategories} /> : null}

        {isLoading ? <CategoryListSkeleton /> : null}

        {isError && !isLoading ? (
          <ErrorState
            fill={false}
            title={t("categories.fetchError")}
            message={__DEV__ && error?.message ? error.message : undefined}
            onRetry={() => refetch()}
          />
        ) : null}

        {!isLoading && !isError && displayedCategories.length === 0 ? (
          <EmptyState
            fill={false}
            icon={Library}
            title={t("categories.emptyTitle")}
            message={t("categories.emptyMessage")}
          />
        ) : null}

        {showList ? (
          <View>
            <SectionHeader title={t("practice.topicsTitle")} className="mt-0" />
            <View className="gap-3">
              {displayedCategories.map((category) => (
                <CategoryCard
                  key={category.id}
                  category={category}
                  activeLang={selectedLanguageCode}
                  hasSubscription={hasActiveMobileSubscription}
                  isStarting={loadingCategoryId === category.id}
                  onPress={handleCategoryPress}
                  onHistoryPress={handleHistoryPress}
                  onLockedPress={handleLockedPress}
                />
              ))}
            </View>
          </View>
        ) : null}
      </View>

      <UpgradeModal
        visible={upgradeModalVisible}
        onClose={() => setUpgradeModalVisible(false)}
        onUpgrade={handleUpgrade}
      />
    </Screen>
  );
}
