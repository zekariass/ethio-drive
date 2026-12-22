import { Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { ChevronRight, Lock } from "lucide-react-native";
import { Badge, IconTile, ProgressBar, Text, cn } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import type { TopicRow } from "@/offline";
import { topicIcon } from "./topicIcons";
import type { TopicProgress } from "./queries";

export interface TopicCardProps {
  topic: Pick<TopicRow, "id" | "name" | "icon" | "childCount" | "questionCount">;
  progress?: TopicProgress;
  locked: boolean;
  /** Paid topic with free sub-topics: opens like an unlocked one, with a "Partly free" badge. */
  partlyFree?: boolean;
  /** Overrides the title (e.g. "All of …"). */
  title?: string;
  onPress: () => void;
  busy?: boolean;
}

/** One practice topic: icon, name, question count, progress and accuracy, or a lock badge. */
export function TopicCard({ topic, progress, locked, partlyFree, title, onPress, busy }: TopicCardProps) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  const acc = progress?.accuracy;
  const accTone = acc == null ? "neutral" : acc >= 0.8 ? "success" : acc >= 0.5 ? "accent" : "danger";

  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={`${title ?? topic.name}. ${t("practiceOffline.topic.questions", { count: topic.questionCount })}${
        locked ? `. ${t("practiceOffline.topic.locked")}` : partlyFree ? `. ${t("learnOffline.partlyFree")}` : ""
      }`}
      className={cn(
        "min-h-[76px] flex-row items-center gap-3 rounded-card border border-line bg-surface p-4 dark:border-line-dark dark:bg-surface-dark active:opacity-80",
        busy && "opacity-60",
      )}
    >
      <IconTile icon={topicIcon(topic.icon)} tone={locked ? "accent" : "primary"} size={48} />
      <View className="flex-1 gap-1">
        <Text variant="bodyStrong" numberOfLines={2}>
          {title ?? topic.name}
        </Text>
        <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1">
          <Text variant="caption" tone="muted">
            {t("practiceOffline.topic.questions", { count: topic.questionCount })}
          </Text>
          {topic.childCount > 0 && !title ? (
            <Text variant="caption" tone="subtle">
              · {t("practiceOffline.topic.subtopics", { count: topic.childCount })}
            </Text>
          ) : null}
        </View>
        {!locked && progress && progress.answered > 0 ? (
          <View className="mt-1 flex-row items-center gap-2">
            <View className="flex-1">
              <ProgressBar value={progress.progress} height={6} tone={progress.progress >= 1 ? "success" : "primary"} />
            </View>
            <Badge label={t("practiceOffline.topic.accuracy", { value: Math.round((acc ?? 0) * 100) })} tone={accTone} />
          </View>
        ) : !locked ? (
          <Text variant="caption" tone="subtle" className="mt-0.5">
            {t("practiceOffline.topic.notStarted")}
          </Text>
        ) : null}
      </View>
      {locked ? (
        <Badge label={t("practiceOffline.topic.locked")} tone="accent" icon={Lock} />
      ) : partlyFree ? (
        <View className="flex-row items-center gap-1">
          <Badge label={t("learnOffline.partlyFree")} tone="success" />
          <ChevronRight size={20} color={colors.textTertiary} />
        </View>
      ) : (
        <ChevronRight size={20} color={colors.textTertiary} />
      )}
    </Pressable>
  );
}
