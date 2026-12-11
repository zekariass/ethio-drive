import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { Clock } from "lucide-react-native";
import { Text, cn } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { formatClock } from "./mockUtils";

export const TIMER_WARN_SEC = 5 * 60;
export const TIMER_DANGER_SEC = 60;

/** Countdown pill: neutral, amber under 5 min, red under 1 min. */
export function MockTimer({ seconds, className }: { seconds: number; className?: string }) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  const level = seconds <= TIMER_DANGER_SEC ? "danger" : seconds <= TIMER_WARN_SEC ? "warn" : "normal";
  const container = {
    normal: "bg-surface-muted dark:bg-surface-muted-dark border-line dark:border-line-dark",
    warn: "bg-accent-tint dark:bg-accent-tint-dark border-accent dark:border-accent-dark",
    danger: "bg-danger-tint dark:bg-danger-tint-dark border-danger dark:border-danger-dark",
  }[level];
  const iconColor = level === "danger" ? colors.danger : level === "warn" ? colors.accentText : colors.primary;
  const clock = formatClock(seconds);
  return (
    <View
      accessibilityRole="timer"
      accessibilityLabel={t("mockOffline.run.timeLeftA11y", { time: clock })}
      accessibilityLiveRegion={level === "normal" ? "none" : "polite"}
      className={cn("min-h-[40px] flex-row items-center gap-1.5 rounded-full border px-3", container, className)}
    >
      <Clock size={16} color={iconColor} strokeWidth={2.4} />
      <Text
        variant="label"
        tone={level === "danger" ? "danger" : level === "warn" ? "accent" : "default"}
        style={{ fontVariant: ["tabular-nums"] }}
      >
        {clock}
      </Text>
    </View>
  );
}
