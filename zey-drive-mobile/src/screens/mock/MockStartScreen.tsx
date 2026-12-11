import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation } from "@react-navigation/native";
import {
  CircleCheck,
  ClipboardCheck,
  Clock,
  Flag,
  History,
  ListChecks,
  Play,
  RotateCcw,
  Sparkles,
  Target,
  Timer,
  WifiOff,
} from "lucide-react-native";
import {
  Badge,
  Button,
  Card,
  Dialog,
  ErrorState,
  Header,
  IconTile,
  LockOverlay,
  Screen,
  SectionHeader,
  Skeleton,
  Text,
} from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import {
  MockUnavailableError,
  canStartMock,
  contentRepo,
  startMock,
  submitMock,
  useActiveLicenceCategory,
  useEntitlement,
  useLocalQuery,
  userRepo,
} from "@/offline";
import type { AppNavigation } from "@/navigation/types";
import { MockHistoryCard } from "@/components/mock/MockHistoryCard";
import { formatClock, secondsLeft } from "@/components/mock/mockUtils";
import { haptics } from "@/utils/haptics";

/** Mock tab: exam setup, free-test allowance, resume card, rules and recent results. */
export function MockStartScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();
  const { colors } = useResolvedTheme();
  const { lcId, categoryId, category } = useActiveLicenceCategory();
  const ent = useEntitlement();
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmNew, setConfirmNew] = useState(false);

  const config = useLocalQuery(() => contentRepo.getMockConfig(lcId), [lcId], ["content"], {
    enabled: categoryId != null,
  });
  const active = useLocalQuery(() => userRepo.getActiveMockSession(), [], ["mock"]);
  const recent = useLocalQuery(() => userRepo.listMockSessions(3), [], ["mock"]);

  // A test whose time ran out while the app was closed is submitted as it stands.
  const autoSubmitted = useRef(new Set<string>());
  useEffect(() => {
    const s = active.data;
    if (!s || s.deadlineAt > Date.now() || autoSubmitted.current.has(s.id)) return;
    autoSubmitted.current.add(s.id);
    submitMock(s.id).catch(() => {});
  }, [active.data]);

  const activeSession = active.data && active.data.deadlineAt > Date.now() ? active.data : null;
  const cfg = config.data;
  const allowed = canStartMock(ent);

  const doStart = async () => {
    setConfirmNew(false);
    setError(null);
    setStarting(true);
    try {
      const s = await startMock({ lcId, categoryId, premium: ent.premium, freeMockTestsLeft: ent.freeMockTestsLeft });
      haptics.light();
      navigation.navigate("MockTest", { sessionId: s.id });
    } catch (e) {
      const code = e instanceof MockUnavailableError ? e.code : "generic";
      setError(code);
    } finally {
      setStarting(false);
    }
  };

  const onStart = () => {
    if (activeSession) setConfirmNew(true);
    else doStart();
  };

  const openPaywall = () => navigation.navigate("PaywallScreen");

  const header = (
    <Header
      size="large"
      title={t("mockOffline.start.title")}
      subtitle={category ? category.name : undefined}
    />
  );

  if (config.loading || ent.loading) {
    return (
      <Screen scroll header={header} contentClassName="gap-4 pb-8">
        <Skeleton height={200} radius={16} />
        <Skeleton height={56} radius={12} />
        <Skeleton height={160} radius={16} />
      </Screen>
    );
  }

  if (!cfg) {
    return (
      <Screen header={header}>
        <ErrorState
          icon={ClipboardCheck}
          title={t("mockOffline.start.noConfigTitle")}
          message={t("mockOffline.start.noConfig")}
          onRetry={config.refetch}
        />
      </Screen>
    );
  }

  const passPct = Math.round((cfg.passMark / Math.max(1, cfg.totalQuestions)) * 100);
  const answeredActive = activeSession ? Object.keys(activeSession.answers).length : 0;

  return (
    <Screen scroll header={header} contentClassName="gap-5 pb-10">
      {/* Hero */}
      <Card variant="primary" padding="lg">
        <View className="flex-row items-center gap-3">
          <View className="h-12 w-12 items-center justify-center rounded-control bg-white/15">
            <ClipboardCheck size={26} color="#FFFFFF" strokeWidth={2.2} />
          </View>
          <View className="flex-1">
            <Text variant="h3" className="text-white">
              {t("mockOffline.start.heroTitle")}
            </Text>
            <Text variant="callout" className="text-white/80">
              {t("mockOffline.start.heroSubtitle")}
            </Text>
          </View>
        </View>
        <View className="mt-5 flex-row gap-2">
          {[
            { icon: ListChecks, value: String(cfg.totalQuestions), label: t("mockOffline.start.questions") },
            { icon: Timer, value: String(cfg.durationMinutes), label: t("mockOffline.start.minutes") },
            { icon: Target, value: `${cfg.passMark}/${cfg.totalQuestions}`, label: t("mockOffline.start.toPass") },
          ].map((s) => (
            <View key={s.label} className="flex-1 rounded-control bg-white/10 px-3 py-3">
              <s.icon size={18} color="#FFFFFF" strokeWidth={2.2} />
              <Text variant="h2" className="mt-1 text-white" style={{ fontVariant: ["tabular-nums"] }}>
                {s.value}
              </Text>
              <Text variant="caption" className="text-white/80" numberOfLines={2}>
                {s.label}
              </Text>
            </View>
          ))}
        </View>
        <View className="mt-4 flex-row items-center gap-1.5">
          <WifiOff size={14} color="rgba(255,255,255,0.8)" />
          <Text variant="caption" className="text-white/80">
            {t("mockOffline.start.worksOffline")}
          </Text>
        </View>
      </Card>

      {cfg.isFallback ? (
        <Text variant="caption" tone="muted">
          {t("mockOffline.start.fallbackNote")}
        </Text>
      ) : null}

      {/* Resume */}
      {activeSession ? (
        <Card variant="outlined" className="border-accent dark:border-accent-dark">
          <View className="flex-row items-center gap-3">
            <IconTile icon={RotateCcw} tone="accent" />
            <View className="flex-1">
              <Text variant="bodyStrong">{t("mockOffline.start.resumeTitle")}</Text>
              <Text variant="caption" tone="muted">
                {t("mockOffline.start.resumeMessage", {
                  answered: answeredActive,
                  total: activeSession.total,
                  time: formatClock(secondsLeft(activeSession.deadlineAt)),
                })}
              </Text>
            </View>
          </View>
          <Button
            className="mt-4"
            title={t("mockOffline.start.resume")}
            icon={Play}
            variant="accent"
            fullWidth
            onPress={() => navigation.navigate("MockTest", { sessionId: activeSession.id })}
          />
        </Card>
      ) : null}

      {/* Allowance + start */}
      <View className="gap-3">
        <View className="flex-row flex-wrap items-center gap-2">
          {ent.premium ? (
            <Badge label={t("mockOffline.start.unlimited")} tone="primary" icon={Sparkles} />
          ) : (
            <Badge
              label={t("mockOffline.start.freeLeft", { left: ent.freeMockTestsLeft, total: ent.freeMockTests })}
              tone={ent.freeMockTestsLeft > 0 ? "accent" : "danger"}
            />
          )}
        </View>

        {allowed ? (
          <Button
            title={activeSession ? t("mockOffline.start.startNew") : t("mockOffline.start.start")}
            icon={Play}
            size="lg"
            fullWidth
            loading={starting}
            onPress={onStart}
            variant={activeSession ? "secondary" : "primary"}
          />
        ) : (
          <LockOverlay
            title={t("mockOffline.start.lockedTitle")}
            message={t("mockOffline.start.lockedMessage")}
            onUnlock={openPaywall}
          />
        )}

        {error ? (
          <Card variant="tonal">
            <Text variant="callout" tone="danger">
              {t(`mockOffline.errors.${error}`)}
            </Text>
            {error === "noFreeTests" ? (
              <Button className="mt-3" title={t("mockOffline.start.unlock")} icon={Sparkles} onPress={openPaywall} />
            ) : null}
          </Card>
        ) : null}
      </View>

      {/* Rules */}
      <Card variant="outlined">
        <Text variant="h3" className="mb-3">
          {t("mockOffline.start.rulesTitle")}
        </Text>
        {[
          { icon: Clock, text: t("mockOffline.start.rule1", { minutes: cfg.durationMinutes }) },
          { icon: CircleCheck, text: t("mockOffline.start.rule2", { passMark: cfg.passMark, total: cfg.totalQuestions, pct: passPct }) },
          { icon: Flag, text: t("mockOffline.start.rule3") },
          { icon: ListChecks, text: t("mockOffline.start.rule4") },
          { icon: RotateCcw, text: t("mockOffline.start.rule5") },
        ].map((r, i) => (
          <View key={i} className="flex-row gap-3 py-1.5">
            <r.icon size={18} color={colors.primary} strokeWidth={2.2} style={{ marginTop: 3 }} />
            <Text variant="callout" className="flex-1">
              {r.text}
            </Text>
          </View>
        ))}
      </Card>

      {/* Recent */}
      {recent.data && recent.data.length > 0 ? (
        <View className="gap-3">
          <SectionHeader
            title={t("mockOffline.start.recentTitle")}
            actionLabel={t("mockOffline.start.seeAll")}
            onAction={() => navigation.navigate("MockHistory")}
          />
          {recent.data.map((s) => (
            <MockHistoryCard key={s.id} session={s} onPress={() => navigation.navigate("MockResults", { sessionId: s.id })} />
          ))}
        </View>
      ) : (
        <Button
          title={t("mockOffline.start.history")}
          icon={History}
          variant="ghost"
          onPress={() => navigation.navigate("MockHistory")}
        />
      )}

      <Dialog
        visible={confirmNew}
        onClose={() => setConfirmNew(false)}
        title={t("mockOffline.start.discardTitle")}
        message={t("mockOffline.start.discardMessage")}
        actions={
          <>
            <Button title={t("mockOffline.start.discardConfirm")} variant="danger" onPress={doStart} fullWidth />
            <Button title={t("common.cancel")} variant="ghost" onPress={() => setConfirmNew(false)} fullWidth />
          </>
        }
      />
    </Screen>
  );
}
