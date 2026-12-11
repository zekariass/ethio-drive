import { useState, useCallback, useRef } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { useFocusEffect, useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { ClipboardX, History, Play, TriangleAlert } from "lucide-react-native";
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Header,
  LockOverlay,
  Screen,
  ScreenFooter,
  Text,
} from "@/components/ui";
import { BeforeYouBegin, ResumeCard, StartSkeleton, TestFactsCard } from "@/components/mock-test";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { useMobileSubscriptionStatus } from "@/hooks/useMobileSubscriptionStatus";
import { useJurisdictionStore } from "@/store/jurisdiction";
import { useLicenceCategoryStore } from "@/store/licenceCategory/licenceCategoryStore";
import { useMockTestStore } from "@/store/mock-test";
import { fetchCurrentUser, fetchMockTestConfig } from "@/api/mock-test";
import { goToTab } from "@/navigation/helpers";
import type { RootStackParamList } from "@/navigation/types";
import type { MockTestConfigResponse } from "@/types/mock-test";

type NavProp = NativeStackNavigationProp<RootStackParamList>;

/**
 * Mock test landing. Root of the "Mock" tab (large header, no back) and also
 * pushed as "MockTestStartScreen" (compact header with back).
 */
export function MockTestStartScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NavProp>();
  const route = useRoute();
  const isTabRoot = route.name === "Mock";
  const { colors } = useResolvedTheme();
  const { hasActiveMobileSubscription } = useMobileSubscriptionStatus();

  const jurisdictionId = useJurisdictionStore((s) => s.jurisdiction?.id ?? 0);
  const selectedLicenceCategoryId = useLicenceCategoryStore((s) => s.selectedLicenceCategoryId);
  const testState = useMockTestStore((s) => s.testState);

  const [config, setConfig] = useState<MockTestConfigResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [userJurisdictionId, setUserJurisdictionId] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const hasLoadedRef = useRef(false);

  const loadData = useCallback(
    async (mode: "initial" | "silent" | "refresh" = "initial") => {
      try {
        if (mode === "initial") setIsLoading(true);
        if (mode === "refresh") setRefreshing(true);
        setError(null);

        let jId = jurisdictionId;
        try {
          const user = await fetchCurrentUser();
          const fetchedJId = user.activeJurisdictionId ?? user.activeJurisdiction?.id ?? 0;
          if (fetchedJId) jId = fetchedJId;
        } catch {
          // fallback to store jurisdiction
        }
        setUserJurisdictionId(jId);

        if (selectedLicenceCategoryId && jId) {
          const cfg = await fetchMockTestConfig(jId, selectedLicenceCategoryId);
          setConfig(cfg);
        } else {
          setConfig(null);
        }
      } catch (err: any) {
        setError(err?.message ?? t("mockTest.common.error"));
      } finally {
        hasLoadedRef.current = true;
        setIsLoading(false);
        setRefreshing(false);
      }
    },
    [jurisdictionId, selectedLicenceCategoryId, t],
  );

  // As a tab root this screen stays mounted, so refresh quietly on every focus
  // (free-test count changes after each attempt).
  useFocusEffect(
    useCallback(() => {
      loadData(hasLoadedRef.current ? "silent" : "initial");
    }, [loadData]),
  );

  const hasFreeMockTests = config ? config.freeMockTests > config.mockTestsTaken : false;
  const isLocked = !!config && !hasActiveMobileSubscription && !hasFreeMockTests;
  const freeTestsLeft =
    config && !hasActiveMobileSubscription ? Math.max(0, config.freeMockTests - config.mockTestsTaken) : null;

  // A persisted, unexpired test can be resumed (MockTestScreen picks it up on mount).
  const inProgress = testState && testState.endTime > Date.now() ? testState : null;

  const handleStartTest = useCallback(() => {
    if (!selectedLicenceCategoryId) return;
    if (!hasActiveMobileSubscription && !hasFreeMockTests) {
      navigation.navigate("PaywallScreen");
      return;
    }
    navigation.navigate("MockTestScreen", {
      jurisdictionId: userJurisdictionId,
      licenceCategoryId: selectedLicenceCategoryId,
    });
  }, [selectedLicenceCategoryId, userJurisdictionId, navigation, hasActiveMobileSubscription, hasFreeMockTests]);

  const handleResume = useCallback(() => {
    if (!inProgress) return;
    navigation.navigate("MockTestScreen", {
      jurisdictionId: inProgress.jurisdictionId,
      licenceCategoryId: inProgress.licenceCategoryId,
    });
  }, [inProgress, navigation]);

  const handleViewHistory = useCallback(() => {
    navigation.navigate("MockTestHistoryScreen");
  }, [navigation]);

  const header = isTabRoot ? (
    <Header size="large" title={t("mockTest.start.title")} />
  ) : (
    <Header title={t("mockTest.start.title")} onBack={() => navigation.goBack()} />
  );
  const edges: ("top" | "bottom")[] = isTabRoot ? ["top"] : ["top", "bottom"];

  // ── Loading ──
  if (isLoading) {
    return (
      <Screen edges={edges} header={header}>
        <StartSkeleton />
      </Screen>
    );
  }

  // ── Error ──
  if (error && !config) {
    return (
      <Screen edges={edges} header={header}>
        <ErrorState message={error} onRetry={() => loadData("initial")} />
      </Screen>
    );
  }

  const answeredInProgress = inProgress ? Object.keys(inProgress.answers ?? {}).length : 0;

  const footer = (
    <ScreenFooter>
      <View className="gap-1">
        {inProgress ? (
          <Button title={t("mockTest.start.resumeButton")} icon={Play} onPress={handleResume} />
        ) : !isLocked ? (
          <Button
            title={t("mockTest.start.startButton")}
            icon={Play}
            onPress={handleStartTest}
            disabled={!selectedLicenceCategoryId || !config}
          />
        ) : null}
        <Button title={t("mockTest.start.historyButton")} icon={History} variant="ghost" onPress={handleViewHistory} />
      </View>
    </ScreenFooter>
  );

  return (
    <Screen
      scroll
      edges={edges}
      header={header}
      footer={footer}
      refreshing={refreshing}
      onRefresh={() => loadData("refresh")}
      contentClassName="pt-2"
    >
      {inProgress ? (
        <View className="mb-4">
          <ResumeCard
            answered={answeredInProgress}
            total={inProgress.questions?.length ?? 0}
            secondsLeft={Math.max(0, Math.floor((inProgress.endTime - Date.now()) / 1000))}
          />
        </View>
      ) : null}

      {!selectedLicenceCategoryId ? (
        <Card variant="tonal" padding="lg" className="mb-4">
          <View className="flex-row items-start gap-3">
            <TriangleAlert size={22} color={colors.accentText} strokeWidth={2.2} />
            <Text variant="callout" className="flex-1">
              {t("mockTest.start.categoryWarning")}
            </Text>
          </View>
          <Button
            title={t("mockTest.start.chooseCategory")}
            variant="secondary"
            className="mt-4"
            onPress={() => goToTab(navigation, "Home")}
          />
        </Card>
      ) : null}

      {config ? (
        <>
          <TestFactsCard config={config} freeTestsLeft={freeTestsLeft} />
          {isLocked && !inProgress ? (
            <LockOverlay
              className="mt-4"
              message={t("mockTest.start.freeTestsExhausted")}
              onUnlock={() => navigation.navigate("PaywallScreen")}
            />
          ) : null}
          <BeforeYouBegin config={config} />
        </>
      ) : selectedLicenceCategoryId ? (
        <EmptyState fill={false} icon={ClipboardX} title={t("mockTest.start.unavailable")} />
      ) : null}
    </Screen>
  );
}
