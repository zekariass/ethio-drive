import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { Card, ProgressRing, Text } from "@/components/ui";
import type { CategoryResponse } from "@/types/category";
import { getCategoryStats } from "./categoryStats";

interface OverallProgressProps {
  categories: CategoryResponse[];
}

/** Summary card: average progress across the listed topics and how many are finished. */
export function OverallProgress({ categories }: OverallProgressProps) {
  const { t } = useTranslation();

  if (categories.length === 0) return null;

  const progressList = categories.map((c) => getCategoryStats(c).progress);
  const total = categories.length;
  const completed = progressList.filter((p) => p >= 1).length;
  const remaining = total - completed;
  const overall = progressList.reduce((sum, p) => sum + p, 0) / total;

  return (
    <Card variant="elevated" padding="lg">
      <View className="flex-row items-center gap-4">
        <ProgressRing value={overall} size={72} strokeWidth={8} accessibilityLabel={t("categories.overallProgress")} />
        <View className="flex-1">
          <Text variant="bodyStrong">{t("categories.overallProgress")}</Text>
          <Text variant="callout" tone="muted" className="mt-0.5">
            {t("categories.completedCount", { completed, total })}
          </Text>
          {remaining > 0 ? (
            <Text variant="caption" tone="subtle" className="mt-0.5">
              {t("categories.remainingCount", { count: remaining })}
            </Text>
          ) : null}
        </View>
      </View>
    </Card>
  );
}
