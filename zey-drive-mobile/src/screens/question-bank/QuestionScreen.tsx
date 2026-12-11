import { useState, useEffect, useCallback, useRef } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation } from "@react-navigation/native";
import { CircleHelp, RotateCcw, TriangleAlert } from "lucide-react-native";
import { Button, Dialog, EmptyState, Header, Screen, ScreenFooter, Text } from "@/components/ui";
import { LanguageButton } from "@/components/language";
import {
  FlagButton,
  QuestionCard,
  RevisionNavigationBar,
  RevisionProgressBar,
} from "@/components/revision";
import { useRevisionStore } from "@/store/revision";
import { useAuthStore } from "@/store/auth";
import { useLanguageStore } from "@/store/language";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { queryClient } from "@/config";
import { QUERY_KEYS } from "@/constants";
import { haptics } from "@/utils/haptics";
import type { AppNavigation } from "@/navigation/types";

/** Practice (revision) question flow: one question at a time with instant feedback. */
export function QuestionScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();
  const { colors } = useResolvedTheme();

  // ── Auth guard ──────────────────────────────────────────────────────
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  // ── Language ────────────────────────────────────────────────────────
  const contentLanguage = useLanguageStore((s) => s.language);

  // ── Revision store ─────────────────────────────────────────────────
  const {
    currentSession,
    questions,
    currentIndex,
    answers,
    explanations,
    tips,
    viewedExplanation,
    viewedTip,
    questionStartTimes,
    flaggedQuestions,
    sessionPagination,
    activeLicenceCategoryId,
    activeCategoryId,
    categoryName,
    isLoading,
    error,
    setCurrentIndex,
    loadAdjacentQuestions,
    startQuestionTimer,
    setQuestionElapsedSeconds,
    submitAnswer,
    fetchExplanation,
    fetchTips,
    prefetchQuestionContext,
    markExplanationViewed,
    markTipViewed,
    setQuestionFlagged,
    completeSession,
    restartCurrentSession,
  } = useRevisionStore();

  // ── Local screen state ─────────────────────────────────────────────
  const [localSelectedOptionIds, setLocalSelectedOptionIds] = useState<Record<number, number>>({});
  const [explanationVisibility, setExplanationVisibility] = useState<Record<number, boolean>>({});
  const [tipsVisibility, setTipsVisibility] = useState<Record<number, boolean>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmRestart, setConfirmRestart] = useState(false);
  // Which options the user got right locally (before submit)
  const [localCorrectMap, setLocalCorrectMap] = useState<
    Record<number, { correctOptionId: number; isCorrect: boolean }>
  >({});
  const scrollRef = useRef<ScrollView>(null);

  // ── Guards ─────────────────────────────────────────────────────────
  const hasGuardedRef = useRef(false);
  useEffect(() => {
    if (hasGuardedRef.current) return;
    if (!isAuthenticated) {
      hasGuardedRef.current = true;
      navigation.replace("SignInScreen");
      return;
    }
    if (!currentSession) {
      hasGuardedRef.current = true;
      navigation.goBack();
    }
  }, [isAuthenticated, currentSession, navigation]);

  // ── Derived values ─────────────────────────────────────────────────
  const currentQuestion = questions[currentIndex] ?? null;
  const currentQuestionId = currentQuestion?.id;
  const currentAnswer = currentQuestionId ? answers[currentQuestionId] : undefined;
  const isAnswered = Boolean(currentAnswer);
  const selectedOptionId = currentQuestionId
    ? (localSelectedOptionIds[currentQuestionId] ?? currentAnswer?.selectedOptionId)
    : undefined;
  const localCorrectInfo = currentQuestionId ? localCorrectMap[currentQuestionId] : undefined;
  const isCorrectAnswer = currentAnswer?.isCorrect === true || localCorrectInfo?.isCorrect === true;
  const correctOptionId = currentAnswer?.correctOptionId ?? localCorrectInfo?.correctOptionId;
  const currentExplanation = currentQuestionId ? explanations[currentQuestionId] : undefined;
  const currentTips = currentQuestionId ? (tips[currentQuestionId] ?? []) : [];
  const showExplanation = currentQuestionId ? (explanationVisibility[currentQuestionId] ?? false) : false;
  const showTips = currentQuestionId ? (tipsVisibility[currentQuestionId] ?? false) : false;
  const canGoPrevious = currentIndex > 0 || Boolean(sessionPagination?.hasPrevious);
  const canGoNext = Boolean(selectedOptionId || currentAnswer);
  const isFinalQuestion = currentIndex === questions.length - 1 && !sessionPagination?.hasNext;
  const currentIsFlagged = currentQuestionId
    ? (flaggedQuestions[currentQuestionId] ?? currentQuestion?.isFlagged ?? false)
    : false;

  // ── Timer + prefetch on question change ────────────────────────────
  useEffect(() => {
    if (!currentQuestionId) return;
    startQuestionTimer(currentQuestionId);
    const nextId = questions[currentIndex + 1]?.id;
    prefetchQuestionContext(nextId ? [currentQuestionId, nextId] : [currentQuestionId]);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [currentQuestionId]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Handlers ───────────────────────────────────────────────────────

  const handleSelectOption = useCallback(
    async (optionId: number) => {
      if (!currentQuestionId || !currentQuestion) return;
      // Already correct (submitted or local) or already submitted: no changes.
      if (isCorrectAnswer) return;
      if (isAnswered) return;

      setLocalSelectedOptionIds((prev) => ({ ...prev, [currentQuestionId]: optionId }));

      // Correctness comes from the option's isCorrect field
      const selectedOption = currentQuestion.options.find((o) => o.id === optionId);
      const correctOpt = currentQuestion.options.find((o) => o.isCorrect);
      if (selectedOption && correctOpt) {
        const right = selectedOption.isCorrect === true;
        if (right) haptics.success();
        else haptics.error();
        setLocalCorrectMap((prev) => ({
          ...prev,
          [currentQuestionId]: { correctOptionId: correctOpt.id, isCorrect: right },
        }));
      } else {
        haptics.selection();
      }

      // Fetch explanation and tips
      await Promise.all([fetchExplanation(currentQuestionId), fetchTips(currentQuestionId)]);
      markExplanationViewed(currentQuestionId);
      markTipViewed(currentQuestionId);
      setExplanationVisibility((prev) => ({ ...prev, [currentQuestionId]: true }));
      setTipsVisibility((prev) => ({ ...prev, [currentQuestionId]: true }));
    },
    [
      isAnswered,
      isCorrectAnswer,
      currentQuestionId,
      currentQuestion,
      fetchExplanation,
      fetchTips,
      markExplanationViewed,
      markTipViewed,
    ],
  );

  const submitCurrentAnswer = useCallback(async (): Promise<boolean> => {
    if (isAnswered) return true;
    if (!selectedOptionId || !currentQuestionId || !currentSession) return false;

    const elapsed = Math.max(
      1,
      Math.floor((Date.now() - (questionStartTimes[currentQuestionId] ?? Date.now())) / 1000),
    );
    setQuestionElapsedSeconds(currentQuestionId, elapsed);

    try {
      setIsSubmitting(true);
      setSubmitError(null);
      await submitAnswer(currentSession.id, {
        questionId: currentQuestionId,
        selectedOptionId,
        timeTakenSeconds: elapsed,
        viewedExplanation: viewedExplanation[currentQuestionId] ?? false,
        viewedTip: viewedTip[currentQuestionId] ?? false,
      });
      return true;
    } catch {
      setSubmitError(t("question.failedToSubmit"));
      return false;
    } finally {
      setIsSubmitting(false);
    }
  }, [
    isAnswered,
    selectedOptionId,
    currentQuestionId,
    currentSession,
    questionStartTimes,
    viewedExplanation,
    viewedTip,
    setQuestionElapsedSeconds,
    submitAnswer,
    t,
  ]);

  const handleComplete = useCallback(async () => {
    if (!currentSession || !activeCategoryId || !activeLicenceCategoryId) {
      navigation.goBack();
      return;
    }
    try {
      setIsSubmitting(true);
      await completeSession(currentSession.id);
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.CATEGORIES] });
      navigation.replace("PracticeHistoryScreen", {
        categoryId: activeCategoryId,
        licenceCategoryId: activeLicenceCategoryId,
      });
    } catch {
      setSubmitError(t("question.failedToComplete"));
    } finally {
      setIsSubmitting(false);
    }
  }, [currentSession, activeCategoryId, activeLicenceCategoryId, completeSession, navigation, t]);

  const handleNext = useCallback(async () => {
    const submitted = await submitCurrentAnswer();
    if (!submitted) return;

    if (currentIndex < questions.length - 1) {
      setCurrentIndex(currentIndex + 1);
      return;
    }

    const loaded = await loadAdjacentQuestions("next");
    if (loaded) {
      const store = useRevisionStore.getState();
      const currentQId = questions[currentIndex]?.id;
      const newIdx = store.questions.findIndex((q) => q.id === currentQId);
      if (newIdx >= 0 && newIdx < store.questions.length - 1) {
        setCurrentIndex(newIdx + 1);
      }
      return;
    }

    await handleComplete();
  }, [submitCurrentAnswer, currentIndex, questions, setCurrentIndex, loadAdjacentQuestions, handleComplete]);

  const handlePrevious = useCallback(async () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
      return;
    }
    const loaded = await loadAdjacentQuestions("previous");
    if (loaded) {
      const store = useRevisionStore.getState();
      const currentQId = questions[currentIndex]?.id;
      const newIdx = store.questions.findIndex((q) => q.id === currentQId);
      if (newIdx > 0) {
        setCurrentIndex(newIdx - 1);
      }
    }
  }, [currentIndex, questions, setCurrentIndex, loadAdjacentQuestions]);

  const handleRestartSession = useCallback(async () => {
    setConfirmRestart(false);
    try {
      await restartCurrentSession();
      setLocalSelectedOptionIds({});
      setLocalCorrectMap({});
      setExplanationVisibility({});
      setTipsVisibility({});
      setSubmitError(null);
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.CATEGORIES] });
    } catch {
      setSubmitError(t("question.failedToRestart"));
    }
  }, [restartCurrentSession, t]);

  const handleToggleExplanation = useCallback(() => {
    if (!currentQuestionId) return;
    const isVisible = explanationVisibility[currentQuestionId] ?? false;
    setExplanationVisibility((prev) => ({ ...prev, [currentQuestionId]: !isVisible }));
    if (!isVisible) {
      fetchExplanation(currentQuestionId);
      markExplanationViewed(currentQuestionId);
    }
  }, [currentQuestionId, explanationVisibility, fetchExplanation, markExplanationViewed]);

  const handleToggleTips = useCallback(() => {
    if (!currentQuestionId) return;
    const isVisible = tipsVisibility[currentQuestionId] ?? false;
    setTipsVisibility((prev) => ({ ...prev, [currentQuestionId]: !isVisible }));
    if (!isVisible) {
      fetchTips(currentQuestionId);
      markTipViewed(currentQuestionId);
    }
  }, [currentQuestionId, tipsVisibility, fetchTips, markTipViewed]);

  const handleFlagToggled = useCallback(
    (flagged: boolean) => {
      if (!currentQuestionId) return;
      setQuestionFlagged(currentQuestionId, flagged);
    },
    [currentQuestionId, setQuestionFlagged],
  );

  // ── Render ─────────────────────────────────────────────────────────

  if (!currentSession) return null;

  const bannerError = submitError ?? error;

  const header = (
    <View>
      <Header
        onClose={() => navigation.goBack()}
        title={
          questions.length > 0
            ? t("question.counter", { current: currentIndex + 1, total: questions.length })
            : categoryName
        }
        subtitle={questions.length > 0 ? categoryName : undefined}
        right={
          <View className="flex-row items-center gap-1">
            {currentQuestionId ? (
              <FlagButton
                questionId={currentQuestionId}
                isFlagged={currentIsFlagged}
                onFlagToggled={handleFlagToggled}
              />
            ) : null}
            <LanguageButton />
          </View>
        }
      />
      <RevisionProgressBar currentIndex={currentIndex} totalQuestions={questions.length} />
    </View>
  );

  const footer = (
    <ScreenFooter>
      {bannerError ? (
        <View className="mb-3 flex-row items-start gap-2 rounded-control bg-danger-tint p-3 dark:bg-danger-tint-dark">
          <TriangleAlert size={18} color={colors.danger} />
          <Text variant="callout" tone="danger" className="flex-1">
            {bannerError}
          </Text>
        </View>
      ) : null}
      <RevisionNavigationBar
        canGoPrevious={canGoPrevious}
        canGoNext={canGoNext}
        isFinalQuestion={isFinalQuestion}
        isLoading={isSubmitting}
        onPrevious={handlePrevious}
        onNext={handleNext}
      />
    </ScreenFooter>
  );

  return (
    <Screen header={header} footer={questions.length > 0 ? footer : undefined} padded={false}>
      <ScrollView
        ref={scrollRef}
        className="flex-1"
        contentContainerClassName="px-screen pt-3 pb-6"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {questions.length === 0 && !isLoading ? (
          <EmptyState fill={false} icon={CircleHelp} title={t("question.noQuestions")} className="mt-10" />
        ) : null}

        {currentQuestion ? (
          <QuestionCard
            question={currentQuestion}
            selectedOptionId={selectedOptionId}
            isAnswered={isAnswered}
            isCorrectAnswer={isCorrectAnswer}
            correctOptionId={correctOptionId}
            explanation={currentExplanation}
            tips={currentTips}
            showExplanation={showExplanation}
            showTips={showTips}
            contentLanguage={contentLanguage}
            // M-2: pass the question's book section (e.g. "3.2") + open the reader there
            bookSection={null}
            onSelectOption={handleSelectOption}
            onToggleExplanation={handleToggleExplanation}
            onToggleTips={handleToggleTips}
          />
        ) : null}

        {currentQuestion ? (
          <View className="items-center">
            <Button
              title={t("question.restart")}
              variant="ghost"
              size="sm"
              icon={RotateCcw}
              fullWidth={false}
              onPress={() => setConfirmRestart(true)}
              disabled={isLoading || isSubmitting}
            />
          </View>
        ) : null}
      </ScrollView>

      {isLoading ? (
        <View className="absolute inset-0 items-center justify-center bg-canvas/70 dark:bg-canvas-dark/70">
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : null}

      <Dialog
        visible={confirmRestart}
        onClose={() => setConfirmRestart(false)}
        title={t("question.restartTitle")}
        message={t("question.restartMessage")}
        actions={
          <>
            <Button title={t("question.restart")} icon={RotateCcw} onPress={handleRestartSession} />
            <Button title={t("common.cancel")} variant="ghost" onPress={() => setConfirmRestart(false)} />
          </>
        }
      />
    </Screen>
  );
}
