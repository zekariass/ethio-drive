import { memo } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { CalendarDays, ChevronRight, CircleCheck, CircleX, Clock } from "lucide-react-native";
import { Badge, Card, ProgressBar, Text } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import type { MockTestSummaryResponse } from "@/types/mock-test";
import { formatClock, formatDate, formatTimeOfDay, safeRatio } from "./mockTestUtils";

export interface HistoryCardProps {
  test: MockTestSummaryResponse;
  onPress: (testId: number) => void;
}

/** One past attempt: date, score %, pass/fail badge, bar, duration. */
export const HistoryCard = memo(function HistoryCard({ test, onPress }: HistoryCardProps) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  const ratio = safeRatio(test.score, Math.max(test.totalQuestions, 1));
  const when = test.finishedAt ?? test.startedAt;
  const durationSeconds =
    test.startedAt && test.finishedAt
      ? Math.floor((new Date(test.finishedAt).getTime() - new Date(test.startedAt).getTime()) / 1000)
      : null;

  return (
    <Card onPress={() => onPress(test.id)} className="mb-3" accessibilityLabel={`${formatDate(when)} ${Math.round(ratio * 100)}%`}>
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1">
          <View className="flex-row items-center gap-1.5">
            <CalendarDays size={14} color={colors.textSecondary} strokeWidth={2.2} />
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {formatDate(when)} · {formatTimeOfDay(when)}
            </Text>
          </View>
          {test.licenceCategory?.name ? (
            <Text variant="caption" tone="subtle" numberOfLines={1} className="mt-0.5">
              {test.licenceCategory.name}
            </Text>
          ) : null}
        </View>
        <Badge
          label={test.passed ? t("mockTest.history.passed") : t("mockTest.history.failed")}
          tone={test.passed ? "success" : "danger"}
          icon={test.passed ? CircleCheck : CircleX}
        />
      </View>

      <View className="mt-3 flex-row items-end justify-between">
        <Text variant="h1">{Math.round(ratio * 100)}%</Text>
        <Text variant="callout" tone="muted" className="mb-1">
          {t("mockTest.history.correctCount", { score: test.score, total: test.totalQuestions })}
        </Text>
      </View>
      <ProgressBar value={ratio} tone={test.passed ? "success" : "danger"} height={6} className="mt-2" />

      <View className="mt-3 flex-row items-center justify-between">
        <View className="flex-row items-center gap-1.5">
          <Clock size={14} color={colors.textSecondary} strokeWidth={2.2} />
          <Text variant="caption" tone="muted">
            {durationSeconds != null && durationSeconds > 0 ? formatClock(durationSeconds) : "–"}
          </Text>
        </View>
        <View className="flex-row items-center gap-0.5">
          <Text variant="label" tone="primary">
            {t("mockTest.history.details")}
          </Text>
          <ChevronRight size={16} color={colors.primary} strokeWidth={2.2} />
        </View>
      </View>
    </Card>
  );
});
