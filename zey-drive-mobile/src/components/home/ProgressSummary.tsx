import { Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { ChevronRight, Flame, Lock, Target } from "lucide-react-native";
import { Card, ProgressBar, ProgressRing, StatTile, Text } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import type { LearningStats } from "@/hooks/useLearningStats";
import type { WeakTopic } from "./homeCards";

const toneFor = (v: number) => (v >= 0.8 ? "success" : v >= 0.5 ? "primary" : "accent");

export interface ReadinessCardProps {
  readiness: number | null;
  /** Weakest main topics (design option 1), shown once the learner has answered something. */
  weakTopics?: WeakTopic[];
  /** Topic ids that open the paywall instead of a practice session. */
  lockedTopicIds?: number[];
  onPractice?: (topic: WeakTopic) => void;
  /** Busy topic while its session is being built. */
  busyTopicId?: number | null;
  onSeeAll?: () => void;
}

/** Exam-readiness ring with a short explanation, then the topics that need practice most. */
export function ReadinessCard({ readiness, weakTopics = [], lockedTopicIds = [], onPractice, busyTopicId, onSeeAll }: ReadinessCardProps) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  const tone = readiness == null ? "primary" : toneFor(readiness);
  const showTopics = readiness != null && weakTopics.length > 0 && !!onPractice;
  return (
    <Card className="gap-4">
      <View className="flex-row items-center gap-4">
        <ProgressRing value={readiness} size={92} strokeWidth={9} tone={tone} label={t("home.readinessLabel")} />
        <View className="flex-1">
          <Text variant="h3">{t("home.readinessTitle")}</Text>
          <Text variant="callout" tone="muted" className="mt-1">
            {readiness == null ? t("home.readinessEmpty") : t("home.readinessHint")}
          </Text>
        </View>
      </View>

      {showTopics ? (
        <View className="gap-3 border-t border-line pt-4 dark:border-line-dark">
          <Text variant="label">{t("home.readinessWeakTitle")}</Text>
          {weakTopics.map((topic) => {
            const percent = Math.round(topic.score * 100);
            const locked = lockedTopicIds.includes(topic.id);
            const busy = busyTopicId === topic.id;
            return (
              <View key={topic.id} className="flex-row items-center gap-3">
                <View className="flex-1 gap-1.5">
                  <View className="flex-row items-baseline justify-between gap-2">
                    <Text variant="callout" numberOfLines={1} className="flex-shrink">
                      {topic.name}
                    </Text>
                    <Text variant="captionStrong" tone="muted">
                      {`${percent}%`}
                    </Text>
                  </View>
                  <ProgressBar
                    value={topic.score}
                    tone={toneFor(topic.score)}
                    accessibilityLabel={t("home.readinessTopicValue", { topic: topic.name, percent })}
                  />
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t("home.readinessPracticeA11y", { topic: topic.name })}
                  accessibilityState={{ busy }}
                  disabled={busy}
                  onPress={() => onPractice?.(topic)}
                  hitSlop={6}
                  className="min-h-[40px] flex-row items-center gap-1 rounded-full bg-primary-tint px-3.5 active:opacity-80 dark:bg-primary-tint-dark"
                >
                  {locked ? <Lock size={13} color={colors.primary} strokeWidth={2.4} /> : null}
                  <Text variant="captionStrong" tone="primary">
                    {t("home.readinessPractice")}
                  </Text>
                </Pressable>
              </View>
            );
          })}
          {onSeeAll ? (
            <Pressable
              accessibilityRole="button"
              onPress={onSeeAll}
              hitSlop={8}
              className="min-h-[40px] flex-row items-center gap-1 self-start"
            >
              <Text variant="label" tone="primary">
                {t("home.readinessSeeAll")}
              </Text>
              <ChevronRight size={16} color={colors.primary} />
            </Pressable>
          ) : null}
        </View>
      ) : null}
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
