import { useEffect, useCallback } from "react";
import { ActivityIndicator, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight, Flag } from "lucide-react-native";
import { Button, EmptyState, Header, Screen, SkeletonList, Text } from "@/components/ui";
import { LanguageButton } from "@/components/language";
import { FlaggedQuestionAccordion } from "@/components/revision";
import { useAuthStore } from "@/store/auth";
import { useFlaggedQuestionsStore } from "@/store/flagged-questions";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import type { AppNavigation } from "@/navigation/types";

/** Questions the learner flagged during practice, page by page. */
export function FlaggedQuestionsScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();
  const { colors } = useResolvedTheme();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  const flaggedQuestions = useFlaggedQuestionsStore((s) => s.flaggedQuestions);
  const loading = useFlaggedQuestionsStore((s) => s.loading);
  const page = useFlaggedQuestionsStore((s) => s.page);
  const hasMore = useFlaggedQuestionsStore((s) => s.hasMore);
  const expandedQuestionId = useFlaggedQuestionsStore((s) => s.expandedQuestionId);
  const setExpandedQuestion = useFlaggedQuestionsStore((s) => s.setExpandedQuestion);
  const fetchFlaggedQuestions = useFlaggedQuestionsStore((s) => s.fetchFlaggedQuestions);
  const reset = useFlaggedQuestionsStore((s) => s.reset);

  // Auth guard
  useEffect(() => {
    if (!isAuthenticated) {
      navigation.replace("SignInScreen");
    }
  }, [isAuthenticated, navigation]);

  // Initial fetch
  useEffect(() => {
    fetchFlaggedQuestions(0);
  }, [fetchFlaggedQuestions]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      reset();
    };
  }, [reset]);

  const handlePreviousPage = useCallback(() => {
    if (page > 0) fetchFlaggedQuestions(page - 1);
  }, [page, fetchFlaggedQuestions]);

  const handleNextPage = useCallback(() => {
    if (hasMore) fetchFlaggedQuestions(page + 1);
  }, [hasMore, page, fetchFlaggedQuestions]);

  const handleRefresh = useCallback(() => {
    fetchFlaggedQuestions(page);
  }, [page, fetchFlaggedQuestions]);

  if (!isAuthenticated) return null;

  const isInitialLoading = loading && flaggedQuestions.length === 0;
  const isEmpty = flaggedQuestions.length === 0 && !loading;
  const showPager = flaggedQuestions.length > 0 && !loading && (page > 0 || hasMore);

  return (
    <Screen
      scroll
      edges={["top", "bottom"]}
      header={<Header title={t("flagged.title")} onBack={navigation.goBack} right={<LanguageButton />} />}
      refreshing={loading && flaggedQuestions.length > 0}
      onRefresh={handleRefresh}
      contentClassName="pt-1"
    >
      {!isEmpty ? (
        <Text variant="callout" tone="muted" className="mb-4">
          {t("flagged.subtitle")}
        </Text>
      ) : null}

      {isInitialLoading ? <SkeletonList rows={4} rowHeight={64} /> : null}

      {isEmpty ? (
        <EmptyState
          icon={Flag}
          title={t("flagged.emptyTitle")}
          message={t("flagged.emptyDescription")}
          fill={false}
          className="mt-12"
        />
      ) : null}

      {flaggedQuestions.length > 0 ? (
        <View className="gap-3">
          {flaggedQuestions.map((fq) => (
            <FlaggedQuestionAccordion
              key={fq.id}
              flaggedQuestion={fq}
              isExpanded={expandedQuestionId === fq.question.id}
              onToggle={() =>
                setExpandedQuestion(expandedQuestionId === fq.question.id ? null : fq.question.id)
              }
            />
          ))}
        </View>
      ) : null}

      {loading && flaggedQuestions.length > 0 ? (
        <View className="items-center py-4">
          <ActivityIndicator size="small" color={colors.primary} />
        </View>
      ) : null}

      {showPager ? (
        <View className="mt-5 flex-row items-center gap-3">
          <View className="flex-1">
            <Button
              title={t("flagged.previous")}
              variant="secondary"
              size="sm"
              icon={ChevronLeft}
              onPress={handlePreviousPage}
              disabled={page === 0}
            />
          </View>
          <Text variant="label" tone="muted">
            {t("flagged.pageLabel", { page: page + 1 })}
          </Text>
          <View className="flex-1">
            <Button
              title={t("flagged.next")}
              variant="secondary"
              size="sm"
              iconRight={ChevronRight}
              onPress={handleNextPage}
              disabled={!hasMore}
            />
          </View>
        </View>
      ) : null}
    </Screen>
  );
}
