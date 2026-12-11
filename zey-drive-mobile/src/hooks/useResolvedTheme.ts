import { useColorScheme } from "nativewind";
import { getThemePalette } from "@/config";
import type { ResolvedTheme } from "@/config";

/**
 * Returns the currently resolved theme and its palette.
 * Useful for programmatic color access (StatusBar, navigation themes, etc.).
 */
export function useResolvedTheme() {
  const { colorScheme } = useColorScheme();
  const resolved: ResolvedTheme = colorScheme === "dark" ? "dark" : "light";
  const colors = getThemePalette(resolved);

  return {
    theme: resolved,
    isDark: resolved === "dark",
    colors,
  };
}
