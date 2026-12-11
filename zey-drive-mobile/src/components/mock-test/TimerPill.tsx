import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { Clock } from "lucide-react-native";
import { Text, cn } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { formatClock } from "./mockTestUtils";

export interface TimerPillProps {
  /** Seconds left. */
  seconds: number;
  className?: string;
}

const AMBER_BELOW = 5 * 60;
const DANGER_BELOW = 60;

/** Compact countdown pill: neutral, amber under 5 min, danger under 1 min. */
export function TimerPill({ seconds, className }: TimerPillProps) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  const level = seconds < DANGER_BELOW ? "danger" : seconds < AMBER_BELOW ? "warn" : "normal";

  const container = {
    normal: "bg-surface-muted dark:bg-surface-muted-dark border-line dark:border-line-dark",
    warn: "bg-accent-tint dark:bg-accent-tint-dark border-accent dark:border-accent-dark",
    danger: "bg-danger-tint dark:bg-danger-tint-dark border-danger dark:border-danger-dark",
  }[level];
  const tone = level === "danger" ? "danger" : level === "warn" ? "accent" : "default";
  const iconColor = level === "danger" ? colors.danger : level === "warn" ? colors.accentText : colors.primary;
  const clock = formatClock(seconds);

  return (
    <View
      accessibilityRole="timer"
      accessibilityLabel={`${t("mockTest.screen.timeLeft")}: ${clock}`}
      accessibilityLiveRegion={level === "normal" ? "none" : "polite"}
      className={cn("min-h-[36px] flex-row items-center gap-1.5 rounded-full border px-3", container, className)}
    >
      <Clock size={16} color={iconColor} strokeWidth={2.4} />
      <Text variant="label" tone={tone} style={{ fontVariant: ["tabular-nums"] }}>
        {clock}
      </Text>
    </View>
  );
}
