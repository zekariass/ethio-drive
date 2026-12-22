import { Dimensions, Platform, type TextStyle, type ViewStyle } from "react-native";

/**
 * Zey Drive design tokens (CONTRACT §9). Mirror of `tailwind.config.js`.
 *
 * Use NativeWind classes in markup. Use these values only where a raw value is
 * required: icon colours, navigation theme, SVG, StatusBar, shadows.
 */

// ── Tablet detection ──────────────────────────────────────────────────
const TABLET_MIN_WIDTH = 768;
const TABLET_FONT_SCALE = 1.3;
const screenWidth = Dimensions.get("window").width;
const isTablet =
  (Platform.OS === "ios" && (Platform as { isPad?: boolean }).isPad === true) ||
  screenWidth >= TABLET_MIN_WIDTH;
const fontScale = isTablet ? TABLET_FONT_SCALE : 1;

// ── Brand colours (mode-independent) ──────────────────────────────────
export const brandColors = {
  primary: "#047857",
  primaryPressed: "#065F46",
  primaryTint: "#ECFDF5",
  primaryLight: "#10B981",
  primaryDark: "#065F46",
  accent: "#F59E0B",
  accentStrong: "#B45309",
  danger: "#DC2626",
  success: "#16A34A",
  /** @deprecated use accent */
  secondary: "#F59E0B",
  white: "#FFFFFF",
} as const;

// ── Semantic palette per mode (runtime use) ───────────────────────────
export const palette = {
  light: {
    /** Mid-point of the canvas gradient. Used as the flat fallback (navigation, scene backdrops). */
    background: "#F3F5F0",
    /** Canvas gradient: warm off-white at the top easing to a faint mint at the bottom. */
    canvasFrom: "#FBFAF6",
    canvasTo: "#E9F1EB",
    surface: "#FFFFFF",
    surfaceMuted: "#F1F5F9",
    /** @deprecated use surfaceMuted */
    surfaceElevated: "#F1F5F9",
    card: "#FFFFFF",
    text: "#0F172A",
    textSecondary: "#475569",
    textTertiary: "#94A3B8",
    border: "#E2E8F0",
    icon: "#475569",
    tabBar: "#FFFFFF",
    tabBarBorder: "#E2E8F0",
    primary: "#047857",
    primaryTint: "#ECFDF5",
    onPrimary: "#FFFFFF",
    accent: "#F59E0B",
    accentText: "#B45309",
    accentTint: "#FFFBEB",
    danger: "#DC2626",
    dangerTint: "#FEF2F2",
    success: "#16A34A",
    successTint: "#F0FDF4",
    track: "#E2E8F0",
    overlay: "rgba(15,23,42,0.45)",
  },
  dark: {
    background: "#101A2B",
    /** Canvas gradient: the base navy at the top easing into a lighter shade of it at the bottom. */
    canvasFrom: "#0B1220",
    canvasTo: "#162238",
    surface: "#111827",
    surfaceMuted: "#1E293B",
    surfaceElevated: "#1E293B",
    card: "#111827",
    text: "#F1F5F9",
    textSecondary: "#94A3B8",
    textTertiary: "#64748B",
    border: "#1F2937",
    icon: "#94A3B8",
    tabBar: "#111827",
    tabBarBorder: "#1F2937",
    primary: "#10B981",
    primaryTint: "#0B2E26",
    onPrimary: "#04261C",
    accent: "#FBBF24",
    accentText: "#FBBF24",
    accentTint: "#2E2208",
    danger: "#F87171",
    dangerTint: "#3A1414",
    success: "#4ADE80",
    successTint: "#0E2A19",
    track: "#1F2937",
    overlay: "rgba(2,6,23,0.65)",
  },
} as const;

export type ThemePalette = { [K in keyof (typeof palette)["light"]]: string };

// ── Spacing (4-pt grid) ───────────────────────────────────────────────
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  "2xl": 24,
  "3xl": 32,
  "4xl": 40,
  "5xl": 48,
  screen: 20,
  touch: 48,
} as const;

// ── Radius ────────────────────────────────────────────────────────────
export const borderRadius = {
  sm: 6,
  md: 8,
  control: 12,
  lg: 12,
  card: 16,
  xl: 16,
  sheet: 24,
  "2xl": 24,
  full: 9999,
} as const;

// ── Typography ────────────────────────────────────────────────────────
export const fonts = {
  regular: "NotoSansEthiopic_400Regular",
  medium: "NotoSansEthiopic_500Medium",
  semibold: "NotoSansEthiopic_600SemiBold",
  bold: "NotoSansEthiopic_700Bold",
} as const;

/** Type scale 12 / 14 / 16 / 18 / 22 / 28 / 34 (scaled on tablets). */
export const fontSize = {
  xs: Math.round(12 * fontScale),
  sm: Math.round(14 * fontScale),
  base: Math.round(16 * fontScale),
  lg: Math.round(18 * fontScale),
  xl: Math.round(20 * fontScale),
  "2xl": Math.round(22 * fontScale),
  "3xl": Math.round(28 * fontScale),
  "4xl": Math.round(34 * fontScale),
} as const;

/** Maps a CSS/RN font weight onto the matching Noto Sans Ethiopic face. */
export function fontFamilyForWeight(weight: TextStyle["fontWeight"] | undefined): string {
  switch (String(weight ?? "400")) {
    case "500":
    case "medium":
      return fonts.medium;
    case "600":
    case "semibold":
      return fonts.semibold;
    case "700":
    case "800":
    case "900":
    case "bold":
    case "heavy":
    case "black":
      return fonts.bold;
    default:
      return fonts.regular;
  }
}

/**
 * Ge'ez script needs generous leading: 1.6× for body sizes, a little tighter
 * for large headings so they don't float apart.
 */
export function lineHeightFor(size: number): number {
  const ratio = size <= 18 ? 1.6 : size <= 24 ? 1.5 : 1.4;
  return Math.round(size * ratio);
}

// ── Shadows (soft; elevation kept low for budget Android) ─────────────
export const shadows: Record<"none" | "sm" | "md" | "lg", ViewStyle> = {
  none: {},
  sm: {
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 1,
  },
  md: {
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 2,
  },
  lg: {
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 24,
    elevation: 6,
  },
};

// ── Motion ────────────────────────────────────────────────────────────
export const motion = {
  fast: 150,
  base: 200,
  slow: 250,
} as const;

// ── Theme mode ────────────────────────────────────────────────────────
export type ThemeMode = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

/** Returns the runtime palette for a resolved theme. */
export function getThemePalette(theme: ResolvedTheme): ThemePalette {
  return palette[theme];
}
