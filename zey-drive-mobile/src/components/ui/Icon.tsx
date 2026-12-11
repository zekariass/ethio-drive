import type { LucideIcon } from "lucide-react-native";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import type { ThemePalette } from "@/config/theme";

export type IconTone =
  | "default"
  | "muted"
  | "subtle"
  | "primary"
  | "accent"
  | "danger"
  | "success"
  | "inverse"
  | "onPrimary";

export function toneColor(tone: IconTone, colors: ThemePalette): string {
  switch (tone) {
    case "muted":
      return colors.textSecondary;
    case "subtle":
      return colors.textTertiary;
    case "primary":
      return colors.primary;
    case "accent":
      return colors.accent;
    case "danger":
      return colors.danger;
    case "success":
      return colors.success;
    case "inverse":
      return "#FFFFFF";
    case "onPrimary":
      return colors.onPrimary;
    default:
      return colors.text;
  }
}

export interface IconProps {
  icon: LucideIcon;
  size?: number;
  tone?: IconTone;
  /** Explicit colour; wins over tone. */
  color?: string;
  strokeWidth?: number;
}

/** Lucide icon coloured from the active theme. */
export function Icon({ icon: Glyph, size = 20, tone = "default", color, strokeWidth = 2 }: IconProps) {
  const { colors } = useResolvedTheme();
  return <Glyph size={size} color={color ?? toneColor(tone, colors)} strokeWidth={strokeWidth} />;
}
