import { View } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { Text } from "./Text";
import { toneColor } from "./Icon";
import { cn } from "./cn";

export type BadgeTone = "neutral" | "primary" | "accent" | "success" | "danger" | "info";

const bg: Record<BadgeTone, string> = {
  neutral: "bg-surface-muted dark:bg-surface-muted-dark",
  primary: "bg-primary-tint dark:bg-primary-tint-dark",
  accent: "bg-accent-tint dark:bg-accent-tint-dark",
  success: "bg-success-tint dark:bg-success-tint-dark",
  danger: "bg-danger-tint dark:bg-danger-tint-dark",
  info: "bg-info-tint dark:bg-info-tint-dark",
};
const fg: Record<BadgeTone, string> = {
  neutral: "text-muted dark:text-muted-dark",
  primary: "text-primary dark:text-primary-dark",
  accent: "text-accent-strong dark:text-accent-dark",
  success: "text-success dark:text-success-dark",
  danger: "text-danger dark:text-danger-dark",
  info: "text-info dark:text-info-dark",
};
const solidBg: Record<BadgeTone, string> = {
  neutral: "bg-muted",
  primary: "bg-primary dark:bg-primary-dark",
  accent: "bg-accent",
  success: "bg-success",
  danger: "bg-danger",
  info: "bg-info",
};

export interface BadgeProps {
  label: string;
  tone?: BadgeTone;
  /** Solid fill instead of tint. */
  solid?: boolean;
  icon?: LucideIcon;
  className?: string;
}

/** Small status pill (e.g. "Free", "Passed", "Best value"). */
export function Badge({ label, tone = "neutral", solid = false, icon: Glyph, className }: BadgeProps) {
  const { colors } = useResolvedTheme();
  const iconColor = solid
    ? tone === "accent"
      ? "#0F172A"
      : "#FFFFFF"
    : toneColor(tone === "neutral" ? "muted" : tone === "info" ? "primary" : tone, colors);
  return (
    <View
      className={cn(
        "flex-row items-center gap-1 self-start rounded-full px-2.5 py-0.5",
        solid ? solidBg[tone] : bg[tone],
        className,
      )}
    >
      {Glyph ? <Glyph size={12} color={iconColor} strokeWidth={2.4} /> : null}
      <Text
        variant="captionStrong"
        className={solid ? (tone === "accent" ? "text-ink" : "text-white") : fg[tone]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}
