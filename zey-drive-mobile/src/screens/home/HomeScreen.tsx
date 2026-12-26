import { useCallback, useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation } from "@react-navigation/native";
import { BadgeCheck, ChevronRight, Crown, Download, Flag, Sparkles } from "lucide-react-native";
import { Badge, Card, IconTile, ListItem, OfflineChip, Screen, SectionHeader, Text } from "@/components/ui";
import { DeviceRevokedBanner, LeaseCountdownBanner } from "@/components/home/OfflineBanners";
import { LanguageButton } from "@/components/language";
import {
  ContinueCard,
  DailyStats,
  LicenceCategorySwitcher,
  PaymentBannerCard,
  QuickActions,
  ReadinessCard,
  pickWeakTopics,
  usePaymentBanner,
  type QuickActionKey,
  type WeakTopic,
} from "@/components/home";
import { loadPracticeOverview, usePracticeStarter } from "@/components/practice";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";
import { useLearningStats } from "@/hooks/useLearningStats";
import { useHomeLanguages } from "@/hooks/useHomeLanguages";
import { useAuthStore } from "@/store/auth";
import { isTopicLocked, runSync, startPractice, useActiveLicenceCategory, useEntitlement, useLocalQuery } from "@/offline";
import { useLanguageStore } from "@/store/language";
import { chooseLicenceThen, goToTab } from "@/navigation/helpers";
import type { AppNavigation } from "@/navigation/types";

function greetingKey(hour: number): string {
  if (hour < 12) return "home.greetingMorning";
  if (hour < 18) return "home.greetingAfternoon";
  return "home.greetingEvening";
}

/**
 * Home dashboard (CONTRACT §9): greeting, licence-category switcher, offline chip, continue card,
 * quick actions, exam-readiness ring, daily goal + streak, upgrade. What the learner does most
 * (continue, the four entry points) comes first so it is visible without scrolling.
 */
export function HomeScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();
  const { colors } = useResolvedTheme();
  const { isOnline } = useNetworkStatus();
  const stats = useLearningStats();

  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isGuest = useAuthStore((s) => s.isGuest);
  const userType = useAuthStore((s) => s.userType);
  const fullName = useAuthStore((s) => s.fullName);
  const entitlement = useEntitlement();
  // Premium comes only from the signed offline lease (CONTRACT §6).
  const isPremium = entitlement.premium;
  const { lcId } = useActiveLicenceCategory();
  const { banner: paymentBanner, dismiss: dismissPaymentBanner } = usePaymentBanner({
    enabled: isAuthenticated && isOnline !== false,
    premium: isPremium,
  });

  // Readiness card: the main topics that need practice most (same measure as the ring).
  const overview = useLocalQuery(() => loadPracticeOverview(lcId), [lcId], ["content", "attempts"]);
  const weakTopics = useMemo(() => {
    const data = overview.data;
    if (!data) return [];
    return pickWeakTopics(
      data.topics.map((tp) => ({
        id: tp.id,
        name: tp.name,
        sort: tp.sort,
        parentId: tp.parentId,
        questionCount: tp.questionCount,
        correct: data.byTopic.get(tp.id)?.correct ?? 0,
      })),
    );
  }, [overview.data]);
  /** Locked, and no free sub-topic to practise (a partly free topic practises its free questions). */
  const lockedWeakIds = useMemo(() => {
    const topics = overview.data?.topics ?? [];
    return weakTopics
      .filter(
        (w) =>
          isTopicLocked(entitlement, w.id) &&
          !topics.some((c) => c.parentId === w.id && !isTopicLocked(entitlement, c.id)),
      )
      .map((w) => w.id);
  }, [weakTopics, overview.data, entitlement]);
  const { start: startTopicPractice, busyKey, dialog: practiceDialog } = usePracticeStarter();
  const busyTopicId = busyKey?.startsWith("topic:") ? Number(busyKey.slice("topic:".length)) : null;

  // Pull down to sync now.
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    Promise.resolve(runSync("manual"))
      .catch(() => {})
      .finally(() => setRefreshing(false));
  }, []);

  // Keep the legacy backend language id in step with the chosen UI language.
  const loadSelectedLanguage = useLanguageStore((s) => s.loadSelectedLanguage);
  const syncLanguageId = useLanguageStore((s) => s.syncLanguageId);
  const language = useLanguageStore((s) => s.language);
  const { languages } = useHomeLanguages();
  useEffect(() => {
    loadSelectedLanguage();
  }, [loadSelectedLanguage]);
  useEffect(() => {
    if (languages.length) syncLanguageId(languages);
  }, [languages, language, syncLanguageId]);

  const firstName = useMemo(() => {
    const first = !isGuest ? fullName?.trim().split(/\s+/)[0] : undefined;
    return first || t("home.guestGreeting");
  }, [fullName, isGuest, t]);

  const requireAuth = useCallback((): boolean => {
    if (isAuthenticated) return true;
    navigation.navigate(userType === "guest" ? "SignUpScreen" : "SignInScreen");
    return false;
  }, [isAuthenticated, navigation, userType]);

  const onQuickAction = useCallback(
    (key: QuickActionKey) => {
      switch (key) {
        case "read":
          chooseLicenceThen(navigation, "Learn");
          return;
        case "practice":
          if (requireAuth()) chooseLicenceThen(navigation, "Practice");
          return;
        case "mock":
          if (requireAuth()) chooseLicenceThen(navigation, "Mock");
          return;
        case "signs":
          navigation.navigate("SignCategories");
          return;
      }
    },
    [navigation, requireAuth],
  );

  const practiseWeakTopic = useCallback(
    (topic: WeakTopic) => {
      if (!requireAuth()) return;
      if (lockedWeakIds.includes(topic.id)) {
        navigation.navigate("PaywallScreen");
        return;
      }
      startTopicPractice({ mode: "topic", topicId: topic.id, title: topic.name });
    },
    [lockedWeakIds, navigation, requireAuth, startTopicPractice],
  );

  const openFlagged = useCallback(async () => {
    if (!requireAuth()) return;
    // Flags can point at premium questions (flagged on the web or while premium): free users only get free ones.
    const session = await startPractice({
      mode: "flagged",
      lcId,
      title: t("home.flaggedQuestions"),
      limit: 0,
      allowedTopicIds: entitlement.premium ? undefined : entitlement.freeTopicIds,
    }).catch(() => null);
    if (session) navigation.navigate("PracticeSession", { sessionId: session.id });
    else goToTab(navigation, "Practice");
  }, [lcId, navigation, requireAuth, t, entitlement.premium, entitlement.freeTopicIds]);

  return (
    <Screen scroll refreshing={refreshing} onRefresh={onRefresh} contentClassName="pt-2">
      {/* Greeting */}
      <View className="flex-row items-start justify-between gap-3 pt-2">
        <View className="flex-1">
          <Text variant="callout" tone="muted">
            {t(greetingKey(new Date().getHours()))}
          </Text>
          <Text variant="h1" numberOfLines={1} accessibilityRole="header">
            {firstName}
          </Text>
        </View>
        <LanguageButton />
      </View>
      {/* The tagline only helps a learner who has not started yet. */}
      {stats.readiness == null ? (
        <Text variant="callout" tone="muted" className="mt-1">
          {t("home.subtitle")}
        </Text>
      ) : null}

      <View className="mt-3">
        <LicenceCategorySwitcher />
      </View>

      {/* Context row: connection + premium */}
      <View className="mt-3 flex-row flex-wrap items-center gap-2">
        <OfflineChip
          compact
          isOnline={isOnline}
          lastSyncedAt={stats.lastSyncedAt}
          syncing={stats.syncing}
          onPress={() => runSync("manual").catch(() => {})}
        />
        {isPremium ? <Badge label={t("home.premiumActive")} tone="accent" icon={Crown} /> : null}
      </View>

      <View className="mt-4 gap-3">
        {paymentBanner ? (
          <PaymentBannerCard
            banner={paymentBanner}
            onOpen={() =>
              navigation.navigate("PaywallScreen", { ref: paymentBanner.payment.paymentReference, manual: true })
            }
            onDismiss={() => dismissPaymentBanner(paymentBanner.payment.paymentReference)}
          />
        ) : null}
        {entitlement.deviceRevoked ? (
          <DeviceRevokedBanner onSignIn={() => navigation.navigate(isGuest ? "SignUpScreen" : "SignInScreen")} />
        ) : null}
        {entitlement.leaseEndingSoon && entitlement.daysLeft != null ? (
          <LeaseCountdownBanner daysLeft={entitlement.daysLeft} onRenew={() => runSync("manual").catch(() => {})} />
        ) : null}
        <ContinueCard readingResume={stats.readingResume} />
      </View>

      <SectionHeader title={t("home.quickActions")} />
      <QuickActions onPress={onQuickAction} />

      <View className="mt-6">
        <ReadinessCard
          readiness={stats.readiness}
          weakTopics={weakTopics}
          lockedTopicIds={lockedWeakIds}
          onPractice={practiseWeakTopic}
          busyTopicId={busyTopicId}
          onSeeAll={() => (requireAuth() ? goToTab(navigation, "Practice") : undefined)}
        />
      </View>

      <SectionHeader title={t("home.dailyGoal")} />
      <DailyStats stats={stats} />

      {!isPremium ? (
        <Card variant="tonal" className="mt-6" onPress={() => navigation.navigate("PaywallScreen")} accessibilityLabel={t("home.upgradeTitle")}>
          <View className="flex-row items-center gap-3">
            <IconTile icon={Sparkles} tone="accent" size={48} />
            <View className="flex-1">
              <Text variant="bodyStrong">{t("home.upgradeTitle")}</Text>
              <Text variant="caption" tone="muted">
                {t("home.upgradeMessage")}
              </Text>
            </View>
            <ChevronRight size={20} color={colors.textTertiary} />
          </View>
        </Card>
      ) : null}

      <SectionHeader title={t("home.more")} />
      <Card padding="none">
        <ListItem
          icon={Flag}
          title={t("home.flaggedQuestions")}
          subtitle={t("home.flaggedDesc")}
          onPress={openFlagged}
          divider
        />
        <ListItem
          icon={Download}
          title={t("downloads.title")}
          subtitle={t("downloads.homeDesc")}
          onPress={() => navigation.navigate("Downloads")}
          divider
        />
        <ListItem
          icon={BadgeCheck}
          title={t("home.verifyPayment")}
          subtitle={t("home.verifyPaymentDesc")}
          onPress={() => navigation.navigate("PaywallScreen", { verifyOnly: true })}
        />
      </Card>
      {practiceDialog}
    </Screen>
  );
}
