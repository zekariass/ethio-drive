import { useState, useEffect, useCallback } from "react";
import { BackHandler, FlatList, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { ChevronLeft, ChevronRight, ClipboardList, Plus } from "lucide-react-native";
import { Button, EmptyState, ErrorState, Header, IconButton, Screen, SkeletonList, Text } from "@/components/ui";
import { HistoryCard, leaveToMockTabOrBack } from "@/components/mock-test";
import { fetchMockTestHistory } from "@/api/mock-test";
import type { RootStackParamList } from "@/navigation/types";
import type { MockTestSummaryResponse } from "@/types/mock-test";

type NavProp = NativeStackNavigationProp<RootStackParamList, "MockTestHistoryScreen">;

export function MockTestHistoryScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NavProp>();

  const [tests, setTests] = useState<MockTestSummaryResponse[]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPage = useCallback(
    async (p: number, opts?: { refresh?: boolean }) => {
      try {
        if (opts?.refresh) setRefreshing(true);
        else setLoading(true);
        setError(null);
        const result = await fetchMockTestHistory(p);
        setTests(result.content);
        setTotalPages(result.page?.totalPages ?? 1);
        setPage(p);
      } catch (err: any) {
        setError(err?.message ?? t("mockTest.history.loadError"));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [t],
  );

  useEffect(() => {
    loadPage(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleNewTest = useCallback(() => {
    navigation.navigate("MockTestStartScreen");
  }, [navigation]);

  const handleDetails = useCallback(
    (testId: number) => {
      navigation.navigate("MockTestResultsScreen", { testId });
    },
    [navigation],
  );

  const handleBack = useCallback(() => leaveToMockTabOrBack(navigation), [navigation]);

  // Android back: after an auto-submitted test, don't return into the cleared test screen.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        handleBack();
        return true;
      });
      return () => sub.remove();
    }, [handleBack]),
  );

  const header = (
    <Header
      title={t("mockTest.history.title")}
      onBack={handleBack}
      right={<IconButton icon={Plus} accessibilityLabel={t("mockTest.history.newTest")} onPress={handleNewTest} />}
    />
  );

  // ── Loading (first load or page change) ──
  if (loading) {
    return (
      <Screen edges={["top", "bottom"]} header={header}>
        <View className="pt-2">
          <SkeletonList rows={4} rowHeight={156} />
        </View>
      </Screen>
    );
  }

  // ── Error ──
  if (error && tests.length === 0) {
    return (
      <Screen edges={["top", "bottom"]} header={header}>
        <ErrorState message={error} onRetry={() => loadPage(page)} />
      </Screen>
    );
  }

  // ── Empty ──
  if (tests.length === 0) {
    return (
      <Screen edges={["top", "bottom"]} header={header}>
        <EmptyState
          icon={ClipboardList}
          title={t("mockTest.history.noHistory")}
          message={t("mockTest.history.noHistoryMessage")}
          actionLabel={t("mockTest.history.takeFirstTest")}
          onAction={handleNewTest}
        />
      </Screen>
    );
  }

  const pagination =
    totalPages > 1 ? (
      <View className="mt-3 flex-row items-center gap-3">
        <View className="flex-1">
          <Button
            title={t("mockTest.history.prev")}
            variant="secondary"
            size="sm"
            icon={ChevronLeft}
            onPress={() => loadPage(page - 1)}
            disabled={page === 0}
          />
        </View>
        <Text variant="label" tone="muted" style={{ fontVariant: ["tabular-nums"] }}>
          {page + 1} / {totalPages}
        </Text>
        <View className="flex-1">
          <Button
            title={t("mockTest.history.next")}
            variant="secondary"
            size="sm"
            iconRight={ChevronRight}
            onPress={() => loadPage(page + 1)}
            disabled={page >= totalPages - 1}
          />
        </View>
      </View>
    ) : null;

  return (
    <Screen edges={["top", "bottom"]} padded={false} header={header}>
      <FlatList
        data={tests}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => <HistoryCard test={item} onPress={handleDetails} />}
        ListHeaderComponent={
          <Text variant="callout" tone="muted" className="mb-3">
            {t("mockTest.history.subtitle")}
          </Text>
        }
        ListFooterComponent={pagination}
        contentContainerClassName="px-screen pb-8 pt-2"
        showsVerticalScrollIndicator={false}
        refreshing={refreshing}
        onRefresh={() => loadPage(page, { refresh: true })}
        initialNumToRender={6}
        windowSize={7}
      />
    </Screen>
  );
}
