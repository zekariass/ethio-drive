import { useEffect } from "react";
import { useColorScheme } from "nativewind";
import { useThemeStore } from "@/store/app/themeStore";

/**
 * Initializes the theme system on app start.
 * - Loads persisted preference from AsyncStorage
 * - Applies it to NativeWind's color scheme
 * - Re-applies when the preference changes
 */
export function useThemeInit() {
  const { themeMode, isLoaded, loadTheme } = useThemeStore();
  const { setColorScheme } = useColorScheme();

  // Load stored preference on mount
  useEffect(() => {
    loadTheme();
  }, [loadTheme]);

  // Apply theme to NativeWind whenever preference changes.
  // Pass themeMode directly — NativeWind handles "system" internally
  // by tracking device appearance changes automatically.
  useEffect(() => {
    if (!isLoaded) return;

    setColorScheme(themeMode);
  }, [isLoaded, themeMode, setColorScheme]);
}
