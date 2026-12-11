import type { ReactNode } from "react";
import { View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { Text } from "./Text";

export interface ProgressRingProps {
  /** 0..1, or null when unknown (draws an empty track and a dash). */
  value: number | null;
  size?: number;
  strokeWidth?: number;
  tone?: "primary" | "accent" | "success" | "danger";
  /** Centre content; defaults to the percentage. */
  children?: ReactNode;
  /** Caption under the percentage. */
  label?: string;
  accessibilityLabel?: string;
}

/**
 * Circular progress (react-native-svg). Static drawing: cheap on low-end Android.
 *
 * @example <ProgressRing value={0.72} label={t("home.readinessTitle")} />
 */
export function ProgressRing({
  value,
  size = 120,
  strokeWidth = 10,
  tone = "primary",
  children,
  label,
  accessibilityLabel,
}: ProgressRingProps) {
  const { colors } = useResolvedTheme();
  const v = value == null ? 0 : Math.max(0, Math.min(1, value));
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const color = { primary: colors.primary, accent: colors.accent, success: colors.success, danger: colors.danger }[tone];
  const pct = value == null ? "–" : `${Math.round(v * 100)}%`;

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityValue={value == null ? undefined : { min: 0, max: 100, now: Math.round(v * 100) }}
      style={{ width: size, height: size }}
      className="items-center justify-center"
    >
      <Svg width={size} height={size} style={{ position: "absolute", transform: [{ rotate: "-90deg" }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.track} strokeWidth={strokeWidth} fill="none" />
        {v > 0 ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${c} ${c}`}
            strokeDashoffset={c * (1 - v)}
          />
        ) : null}
      </Svg>
      {children ?? (
        <View className="items-center">
          <Text variant={size >= 100 ? "h1" : "h3"}>{pct}</Text>
          {label ? (
            <Text variant="caption" tone="muted" align="center" numberOfLines={2} style={{ maxWidth: size - strokeWidth * 3 }}>
              {label}
            </Text>
          ) : null}
        </View>
      )}
    </View>
  );
}
