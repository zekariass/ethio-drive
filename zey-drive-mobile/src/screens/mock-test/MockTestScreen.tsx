import { useState, useEffect, useRef, useCallback } from "react";
import { ActivityIndicator, BackHandler, Pressable, ScrollView, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RouteProp } from "@react-navigation/native";
import { CircleAlert, X } from "lucide-react-native";
import { ErrorState, Header, LoadingState, Screen, Text } from "@/components/ui";
import {
  LeaveDialog,
  MockQuestionView,
  MockTestBottomBar,
  MockTestTopBar,
  QuestionNavigatorSheet,
  SubmitDialog,
  TimeUpDialog,
} from "@/components/mock-test";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { useLanguageStore } from "@/store/language";
import { useMockTestStore } from "@/store/mock-test";
import { fetchMockTestQuestions, submitMockTestAnswers } from "@/api/mock-test";
import { goToTab } from "@/navigation/helpers";
import type { RootStackParamList } from "@/navigation/types";
import type { SubmitMockTestAnswersRequest } from "@/types/mock-test";

type NavProp = NativeStackNavigationProp<RootStackParamList, "MockTestScreen">;
type MockTestRoute = RouteProp<RootStackParamList, "MockTestScreen">;

export function MockTestScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NavProp>();
  const route = useRoute<MockTestRoute>();
  const { colors } = useResolvedTheme();
  const languageCode = useLanguageStore((s) => s.language);

  const {
    testState,
    initializeTest,
    updateAnswer,
    setCurrentQuestion,
    updateTimeRemaining,
    clearTest,
    getAnsweredCount,
    isQuestionAnswered,
  } = useMockTestStore();

  const { jurisdictionId, licenceCategoryId } = route.params ?? {};

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showSubmitDialog, setShowSubmitDialog] = useState(false);
  const [showTimeUpDialog, setShowTimeUpDialog] = useState(false);
  const [showLeaveDialog, setShowLeaveDialog] = useState(false);
  const [showNavigator, setShowNavigator] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasSubmittedRef = useRef(false);
  const scrollRef = useRef<ScrollView>(null);

  // ── Derived values ──
  const currentQuestion = testState?.questions?.[testState.currentQuestionIndex] ?? null;
  const answeredCount = getAnsweredCount();
  const totalQuestions = testState?.questions?.length ?? 0;
  const isLastQuestion = testState
    ? testState.currentQuestionIndex === (testState.questions?.length ?? 0) - 1
    : false;

  // ── Load test on mount (resumes a persisted, unexpired test) ──
  useEffect(() => {
    const loadTest = async () => {
      if (!jurisdictionId || !licenceCategoryId) {
        setError(t("mockTest.screen.invalidParams"));
        navigation.goBack();
        return;
      }

      if (testState && testState.endTime > Date.now()) {
        setLoading(false);
        return;
      }

      if (testState && testState.endTime <= Date.now()) {
        clearTest();
      }

      try {
        const data = await fetchMockTestQuestions(jurisdictionId, licenceCategoryId);
        initializeTest(data, jurisdictionId, licenceCategoryId);
        setLoading(false);
      } catch (err: any) {
        setError(err?.message ?? t("mockTest.screen.loadError"));
        setLoading(false);
      }
    };

    loadTest();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Countdown timer ──
  useEffect(() => {
    if (!testState?.endTime) return;

    const interval = setInterval(() => {
      const now = Date.now();
      const remaining = Math.max(0, Math.floor((testState.endTime - now) / 1000));
      updateTimeRemaining(remaining);

      if (now >= testState.endTime && !hasSubmittedRef.current) {
        hasSubmittedRef.current = true;
        clearInterval(interval);
        handleAutoSubmit();
      }
    }, 1000);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [testState?.endTime]);

  // ── New question → back to the top ──
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [testState?.currentQuestionIndex]);

  // ── Android back → confirm leaving ──
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (testState && !submitting) {
        setShowLeaveDialog(true);
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [testState, submitting]);

  // ── Event handlers ──
  const handleSelectOption = useCallback(
    (questionId: number, optionId: number) => {
      updateAnswer(questionId, optionId);
    },
    [updateAnswer],
  );

  const handlePrevious = useCallback(() => {
    if (!testState) return;
    setCurrentQuestion(testState.currentQuestionIndex - 1);
  }, [testState, setCurrentQuestion]);

  const handleNext = useCallback(() => {
    if (!testState || !currentQuestion) return;
    if (isLastQuestion) {
      setShowSubmitDialog(true);
      return;
    }
    setCurrentQuestion(testState.currentQuestionIndex + 1);
  }, [testState, currentQuestion, isLastQuestion, setCurrentQuestion]);

  const handleJumpTo = useCallback(
    (index: number) => {
      setCurrentQuestion(index);
      setShowNavigator(false);
    },
    [setCurrentQuestion],
  );

  const handleReviewSubmit = useCallback(() => {
    setShowNavigator(false);
    // Let the sheet's modal dismiss before presenting the dialog's modal (iOS).
    setTimeout(() => setShowSubmitDialog(true), 250);
  }, []);

  const handleLeave = useCallback(() => {
    setShowLeaveDialog(false);
    // The test stays persisted; it can be resumed from the Mock tab.
    if (navigation.canGoBack()) navigation.goBack();
    else goToTab(navigation, "Mock");
  }, [navigation]);

  const submitTest = useCallback(
    async (isAutoSubmit = false) => {
      if (!testState || submitting) return;
      setSubmitting(true);

      const timeTakenSeconds = Math.floor((Date.now() - testState.startTime) / 1000);
      const answersArray = Object.values(testState.answers).map((a) => ({
        questionId: a.questionId,
        selectedOptionId: a.selectedOptionId,
        timeTakenSeconds: a.timeTakenSeconds,
      }));

      if (answersArray.length === 0 && isAutoSubmit) {
        clearTest();
        navigation.navigate("MockTestHistoryScreen");
        return;
      }

      try {
        const payload: SubmitMockTestAnswersRequest = {
          jurisdictionId: testState.jurisdictionId,
          licenceCategoryId: testState.licenceCategoryId,
          timeTakenSeconds,
          answers: answersArray,
        };
        const result = await submitMockTestAnswers(payload);
        // The API may return the ID as `id`, `mockTestId`, or nested in `data`
        const resultData = (result as any)?.data ?? result;
        const mockTestId = resultData?.id ?? resultData?.mockTestId ?? (result as any)?.mockTestId;
        clearTest();

        if (isAutoSubmit) {
          navigation.navigate("MockTestHistoryScreen");
        } else {
          navigation.navigate("MockTestResultsScreen", {
            testId: mockTestId,
            results: resultData,
          });
        }
      } catch (err: any) {
        setError(err?.message ?? t("mockTest.screen.submitError"));
        setSubmitting(false);
      }
    },
    [testState, submitting, clearTest, navigation, t],
  );

  const handleAutoSubmit = useCallback(() => {
    // Only one modal at a time (iOS can't stack RN Modals).
    setShowNavigator(false);
    setShowSubmitDialog(false);
    setShowLeaveDialog(false);
    setShowTimeUpDialog(true);
    setTimeout(() => {
      submitTest(true);
    }, 2000);
  }, [submitTest]);

  // ── Loading ──
  if (loading) {
    return (
      <Screen edges={["top", "bottom"]}>
        <LoadingState message={t("mockTest.common.loading")} />
      </Screen>
    );
  }

  // ── Could not load ──
  if (!testState || !currentQuestion) {
    return (
      <Screen
        edges={["top", "bottom"]}
        header={<Header title={t("mockTest.screen.title")} onBack={() => navigation.goBack()} />}
      >
        <ErrorState
          message={error ?? t("mockTest.screen.loadError")}
          onRetry={() => navigation.goBack()}
          retryLabel={t("mockTest.result.back")}
        />
      </Screen>
    );
  }

  // ── Submitting ──
  if (submitting) {
    return (
      <Screen edges={["top", "bottom"]}>
        <View className="flex-1 items-center justify-center px-8">
          <ActivityIndicator size="large" color={colors.primary} />
          <Text variant="h3" align="center" className="mt-4">
            {t("mockTest.screen.submitting")}
          </Text>
          <Text variant="callout" tone="muted" align="center" className="mt-1">
            {t("mockTest.screen.submittingMessage")}
          </Text>
        </View>
        <TimeUpDialog visible={showTimeUpDialog} />
      </Screen>
    );
  }

  const selectedAnswer = testState.answers[currentQuestion.questionId];

  return (
    <Screen
      edges={["top", "bottom"]}
      padded={false}
      header={
        <MockTestTopBar
          currentIndex={testState.currentQuestionIndex}
          total={totalQuestions}
          answeredCount={answeredCount}
          timeRemaining={testState.timeRemaining}
          onClose={() => setShowLeaveDialog(true)}
        />
      }
      footer={
        <MockTestBottomBar
          canGoPrev={testState.currentQuestionIndex > 0}
          canGoNext={isQuestionAnswered(currentQuestion.questionId)}
          isLast={isLastQuestion}
          answeredCount={answeredCount}
          total={totalQuestions}
          onPrev={handlePrevious}
          onNext={handleNext}
          onOpenNavigator={() => setShowNavigator(true)}
        />
      }
    >
      {error ? (
        <Pressable
          accessibilityRole="alert"
          onPress={() => setError(null)}
          className="mx-screen mt-3 flex-row items-center gap-2 rounded-control bg-danger-tint px-4 py-3 dark:bg-danger-tint-dark"
        >
          <CircleAlert size={18} color={colors.danger} strokeWidth={2.2} />
          <Text variant="callout" tone="danger" className="flex-1">
            {error}
          </Text>
          <X size={16} color={colors.danger} strokeWidth={2.2} />
        </Pressable>
      ) : null}

      <ScrollView
        ref={scrollRef}
        className="flex-1"
        contentContainerClassName="px-screen pb-8"
        showsVerticalScrollIndicator={false}
      >
        <MockQuestionView
          question={currentQuestion}
          selectedOptionId={selectedAnswer?.selectedOptionId}
          onSelect={handleSelectOption}
          languageCode={languageCode}
        />
      </ScrollView>

      <QuestionNavigatorSheet
        visible={showNavigator}
        onClose={() => setShowNavigator(false)}
        questions={testState.questions ?? []}
        answers={testState.answers}
        currentIndex={testState.currentQuestionIndex}
        onSelect={handleJumpTo}
        onReviewSubmit={handleReviewSubmit}
      />

      <SubmitDialog
        visible={showSubmitDialog}
        answered={answeredCount}
        total={totalQuestions}
        submitting={submitting}
        onCancel={() => setShowSubmitDialog(false)}
        onConfirm={() => {
          setShowSubmitDialog(false);
          submitTest(false);
        }}
      />

      <LeaveDialog visible={showLeaveDialog} onStay={() => setShowLeaveDialog(false)} onLeave={handleLeave} />

      <TimeUpDialog visible={showTimeUpDialog} />
    </Screen>
  );
}
