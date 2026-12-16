import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { ScrollView, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { RouteProp } from "@react-navigation/native";
import { ChevronDown, History, RotateCcw, TriangleAlert } from "lucide-react-native";
import {
  Button,
  Chip,
  EmptyState,
  ErrorState,
  Header,
  Screen,
  ScreenFooter,
  SectionHeader,
  SkeletonList,
  Text,
} from "@/components/ui";
import { LanguageButton } from "@/components/language";
import {
  AssetRenderer,
  OptionList,
  QuestionAccordionItem,
  SessionSummaryCard,
  type AnswerStatus,
} from "@/components/revision";
import { useRevisionStore } from "@/store/revision";
import { useAuthStore } from "@/store/auth";
import { useLanguageStore } from "@/store/language";
import { useCategories } from "@/hooks/useCategories";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { getLocalizedText, sortAssets } from "@/utils/content-utils";
import { getTranslatedText } from "@/utils/contentTranslation";
import { queryClient } from "@/config";
import { QUERY_KEYS } from "@/constants";
import { goToTab } from "@/navigation/helpers";
import type { AppNavigation, RootStackParamList } from "@/navigation/types";
import type { Question, RevisionQuestionAttempt } from "@/types/revision";

type HistoryRouteProp = RouteProp<RootStackParamList, "PracticeHistoryScreen">;

const resolveAttempt = (question: Question): RevisionQuestionAttempt | undefined =>
  question.currentSessionAttempt ?? (question as Question & { attempt?: RevisionQuestionAttempt }).attempt;

/** Completed practice rounds for one topic: round picker, result summary and answered questions. */
export function PracticeHistoryScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();
  const route = useRoute<HistoryRouteProp>();
  const { colors } = useResolvedTheme();
  const insets = useSafeAreaInsets();
  const { categoryId, licenceCategoryId } = route.params;

  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const contentLanguage = useLanguageStore((s) => s.language);

  // ── Categories (to find category + completedSessionIds) ─────────────
  const { data: categories = [], isLoading: categoriesLoading } = useCategories(licenceCategoryId);
  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === categoryId) ?? null,
    [categories, categoryId],
  );
  const completedSessionIds = useMemo(
    () => [...(selectedCategory?.completedSessionIds ?? [])],
    [selectedCategory],
  );

  // ── Revision store ─────────────────────────────────────────────────
  const {
    selectedSessionId,
    selectedSessionSummary,
    selectedSessionQuestions,
    selectedSessionPagination,
    categoryName,
    isLoading,
    error,
    openCompletedSession,
    loadCompletedSessionPage,
    initializeSession,
  } = useRevisionStore();

  const [expandedQuestionId, setExpandedQuestionId] = useState<number | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  // ── Guards ──────────────────────────────────────────────────────────
  const hasGuardedRef = useRef(false);
  useEffect(() => {
    if (hasGuardedRef.current) return;
    if (!isAuthenticated) {
      hasGuardedRef.current = true;
      navigation.replace("SignInScreen");
      return;
    }
    if (!categoryId) {
      hasGuardedRef.current = true;
      navigation.goBack();
    }
  }, [isAuthenticated, categoryId, navigation]);

  // ── Always open the latest completed session on mount ──────────────
  const hasAutoOpened = useRef(false);
  useEffect(() => {
    if (completedSessionIds.length > 0 && !hasAutoOpened.current) {
      hasAutoOpened.current = true;
      openCompletedSession(completedSessionIds[0]);
    }
  }, [completedSessionIds.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Handlers ────────────────────────────────────────────────────────

  const handleBack = useCallback(() => {
    if (navigation.canGoBack()) navigation.goBack();
    else goToTab(navigation, "Practice");
  }, [navigation]);

  const handleSessionPress = useCallback(
    (sessionId: string) => {
      openCompletedSession(sessionId);
      setExpandedQuestionId(null);
    },
    [openCompletedSession],
  );

  const handleStartAgain = useCallback(async () => {
    try {
      setIsStarting(true);
      setStartError(null);
      await initializeSession({ categoryId, licenceCategoryId, restart: true });
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.CATEGORIES] });
      navigation.replace("QuestionScreen");
    } catch {
      setStartError(t("history.failedToStart"));
    } finally {
      setIsStarting(false);
    }
  }, [categoryId, licenceCategoryId, initializeSession, navigation, t]);

  const handleLoadMore = useCallback(async () => {
    setIsLoadingMore(true);
    await loadCompletedSessionPage("next");
    setIsLoadingMore(false);
  }, [loadCompletedSessionPage]);

  const toggleQuestion = useCallback((questionId: number) => {
    setExpandedQuestionId((prev) => (prev === questionId ? null : questionId));
  }, []);

  // ── Render ──────────────────────────────────────────────────────────

  const displayName = selectedCategory
    ? getTranslatedText(selectedCategory, "name", contentLanguage)
    : categoryName || t("history.title");
  const sessionLabel = (idx: number) =>
    idx === 0 ? t("history.latest") : `${t("history.attempt")} ${completedSessionIds.length - idx}`;
  const selectedIdx = Math.max(0, completedSessionIds.indexOf(selectedSessionId ?? ""));
  const waitingForCategories = categoriesLoading && !selectedCategory;

  return (
    <Screen
      scroll
      edges={["top"]}
      header={
        <Header title={displayName} subtitle={t("history.sessionHistory")} onBack={handleBack} right={<LanguageButton />} />
      }
      footer={
        <ScreenFooter>
          <Button title={t("history.startAgain")} icon={RotateCcw} onPress={handleStartAgain} loading={isStarting} />
          <View style={{ height: insets.bottom }} />
        </ScreenFooter>
      }
      contentClassName="pt-2"
    >
      {startError ? (
        <View className="mb-3 flex-row items-start gap-2 rounded-control bg-danger-tint p-3 dark:bg-danger-tint-dark">
          <TriangleAlert size={18} color={colors.danger} />
          <Text variant="callout" tone="danger" className="flex-1">
            {startError}
          </Text>
        </View>
      ) : null}

      {waitingForCategories ? <SkeletonList rows={3} rowHeight={96} /> : null}

      {!waitingForCategories && completedSessionIds.length === 0 && !isLoading ? (
        <EmptyState
          icon={History}
          title={t("history.noCompletedSessions")}
          message={t("history.noCompletedSessionsMessage")}
          className="mt-10"
          fill={false}
        />
      ) : null}

      {completedSessionIds.length > 0 ? (
        <>
          {completedSessionIds.length > 1 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="-mx-screen mb-3"
              contentContainerClassName="gap-2 px-screen py-1"
            >
              {completedSessionIds.map((sessionId, idx) => (
                <Chip
                  key={sessionId}
                  label={sessionLabel(idx)}
                  selected={sessionId === selectedSessionId}
                  onPress={() => handleSessionPress(sessionId)}
                />
              ))}
            </ScrollView>
          ) : null}

          <SessionSummaryCard
            title={sessionLabel(selectedIdx)}
            summary={selectedSessionSummary}
            loading={isLoading}
          />

          {error && !isLoading ? (
            <ErrorState
              fill={false}
              message={error}
              onRetry={() => openCompletedSession(selectedSessionId ?? completedSessionIds[0])}
            />
          ) : null}

          <SectionHeader title={t("history.questionsTitle")} />

          {isLoading && selectedSessionQuestions.length === 0 ? (
            <SkeletonList rows={4} rowHeight={64} />
          ) : (
            <View className="gap-3">
              {selectedSessionQuestions.map((question, index) => {
                const attempt = resolveAttempt(question);
                const status: AnswerStatus = attempt == null ? "unknown" : attempt.isCorrect ? "correct" : "wrong";
                const questionText = getLocalizedText(question.text, question.translations, contentLanguage, [
                  "question",
                  "text",
                  "body",
                ]);
                const assets = sortAssets(question.assets);
                return (
                  <QuestionAccordionItem
                    key={question.id}
                    overline={t("history.questionNumber", { number: index + 1 })}
                    text={questionText}
                    status={status}
                    statusLabel={
                      status === "correct"
                        ? t("history.correct")
                        : status === "wrong"
                          ? t("history.incorrect")
                          : undefined
                    }
                    expanded={expandedQuestionId === question.id}
                    onToggle={() => toggleQuestion(question.id)}
                  >
                    {assets.length > 0 ? <AssetRenderer assets={assets} /> : null}
                    <OptionList
                      options={question.options}
                      selectedOptionId={attempt?.selectedOptionId}
                      correctOptionId={question.options.find((o) => o.isCorrect)?.id}
                      answerLocked
                      contentLanguage={contentLanguage}
                    />
                  </QuestionAccordionItem>
                );
              })}
            </View>
          )}

          {selectedSessionPagination?.hasNext ? (
            <Button
              title={t("history.loadMore")}
              variant="secondary"
              icon={ChevronDown}
              onPress={handleLoadMore}
              loading={isLoadingMore}
              className="mt-4"
            />
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}
