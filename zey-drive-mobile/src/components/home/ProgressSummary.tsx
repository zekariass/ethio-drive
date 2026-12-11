import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { Flame, Target } from "lucide-react-native";
import { Card, ProgressBar, ProgressRing, StatTile, Text } from "@/components/ui";
import type { LearningStats } from "@/hooks/useLearningStats";

/** Exam-readiness ring with a short explanation. Null readiness → "–" + hint. */
export function ReadinessCard({ readiness }: { readiness: number | null }) {
  const { t } = useTranslation();
  const tone = readiness == null ? "primary" : readiness >= 0.8 ? "success" : readiness >= 0.5 ? "primary" : "accent";
  return (
    <Card className="flex-row items-center gap-4">
      <ProgressRing value={readiness} size={104} strokeWidth={10} tone={tone} label={t("home.readinessLabel")} />
      <View className="flex-1">
        <Text variant="h3">{t("home.readinessTitle")}</Text>
        <Text variant="callout" tone="muted" className="mt-1">
          {readiness == null ? t("home.readinessEmpty") : t("home.readinessHint")}
        </Text>
      </View>
    </Card>
  );
}

/** Streak + daily goal tiles. Unknown values render "–" (M-2 wires real data). */
export function DailyStats({ stats }: { stats: LearningStats }) {
  const { t } = useTranslation();
  const done = stats.todayAnswered;
  return (
    <View className="gap-3">
      <View className="flex-row gap-3">
        <StatTile
          icon={Flame}
          tone="accent"
          label={t("home.streak")}
          value={stats.streakDays == null ? "–" : t("home.streakValue", { count: stats.streakDays })}
        />
        <StatTile
          icon={Target}
          tone="primary"
          label={t("home.dailyGoal")}
          value={done == null ? "–" : `${Math.min(done, stats.dailyGoal)}/${stats.dailyGoal}`}
        />
      </View>
      {done == null ? (
        <Text variant="caption" tone="subtle" align="center">
          {t("home.statsPending")}
        </Text>
      ) : (
        <ProgressBar value={done / stats.dailyGoal} tone="primary" accessibilityLabel={t("home.dailyGoalValue", { done, goal: stats.dailyGoal })} />
      )}
    </View>
  );
}
