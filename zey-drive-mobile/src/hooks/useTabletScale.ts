import { useWindowDimensions, Platform } from "react-native";

const TABLET_MIN_WIDTH = 768;
const TABLET_FONT_SCALE = 1.3;

/**
 * Returns a font-size scaling helper for inline styles on tablet screens.
 * Uses useWindowDimensions so it reacts to orientation / window changes.
 *
 * Usage:
 *   const { scaledFontSize } = useTabletScale();
 *   <Text style={{ fontSize: scaledFontSize(14) }}>…</Text>
 */
export function useTabletScale() {
  const { width } = useWindowDimensions();
  const isTablet =
    (Platform.OS === "ios" && (Platform as any).isPad) ||
    width >= TABLET_MIN_WIDTH;
  const fontScale = isTablet ? TABLET_FONT_SCALE : 1;

  return {
    isTablet,
    fontScale,
    scaledFontSize: (size: number) => Math.round(size * fontScale),
  };
}
