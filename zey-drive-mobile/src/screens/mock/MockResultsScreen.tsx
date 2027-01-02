import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import { BookOpen, CircleCheck, CircleX, Clock, House, ListChecks, RotateCcw, Target, Trophy } from "lucide-react-native";
import {
  Badge,
  Button,
  Card,
  ErrorState,
  Header,
  LoadingState,
  ProgressBar,
  ProgressRing,
  Screen,
  SectionHeader,
  StatTile,
  Text,
} from "@/components/ui";
import { formatDuration, ratio, resetToMockTab } from "@/components/mock/mockUtils";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { mockBreakdown, useLocalQuery, userRepo } from "@/offline";
import { resetToHome } from "@/navigation/helpers";
import type { AppNavigation, RootStackParamList } from "@/navigation/types";

type Route = RouteProp<RootStackParamList, "MockResults">;

/** Score, pass/fail, time used and per-topic breakdown with "read in book" links. */
export function MockResultsScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();
  const { sessionId } = useRoute<Route>().params;
  const { colors } = useResolvedTheme();

  const { data, loading, error, refetch } = useLocalQuery(
    async () => {
      const session = await userRepo.getMockSession(sessionId);
      if (!session) return null;
      const breakdown = session.questionIds.length > 0 ? await mockBreakdown(session) : null;
      return { session, breakdown };
    },
    [sessionId],
    ["mock"],
  );

  const header = <Header title={t("mockOffline.result.title")} onClose={() => navigation.dispatch(resetToMockTab())} />;

  if (error) {
    return (
      <Screen header={header}>
        <ErrorState onRetry={refetch} />
      </Screen>
    );
  }
  if (loading && !data) {
    return (
      <Screen header={header}>
        <LoadingState />
      </Screen>
    );
  }
  if (!data) {
    return (
      <Screen header={header}>
        <ErrorState title={t("mockOffline.result.notFoundTitle")} message={t("mockOffline.result.notFound")} />
      </Screen>
    );
  }

  const { session, breakdown } = data;
  // Stored grade wins (it is what was synced); the breakdown fills in when absent.
  const total = session.total ?? breakdown?.grade.total ?? session.questionIds.length;
  const score = session.score ?? breakdown?.grade.score ?? 0;
  const passed = session.passed ?? breakdown?.grade.passed ?? score >= session.passMark;
  const pct = Math.round(ratio(score, total) * 100);
  const wrong = Math.max(0, total - score);
  const usedSec =
    session.usedSec ?? (session.completedAt ? Math.round((session.completedAt - session.startedAt) / 1000) : null);
  const topics = [...(breakdown?.byTopic ?? [])].sort((a, b) => ratio(a.correct, a.total) - ratio(b.correct, b.total));
  const canReview = session.questionIds.length > 0;
  const tone = passed ? "success" : "danger";

  return (
    <Screen
      scroll
      header={header}
      contentClassName="gap-5"
      footer={
        <View className="gap-2 px-screen pb-2 pt-3">
          {canReview ? (
            <Button
              title={t("mockOffline.result.reviewAnswers")}
              icon={ListChecks}
              size="lg"
              fullWidth
              onPress={() => navigation.navigate("MockAnswers", { sessionId })}
            />
          ) : null}
          <View className="flex-row gap-2">
            <Button
              title={t("mockOffline.result.newTest")}
              icon={RotateCcw}
              variant="secondary"
              className="flex-[3] !px-2"
              onPress={() => navigation.dispatch(resetToMockTab())}
            />
            <Button title={t("mockOffline.result.home")} icon={House} variant="ghost" className="flex-[2] !px-2" onPress={() => resetToHome(navigation)} />
          </View>
        </View>
      }
    >
      <Card variant="elevated" padding="lg" className="items-center gap-4">
        <Badge
          label={passed ? t("mockOffline.result.passed") : t("mockOffline.result.failed")}
          tone={tone}
          solid
          icon={passed ? Trophy : CircleX}
        />
        <ProgressRing value={ratio(score, total)} size={168} strokeWidth={14} tone={tone}>
          <View className="items-center">
            <Text variant="display" tone={tone}>
              {score}
              <Text variant="h3" tone="muted">
                /{total}
              </Text>
            </Text>
            <Text variant="caption" tone="muted">
              {t("mockOffline.result.percent", { pct })}
            </Text>
          </View>
        </ProgressRing>
        <View className="items-center gap-1">
          <Text variant="h2" align="center" accessibilityRole="header">
            {passed ? t("mockOffline.result.passTitle") : t("mockOffline.result.failTitle")}
          </Text>
          <Text variant="callout" tone="muted" align="center">
            {passed
              ? t("mockOffline.result.passMessage", { passMark: session.passMark, total })
              : t("mockOffline.result.failMessage", { passMark: session.passMark, total, missing: Math.max(0, session.passMark - score) })}
          </Text>
        </View>
      </Card>

      <View className="flex-row gap-3">
        <StatTile className="flex-1" icon={CircleCheck} tone="success" label={t("mockOffline.result.correct")} value={String(score)} />
        <StatTile className="flex-1" icon={CircleX} tone="danger" label={t("mockOffline.result.wrong")} value={String(wrong)} />
        <StatTile className="flex-1" icon={Clock} tone="primary" label={t("mockOffline.result.timeUsed")} value={usedSec == null ? "–" : formatDuration(usedSec, t)} />
      </View>

      {topics.length > 0 ? (
        <View className="gap-3">
          <SectionHeader title={t("mockOffline.result.byTopic")} subtitle={t("mockOffline.result.byTopicHint")} />
          <Card variant="outlined" padding="none">
            {topics.map((topic, i) => {
              const r = ratio(topic.correct, topic.total);
              const barTone = r >= 0.8 ? "success" : r >= 0.5 ? "accent" : "danger";
              return (
                <View
                  key={topic.topicId}
                  className={i > 0 ? "gap-2 border-t border-line p-4 dark:border-line-dark" : "gap-2 p-4"}
                >
                  <View className="flex-row items-start gap-3">
                    <Text variant="bodyStrong" className="flex-1">
                      {topic.name || t("mockOffline.result.otherTopic")}
                    </Text>
                    <Text variant="label" tone="muted">
                      {topic.correct}/{topic.total}
                    </Text>
                  </View>
                  <ProgressBar value={r} tone={barTone} height={8} />
                  {topic.sectionId != null && r < 1 ? (
                    <Button
                      title={t("mockOffline.result.readInBook")}
                      icon={BookOpen}
                      variant="ghost"
                      size="sm"
                      className="self-start px-0"
                      onPress={() => navigation.navigate("SectionReader", { sectionId: topic.sectionId as number })}
                    />
                  ) : null}
                </View>
              );
            })}
          </Card>
        </View>
      ) : !canReview ? (
        <Card variant="tonal" className="flex-row items-center gap-3">
          <Target size={20} color={colors.textSecondary} />
          <Text variant="callout" tone="muted" className="flex-1">
            {t("mockOffline.history.otherDeviceHint")}
          </Text>
        </Card>
      ) : null}
    </Screen>
  );
}
