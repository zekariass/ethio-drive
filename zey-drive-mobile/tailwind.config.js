/**
 * Zey Drive design tokens (CONTRACT §9).
 *
 * Keep this file and `src/config/theme.ts` in sync: tailwind classes are used in
 * markup, theme.ts is used where a raw value is needed (icons, navigation, svg).
 *
 * Dark mode uses explicit `-dark` token pairs, e.g. `bg-surface dark:bg-surface-dark`.
 * The UI kit in `src/components/ui` already applies both, so screens rarely need to.
 */
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./App.{js,jsx,ts,tsx}", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // ── Brand ────────────────────────────────────────────────────────
        primary: {
          DEFAULT: "#047857", // emerald-700
          pressed: "#065F46",
          tint: "#ECFDF5",
          soft: "#D1FAE5",
          dark: "#10B981", // primary in dark mode
          "tint-dark": "#0B2E26",
          "soft-dark": "#134E3F",
        },
        accent: {
          DEFAULT: "#F59E0B", // amber-500
          strong: "#B45309", // amber text on light surfaces (AA)
          tint: "#FFFBEB",
          dark: "#FBBF24",
          "tint-dark": "#2E2208",
        },
        danger: {
          DEFAULT: "#DC2626",
          tint: "#FEF2F2",
          dark: "#F87171",
          "tint-dark": "#3A1414",
        },
        success: {
          DEFAULT: "#16A34A",
          tint: "#F0FDF4",
          dark: "#4ADE80",
          "tint-dark": "#0E2A19",
        },
        info: {
          DEFAULT: "#0369A1",
          tint: "#F0F9FF",
          dark: "#38BDF8",
          "tint-dark": "#0B2433",
        },
        // ── Neutrals (slate) ─────────────────────────────────────────────
        ink: { DEFAULT: "#0F172A", dark: "#F1F5F9" }, // primary text
        muted: { DEFAULT: "#475569", dark: "#94A3B8" }, // secondary text
        subtle: { DEFAULT: "#94A3B8", dark: "#64748B" }, // tertiary text, icons
        line: { DEFAULT: "#E2E8F0", dark: "#1F2937" }, // borders, dividers
        canvas: { DEFAULT: "#F3F5F0", dark: "#101A2B" }, // app background (mid-point of the gradient in theme.ts)
        surface: {
          DEFAULT: "#FFFFFF", // cards, sheets
          dark: "#111827",
          muted: "#F1F5F9", // sunken areas, tracks, chips
          "muted-dark": "#1E293B",
        },
        // ── Legacy aliases (older screens) mapped onto the new palette ──
        brand: {
          primary: "#047857",
          "primary-light": "#10B981",
          "primary-dark": "#065F46",
          secondary: "#F59E0B",
          accent: "#0EA5E9",
        },
        "surface-elevated": { light: "#F1F5F9", dark: "#1E293B" },
      },
      fontFamily: {
        sans: ["NotoSansEthiopic_400Regular"],
        "sans-medium": ["NotoSansEthiopic_500Medium"],
        "sans-semibold": ["NotoSansEthiopic_600SemiBold"],
        "sans-bold": ["NotoSansEthiopic_700Bold"],
      },
      // Type scale 12 / 14 / 16 / 18 / 22 / 28 / 34 (+ 20 and 40 for legacy/display).
      // Line height is applied by the <Text> wrapper (≈1.6× for Ge'ez body text).
      // Values come from CSS variables so tablets scale up (see global.css).
      fontSize: {
        xs: "var(--text-xs, 12px)",
        sm: "var(--text-sm, 14px)",
        base: "var(--text-base, 16px)",
        lg: "var(--text-lg, 18px)",
        xl: "var(--text-xl, 20px)",
        "2xl": "var(--text-2xl, 22px)",
        "3xl": "var(--text-3xl, 28px)",
        "4xl": "var(--text-4xl, 34px)",
        "5xl": "var(--text-5xl, 40px)",
      },
      borderRadius: {
        control: "12px", // inputs, buttons
        card: "16px",
        sheet: "24px",
        "2xl": "16px",
        "3xl": "24px",
      },
      spacing: {
        screen: "10px", // screen padding
        gutter: "16px",
      },
      minHeight: {
        touch: "48px",
      },
      minWidth: {
        touch: "48px",
      },
    },
  },
  plugins: [],
};
