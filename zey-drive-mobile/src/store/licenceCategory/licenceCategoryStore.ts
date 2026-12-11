import { create } from "zustand";
import { appStorage } from "@/utils/appStorage";

interface LicenceCategoryState {
  /** Selected licence category ID */
  selectedLicenceCategoryId: number | null;
  /** Selected licence category code */
  selectedLicenceCategoryCode: string | null;
  /** Select a licence category: persists ID and code */
  selectLicenceCategory: (id: number, code: string) => Promise<void>;
  /** Hydrate selected licence category from local storage */
  loadSelectedLicenceCategory: () => Promise<void>;
}

export const useLicenceCategoryStore = create<LicenceCategoryState>()((set) => ({
  selectedLicenceCategoryId: null,
  selectedLicenceCategoryCode: null,

  selectLicenceCategory: async (id, code) => {
    await appStorage.setItem(
      appStorage.KEYS.SELECTED_LICENCE_CATEGORY_ID,
      String(id),
    );
    await appStorage.setItem(
      appStorage.KEYS.SELECTED_LICENCE_CATEGORY_CODE,
      code,
    );
    set({ selectedLicenceCategoryId: id, selectedLicenceCategoryCode: code });
  },

  loadSelectedLicenceCategory: async () => {
    try {
      const storedId = await appStorage.getItem(
        appStorage.KEYS.SELECTED_LICENCE_CATEGORY_ID,
      );
      const storedCode = await appStorage.getItem(
        appStorage.KEYS.SELECTED_LICENCE_CATEGORY_CODE,
      );

      if (storedId) {
        set({ selectedLicenceCategoryId: Number(storedId) });
      }
      if (storedCode) {
        set({ selectedLicenceCategoryCode: storedCode });
      }
    } catch {
      // ignore errors on load
    }
  },
}));
