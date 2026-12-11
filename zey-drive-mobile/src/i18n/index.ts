import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import am from "./locales/am.json";
import om from "./locales/om.json";
import ti from "./locales/ti.json";
import en from "./locales/en.json";

/**
 * UI languages (CONTRACT §0). Amharic is the source and default.
 * Names are shown in their own script — never with flags.
 * All four are left-to-right; there are no RTL code paths.
 */
export const SUPPORTED_LANGUAGES = {
  am: { label: "Amharic", nativeName: "አማርኛ" },
  om: { label: "Afaan Oromoo", nativeName: "Afaan Oromoo" },
  ti: { label: "Tigrinya", nativeName: "ትግርኛ" },
  en: { label: "English", nativeName: "English" },
} as const;

export type SupportedLanguage = keyof typeof SUPPORTED_LANGUAGES;
export const LANGUAGE_CODES = Object.keys(SUPPORTED_LANGUAGES) as SupportedLanguage[];
export const DEFAULT_LANGUAGE: SupportedLanguage = "am";

export function isSupportedLanguage(code: string | null | undefined): code is SupportedLanguage {
  return !!code && code in SUPPORTED_LANGUAGES;
}

const resources = {
  am: { translation: am },
  om: { translation: om },
  ti: { translation: ti },
  en: { translation: en },
};

i18n.use(initReactI18next).init({
  resources,
  lng: DEFAULT_LANGUAGE,
  // Missing om/ti/en strings fall back to Amharic (same rule as content, CONTRACT §1).
  fallbackLng: DEFAULT_LANGUAGE,
  interpolation: {
    escapeValue: false,
  },
  compatibilityJSON: "v4",
  returnNull: false,
});

export default i18n;
