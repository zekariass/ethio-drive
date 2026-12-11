import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { X } from "lucide-react-native";
import { IconButton, ProgressBar, Text } from "@/components/ui";
import { TimerPill } from "./TimerPill";

export interface MockTestTopBarProps {
  /** 0-based index of the question on screen. */
  currentIndex: number;
  total: number;
  answeredCount: number;
  timeRemaining: number;
  /** Asks the user to confirm leaving. */
  onClose: () => void;
}

/** Test header: close · "ጥያቄ 3 / 50" · timer pill, then an answered/total progress bar. */
export function MockTestTopBar({ currentIndex, total, answeredCount, timeRemaining, onClose }: MockTestTopBarProps) {
  const { t } = useTranslation();
  return (
    <View className="border-b border-line bg-surface pb-3 dark:border-line-dark dark:bg-surface-dark">
      <View className="min-h-[56px] flex-row items-center px-2">
        <IconButton icon={X} accessibilityLabel={t("common.close")} onPress={onClose} />
        <View className="flex-1 px-2">
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {t("mockTest.screen.title")}
          </Text>
          <Text variant="h3" accessibilityRole="header" numberOfLines={1}>
            {t("mockTest.screen.questionOfTotal", { number: currentIndex + 1, total })}
          </Text>
        </View>
        <TimerPill seconds={timeRemaining} className="me-3" />
      </View>
      <View className="flex-row items-center gap-3 px-screen">
        <View className="flex-1">
          <ProgressBar
            value={total ? answeredCount / total : 0}
            height={6}
            accessibilityLabel={t("mockTest.screen.navigatorSubtitle", { answered: answeredCount, total })}
          />
        </View>
        <Text variant="captionStrong" tone="muted" style={{ fontVariant: ["tabular-nums"] }}>
          {answeredCount}/{total}
        </Text>
      </View>
    </View>
  );
}
