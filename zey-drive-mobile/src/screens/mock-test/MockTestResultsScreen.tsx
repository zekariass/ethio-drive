import { useState, useEffect, useCallback, useMemo } from "react";
import { BackHandler, FlatList, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useFocusEffect, useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RouteProp } from "@react-navigation/native";
import { CircleCheck, History, House, RotateCcw } from "lucide-react-native";
import {
  Button,
  EmptyState,
  ErrorState,
  Header,
  IconButton,
  Screen,
  ScreenFooter,
  SegmentedControl,
  Skeleton,
  SkeletonList,
  Text,
} from "@/components/ui";
import { LanguageButton } from "@/components/language";
import {
  CategoryBreakdown,
  ExplanationHtmlProvider,
  QuestionReviewItem,
  ResultHero,
  leaveToMockTabOrBack,
} from "@/components/mock-test";
import { useLanguageStore } from "@/store/language";
import { fetchMockTestResults } from "@/api/mock-test";
import { goToTab } from "@/navigation/helpers";
import type { RootStackParamList } from "@/navigation/types";
import type { SubmitMockTestAnswersResponse, MockTestQuestionResult } from "@/types/mock-test";

type NavProp = NativeStackNavigationProp<RootStackParamList, "MockTestResultsScreen">;
type ResultsRoute = RouteProp<RootStackParamList, "MockTestResultsScreen">;
type ReviewFilter = "all" | "incorrect";

export function MockTestResultsScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NavProp>();
  const route = useRoute<ResultsRoute>();
  const languageCode = useLanguageStore((s) => s.language);

  const params = route.params as { testId?: number; results?: SubmitMockTestAnswersResponse } | undefined;
  const passedResults = params?.results;
  const testId = params?.testId;

  const [results, setResults] = useState<SubmitMockTestAnswersResponse | null>(passedResults ?? null);
  const [loading, setLoading] = useState(!passedResults);
  const [questionsLoading, setQuestionsLoading] = useState(!passedResults?.questions?.length);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<ReviewFilter>("all");
  const [reloadKey, setReloadKey] = useState(0);

  // Resolve test ID from multiple possible sources (API may use `id` or `mockTestId`)
  const resolvedTestId = useMemo(() => {
    if (testId) return testId;
    if (!passedResults) return null;
    const r = passedResults as any;
    return r?.id ?? r?.mockTestId ?? r?.data?.id ?? r?.data?.mockTestId ?? null;
  }, [testId, passedResults]);

  // ── Always fetch full results from API (submit response may lack questions) ──
  useEffect(() => {
    if (!resolvedTestId) {
      if (!passedResults) {
        setError(t("mockTest.result.noResults"));
      }
      setLoading(false);
      setQuestionsLoading(false);
      return;
    }

    let cancelled = false;

    const load = async (attempt = 1): Promise<void> => {
      try {
        const data = await fetchMockTestResults(resolvedTestId);
        if (cancelled) return;

        if (data?.questions?.length) {
          setResults(data);
          setQuestionsLoading(false);
        } else if (attempt < 3) {
          // Results may not be ready immediately after submission — retry
          await new Promise((r) => setTimeout(r, 1500 * attempt));
          if (!cancelled) return load(attempt + 1);
        } else {
          // Give up retrying — use whatever we have
          setResults((prev) => data ?? prev);
          setQuestionsLoading(false);
        }
      } catch (err: any) {
        if (cancelled) return;
        if (attempt < 3) {
          await new Promise((r) => setTimeout(r, 1500 * attempt));
          if (!cancelled) return load(attempt + 1);
        }
        if (!passedResults) {
          setError(err?.message ?? t("mockTest.result.loadError"));
        }
        setQuestionsLoading(false);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolvedTestId, reloadKey]);

  const handleRetry = useCallback(() => {
    setError(null);
    setLoading(true);
    setQuestionsLoading(true);
    setReloadKey((k) => k + 1);
  }, []);

  const handleBack = useCallback(() => leaveToMockTabOrBack(navigation), [navigation]);

  // Android back: never return into the finished (cleared) test screen.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        handleBack();
        return true;
      });
      return () => sub.remove();
    }, [handleBack]),
  );

  const handleTakeAnother = useCallback(() => {
    goToTab(navigation, "Mock");
  }, [navigation]);

  const handleBackToHome = useCallback(() => {
    goToTab(navigation, "Home");
  }, [navigation]);

  const handleViewHistory = useCallback(() => {
    navigation.navigate("MockTestHistoryScreen");
  }, [navigation]);

  const filteredQuestions = useMemo(() => {
    if (!results) return [];
    if (filter === "incorrect") return (results.questions ?? []).filter((q) => !q.isCorrect);
    return results.questions ?? [];
  }, [results, filter]);

  const renderItem = useCallback(
    ({ item, index }: { item: MockTestQuestionResult; index: number }) => (
      <QuestionReviewItem
        item={item}
        index={index}
        total={filteredQuestions.length}
        languageCode={languageCode}
      />
    ),
    [filteredQuestions.length, languageCode],
  );

  const header = (
    <Header
      title={t("mockTest.result.title")}
      onBack={handleBack}
      right={
        <IconButton icon={History} accessibilityLabel={t("mockTest.result.backToHistory")} onPress={handleViewHistory} />
      }
    />
  );

  // ── Loading ──
  if (loading) {
    return (
      <Screen edges={["top", "bottom"]} header={header}>
        <View className="items-center gap-3 pt-4">
          <Skeleton width={148} height={148} radius={74} />
          <Skeleton width={120} height={24} radius={12} />
          <View className="mt-3 w-full">
            <SkeletonList rows={3} rowHeight={88} />
          </View>
        </View>
      </Screen>
    );
  }

  // ── Error ──
  if (error || !results) {
    return (
      <Screen edges={["top", "bottom"]} header={header}>
        <ErrorState message={error ?? t("mockTest.result.noResults")} onRetry={resolvedTestId ? handleRetry : undefined} />
        {!resolvedTestId ? (
          <Button title={t("mockTest.result.back")} variant="secondary" onPress={handleBack} className="mb-6" />
        ) : null}
      </Screen>
    );
  }

  const listHeader = (
    <View>
      <ResultHero
        passed={results.passed}
        correct={results.correctAnswers}
        total={results.totalQuestions}
        incorrect={results.incorrectAnswers}
        timeTakenSeconds={results.timeTakenSeconds ?? 0}
        passingScore={results.passingScore}
      />

      <CategoryBreakdown categories={results.categoryBreakdown ?? []} languageCode={languageCode} />

      <View className="mb-3 mt-6 flex-row items-center justify-between gap-3">
        <Text variant="h3" accessibilityRole="header" className="flex-1">
          {t("mockTest.result.questionReview")}
        </Text>
        <LanguageButton />
      </View>
      <SegmentedControl<ReviewFilter>
        className="mb-4"
        value={filter}
        onChange={setFilter}
        options={[
          { value: "all", label: t("mockTest.result.showAll") },
          { value: "incorrect", label: t("mockTest.result.incorrectOnly") },
        ]}
      />
      {questionsLoading ? <SkeletonList rows={2} rowHeight={180} /> : null}
    </View>
  );

  return (
    <Screen
      edges={["top", "bottom"]}
      padded={false}
      header={header}
      footer={
        <ScreenFooter>
          <View className="gap-2">
            <Button title={t("mockTest.result.takeAnotherTest")} icon={RotateCcw} onPress={handleTakeAnother} />
            <Button title={t("mockTest.result.backToDashboard")} icon={House} variant="secondary" onPress={handleBackToHome} />
          </View>
        </ScreenFooter>
      }
    >
      <ExplanationHtmlProvider>
        <FlatList
          data={questionsLoading ? [] : filteredQuestions}
          keyExtractor={(item, index) => String(item.itemId ?? item.question?.id ?? index)}
          renderItem={renderItem}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={
            !questionsLoading && filter === "incorrect" ? (
              <EmptyState fill={false} icon={CircleCheck} title={t("mockTest.result.allCorrect")} />
            ) : null
          }
          contentContainerClassName="px-screen pb-6 pt-2"
          showsVerticalScrollIndicator={false}
          initialNumToRender={3}
          maxToRenderPerBatch={4}
          windowSize={7}
          removeClippedSubviews
        />
      </ExplanationHtmlProvider>
    </Screen>
  );
}
