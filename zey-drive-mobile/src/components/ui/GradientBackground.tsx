import { StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";

/**
 * The app canvas: an off-white (light) or deep navy (dark) gradient that fills its parent.
 * Draw it first inside a screen; the content goes on top. It ignores touches.
 */
export function GradientBackground() {
  const { colors } = useResolvedTheme();
  return (
    <LinearGradient
      pointerEvents="none"
      colors={[colors.canvasFrom, colors.canvasTo]}
      start={{ x: 0.15, y: 0 }}
      end={{ x: 0.85, y: 1 }}
      style={StyleSheet.absoluteFill}
    />
  );
}
