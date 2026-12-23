import { useCallback, useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation } from "@react-navigation/native";
import { BadgeCheck, ChevronRight, Crown, Download, Flag, Sparkles } from "lucide-react-native";
import { Badge, Card, IconTile, ListItem, OfflineChip, Screen, SectionHeader, Text } from "@/components/ui";
import { DeviceRevokedBanner, LeaseCountdownBanner } from "@/components/home/OfflineBanners";
import { LanguageButton } from "@/components/language";
import { ContinueCard, DailyStats, LicenceCategorySwitcher, QuickActions, ReadinessCard, type QuickActionKey } from "@/components/home";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";
import { useLearningStats } from "@/hooks/useLearningStats";
import { useHomeLanguages } from "@/hooks/useHomeLanguages";
import { useAuthStore } from "@/store/auth";
import { runSync, startPractice, useActiveLicenceCategory, useEntitlement } from "@/offline";
import { useLanguageStore } from "@/store/language";
import { goToTab } from "@/navigation/helpers";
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
          goToTab(navigation, "Learn");
          return;
        case "practice":
          if (requireAuth()) goToTab(navigation, "Practice");
          return;
        case "mock":
          if (requireAuth()) goToTab(navigation, "Mock");
          return;
        case "signs":
          navigation.navigate("SignCategories");
          return;
      }
    },
    [navigation, requireAuth],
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

      {/* Context row: licence category + connection */}
      <View className="mt-3 flex-row flex-wrap items-center gap-2">
        <LicenceCategorySwitcher />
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
        <ReadinessCard readiness={stats.readiness} />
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
    </Screen>
  );
}
