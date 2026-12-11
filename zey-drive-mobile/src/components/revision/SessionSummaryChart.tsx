import { useEffect, useRef } from "react";
import { Animated, Easing, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { useTranslation } from "react-i18next";
import { Text, type BadgeTone } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { useReduceMotion } from "@/hooks/useReduceMotion";
import { motion } from "@/config/theme";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export interface SessionRating {
  /** i18n key under history.* */
  labelKey: "history.excellent" | "history.good" | "history.fair" | "history.needsWork";
  tone: BadgeTone;
}

/** Rating for an accuracy percentage (0..100). */
export function getSessionRating(accuracy: number): SessionRating {
  if (accuracy >= 90) return { labelKey: "history.excellent", tone: "success" };
  if (accuracy >= 75) return { labelKey: "history.good", tone: "primary" };
  if (accuracy >= 60) return { labelKey: "history.fair", tone: "accent" };
  return { labelKey: "history.needsWork", tone: "danger" };
}

interface SessionSummaryChartProps {
  correct: number;
  incorrect: number;
  size?: number;
}

/** Donut: correct (success) over incorrect (danger) with the accuracy % in the centre. */
export function SessionSummaryChart({ correct, incorrect, size = 128 }: SessionSummaryChartProps) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  const reduce = useReduceMotion();
  const progress = useRef(new Animated.Value(reduce ? 1 : 0)).current;

  const total = correct + incorrect;
  const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
  const strokeWidth = Math.max(10, Math.round(size / 11));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;
  const correctArc = total > 0 ? (correct / total) * circumference : 0;

  useEffect(() => {
    if (total === 0) return;
    if (reduce) {
      progress.setValue(1);
      return;
    }
    progress.setValue(0);
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: motion.slow,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [correct, incorrect, reduce]); // eslint-disable-line react-hooks/exhaustive-deps

  const incorrectOffset = progress.interpolate({ inputRange: [0, 1], outputRange: [circumference, 0] });
  const correctOffset = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [circumference, circumference - correctArc],
  });

  const tone = getSessionRating(accuracy).tone;
  const toneClass =
    tone === "success" ? "success" : tone === "primary" ? "primary" : tone === "accent" ? "accent" : "danger";

  return (
    <View
      style={{ width: size, height: size }}
      className="items-center justify-center"
      accessibilityRole="image"
      accessibilityLabel={total > 0 ? `${t("history.accuracy")} ${accuracy}%` : t("history.noData")}
    >
      <Svg width={size} height={size} style={{ position: "absolute" }}>
        <Circle cx={center} cy={center} r={radius} fill="none" stroke={colors.track} strokeWidth={strokeWidth} />
        {total > 0 ? (
          <>
            <AnimatedCircle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke={colors.danger}
              strokeWidth={strokeWidth}
              strokeDasharray={`${circumference} ${circumference}`}
              strokeDashoffset={incorrectOffset}
              rotation={-90}
              origin={`${center}, ${center}`}
            />
            {correct > 0 ? (
              <AnimatedCircle
                cx={center}
                cy={center}
                r={radius}
                fill="none"
                stroke={colors.success}
                strokeWidth={strokeWidth}
                strokeDasharray={`${circumference} ${circumference}`}
                strokeDashoffset={correctOffset}
                strokeLinecap="round"
                rotation={-90}
                origin={`${center}, ${center}`}
              />
            ) : null}
          </>
        ) : null}
      </Svg>
      {total > 0 ? (
        <View className="items-center">
          <Text variant={size >= 120 ? "h1" : "h2"} tone={toneClass}>
            {accuracy}%
          </Text>
          <Text variant="caption" tone="muted">
            {t("history.accuracy")}
          </Text>
        </View>
      ) : (
        <Text variant="caption" tone="muted" align="center" className="px-4">
          {t("history.noData")}
        </Text>
      )}
    </View>
  );
}
