import { create } from "zustand";
import { storage } from "@/utils/storage";
import type { StoredJurisdiction } from "@/types";

interface JurisdictionState {
  jurisdiction: StoredJurisdiction | null;
  isLoaded: boolean;
  setJurisdiction: (jurisdiction: StoredJurisdiction) => Promise<void>;
  loadJurisdiction: () => Promise<void>;
  clearJurisdiction: () => Promise<void>;
}

export const useJurisdictionStore = create<JurisdictionState>()((set) => ({
  jurisdiction: null,
  isLoaded: false,

  setJurisdiction: async (jurisdiction) => {
    await storage.setItem(
      storage.KEYS.JURISDICTION,
      JSON.stringify(jurisdiction),
    );
    set({ jurisdiction });
  },

  loadJurisdiction: async () => {
    try {
      const raw = await storage.getItem(storage.KEYS.JURISDICTION);
      if (raw) {
        const parsed: StoredJurisdiction = JSON.parse(raw);
        set({ jurisdiction: parsed, isLoaded: true });
      } else {
        set({ isLoaded: true });
      }
    } catch {
      set({ isLoaded: true });
    }
  },

  clearJurisdiction: async () => {
    await storage.removeItem(storage.KEYS.JURISDICTION);
    set({ jurisdiction: null });
  },
}));
