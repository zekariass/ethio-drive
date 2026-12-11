import { useEffect, useRef } from "react";
import { Animated, View, type DimensionValue } from "react-native";
import { useReduceMotion } from "@/hooks/useReduceMotion";
import { cn } from "./cn";

export interface SkeletonProps {
  width?: DimensionValue;
  height?: number;
  /** Corner radius (default 8). Use height/2 for pills, 16 for cards. */
  radius?: number;
  className?: string;
}

/** Pulsing placeholder block. Uses the native driver; static when reduce-motion is on. */
export function Skeleton({ width = "100%", height = 16, radius = 8, className }: SkeletonProps) {
  const reduce = useReduceMotion();
  const opacity = useRef(new Animated.Value(0.6)).current;

  useEffect(() => {
    if (reduce) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.6, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, reduce]);

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className={cn("bg-surface-muted dark:bg-surface-muted-dark", className)}
      style={{ width, height, borderRadius: radius, opacity }}
    />
  );
}

/** Ready-made list skeleton: `rows` card-shaped rows. */
export function SkeletonList({ rows = 5, rowHeight = 72 }: { rows?: number; rowHeight?: number }) {
  return (
    <View className="gap-3">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} height={rowHeight} radius={16} />
      ))}
    </View>
  );
}
