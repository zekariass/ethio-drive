import { create } from "zustand";
import { Appearance } from "react-native";
import { appStorage } from "@/utils/appStorage";
import type { ThemeMode, ResolvedTheme } from "@/config/theme";

interface ThemeState {
  /** User preference: light, dark, or system */
  themeMode: ThemeMode;
  /** Whether the stored preference has been loaded */
  isLoaded: boolean;
  /** Load the stored theme preference from AsyncStorage */
  loadTheme: () => Promise<void>;
  /** Set and persist a new theme preference */
  setThemeMode: (mode: ThemeMode) => Promise<void>;
}

export const useThemeStore = create<ThemeState>()((set) => ({
  themeMode: "dark",
  isLoaded: false,

  loadTheme: async () => {
    try {
      const stored = await appStorage.getItem(appStorage.KEYS.THEME);
      if (stored && isValidThemeMode(stored)) {
        set({ themeMode: stored, isLoaded: true });
      } else {
        set({ isLoaded: true });
      }
    } catch {
      set({ isLoaded: true });
    }
  },

  setThemeMode: async (mode) => {
    await appStorage.setItem(appStorage.KEYS.THEME, mode);
    set({ themeMode: mode });
  },
}));

function isValidThemeMode(value: string): value is ThemeMode {
  return value === "light" || value === "dark" || value === "system";
}

/**
 * Resolves the actual theme ('light' | 'dark') from the user preference.
 * If preference is 'system', uses the device color scheme.
 */
export function resolveTheme(mode: ThemeMode): ResolvedTheme {
  if (mode === "system") {
    return Appearance.getColorScheme() ?? "dark";
  }
  return mode;
}
