import { useEffect, useRef } from "react";
import { Animated, View } from "react-native";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { useReduceMotion } from "@/hooks/useReduceMotion";
import { motion } from "@/config/theme";
import { cn } from "./cn";

export interface ProgressBarProps {
  /** 0..1 */
  value: number;
  tone?: "primary" | "accent" | "success" | "danger";
  /** Track height in dp (default 8). */
  height?: number;
  className?: string;
  accessibilityLabel?: string;
}

/** Horizontal progress bar. Animates width changes unless reduce-motion is on. */
export function ProgressBar({ value, tone = "primary", height = 8, className, accessibilityLabel }: ProgressBarProps) {
  const { colors } = useResolvedTheme();
  const reduce = useReduceMotion();
  const clamped = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  const anim = useRef(new Animated.Value(clamped)).current;

  useEffect(() => {
    if (reduce) {
      anim.setValue(clamped);
      return;
    }
    Animated.timing(anim, { toValue: clamped, duration: motion.slow, useNativeDriver: false }).start();
  }, [anim, clamped, reduce]);

  const fill = { primary: colors.primary, accent: colors.accent, success: colors.success, danger: colors.danger }[tone];

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      className={cn("w-full overflow-hidden rounded-full", className)}
      style={{ height, backgroundColor: colors.track }}
    >
      <Animated.View
        style={{
          height,
          borderRadius: height,
          backgroundColor: fill,
          width: anim.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
        }}
      />
    </View>
  );
}
