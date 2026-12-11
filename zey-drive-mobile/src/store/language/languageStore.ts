import { create } from "zustand";
import { appStorage } from "@/utils/appStorage";
import i18n, { DEFAULT_LANGUAGE, isSupportedLanguage, type SupportedLanguage } from "@/i18n";
import type { LanguageInfo } from "@/types";

/**
 * One language setting drives both the UI (i18next) and content requests.
 * Billing is independent of language: every user can pick any language.
 *
 * `selectedLanguageId` is the backend language id matching `language`, kept
 * for legacy endpoints that still take an id. It is resolved from the server's
 * language list with `syncLanguageId`. M-2: content comes from the local pack
 * for `language`, so the id becomes optional.
 */
interface LanguageState {
  language: SupportedLanguage;
  selectedLanguageId: number | null;
  /** True once the persisted choice has been read. */
  isLoaded: boolean;
  /** True once the user has explicitly chosen a language (first-run picker). */
  hasChosen: boolean;

  /** Change UI + content language and persist it. */
  setLanguage: (language: SupportedLanguage) => Promise<void>;
  /** Map the current code onto a backend language id (call when a list is fetched). */
  syncLanguageId: (languages: LanguageInfo[]) => void;
  /** Hydrate from storage. Defaults to Amharic on first launch. */
  loadSelectedLanguage: () => Promise<void>;
  /** Reset to Amharic (used by data clear). */
  clearSelectedLanguage: () => Promise<void>;
}

export const useLanguageStore = create<LanguageState>()((set, get) => ({
  language: DEFAULT_LANGUAGE,
  selectedLanguageId: null,
  isLoaded: false,
  hasChosen: false,

  setLanguage: async (language) => {
    if (i18n.language !== language) await i18n.changeLanguage(language);
    set({ language, hasChosen: true });
    await appStorage.setItem(appStorage.KEYS.SELECTED_LANGUAGE_CODE, language);
    // The id belongs to the previous language; it is re-resolved by syncLanguageId.
    await appStorage.removeItem(appStorage.KEYS.SELECTED_LANGUAGE_ID);
    set({ selectedLanguageId: null });
  },

  syncLanguageId: (languages) => {
    const match = languages.find((l) => l.code === get().language);
    const id = match?.id ?? null;
    if (id !== get().selectedLanguageId) {
      set({ selectedLanguageId: id });
      if (id != null) appStorage.setItem(appStorage.KEYS.SELECTED_LANGUAGE_ID, String(id)).catch(() => {});
    }
  },

  loadSelectedLanguage: async () => {
    if (get().isLoaded) return;
    try {
      const [storedCode, storedId] = await Promise.all([
        appStorage.getItem(appStorage.KEYS.SELECTED_LANGUAGE_CODE),
        appStorage.getItem(appStorage.KEYS.SELECTED_LANGUAGE_ID),
      ]);
      // Old installs may hold "so"/"ar": those fall back to Amharic.
      const language = isSupportedLanguage(storedCode) ? storedCode : DEFAULT_LANGUAGE;
      if (i18n.language !== language) await i18n.changeLanguage(language);
      set({
        language,
        hasChosen: isSupportedLanguage(storedCode),
        selectedLanguageId: isSupportedLanguage(storedCode) && storedId ? Number(storedId) : null,
        isLoaded: true,
      });
      // Drop the obsolete direction key from older versions.
      appStorage.removeItem(appStorage.KEYS.SELECTED_LANGUAGE_DIRECTION).catch(() => {});
    } catch {
      set({ isLoaded: true });
    }
  },

  clearSelectedLanguage: async () => {
    await appStorage.removeItem(appStorage.KEYS.SELECTED_LANGUAGE_ID);
    await appStorage.removeItem(appStorage.KEYS.SELECTED_LANGUAGE_CODE);
    await i18n.changeLanguage(DEFAULT_LANGUAGE);
    set({ language: DEFAULT_LANGUAGE, selectedLanguageId: null, hasChosen: false });
  },
}));
