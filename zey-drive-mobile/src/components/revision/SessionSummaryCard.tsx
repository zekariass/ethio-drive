import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { Badge, Card, ProgressBar, Skeleton, Text } from "@/components/ui";
import type { RevisionSessionSummary } from "@/types/revision";
import { SessionSummaryChart, getSessionRating } from "./SessionSummaryChart";

interface SessionSummaryCardProps {
  /** e.g. "Latest" or "Attempt 2". */
  title: string;
  summary: RevisionSessionSummary | null;
  loading?: boolean;
}

function LegendRow({ label, value, share, tone }: { label: string; value: number; share: number; tone: "success" | "danger" }) {
  return (
    <View>
      <View className="mb-1 flex-row items-center justify-between">
        <Text variant="caption" tone="muted">
          {label}
        </Text>
        <Text variant="captionStrong" tone={tone}>
          {value}
        </Text>
      </View>
      <ProgressBar value={share} tone={tone} height={6} accessibilityLabel={label} />
    </View>
  );
}

/** Result card for one completed practice round: donut, rating badge, correct/incorrect bars. */
export function SessionSummaryCard({ title, summary, loading }: SessionSummaryCardProps) {
  const { t } = useTranslation();

  if (loading && !summary) {
    return (
      <Card variant="elevated" padding="lg">
        <View className="flex-row items-center gap-4">
          <Skeleton width={112} height={112} radius={56} />
          <View className="flex-1 gap-3">
            <Skeleton width="50%" height={16} />
            <Skeleton height={8} radius={4} />
            <Skeleton height={8} radius={4} />
          </View>
        </View>
      </Card>
    );
  }

  const correct = summary?.correctlyAnswered ?? 0;
  const incorrect = summary?.incorrectlyAnswered ?? 0;
  const answered = correct + incorrect;
  const accuracy = answered > 0 ? Math.round((correct / answered) * 100) : 0;
  const rating = getSessionRating(accuracy);

  return (
    <Card variant="elevated" padding="lg">
      <View className="mb-3 flex-row items-center justify-between gap-2">
        <Text variant="bodyStrong" className="flex-1" numberOfLines={1}>
          {title}
        </Text>
        {answered > 0 ? <Badge label={t(rating.labelKey)} tone={rating.tone} /> : null}
      </View>
      <View className="flex-row items-center gap-5">
        <SessionSummaryChart correct={correct} incorrect={incorrect} size={112} />
        <View className="flex-1 gap-3">
          <LegendRow label={t("history.correct")} value={correct} share={answered ? correct / answered : 0} tone="success" />
          <LegendRow
            label={t("history.incorrect")}
            value={incorrect}
            share={answered ? incorrect / answered : 0}
            tone="danger"
          />
          {summary?.totalQuestions ? (
            <Text variant="caption" tone="subtle">
              {t("history.total")}: {summary.totalQuestions}
            </Text>
          ) : null}
        </View>
      </View>
    </Card>
  );
}
