import { create } from "zustand";
import type { UserJurisdiction } from "@/types/profile";
import {
  fetchUserJurisdictions,
  addUserJurisdiction,
  removeUserJurisdiction,
  activateUserJurisdiction,
} from "@/api/profile";

interface UserState {
  jurisdictions: UserJurisdiction[];
  isLoading: boolean;
  error: string | null;

  fetchJurisdictions: () => Promise<void>;
  addJurisdiction: (jurisdictionId: number) => Promise<void>;
  removeJurisdiction: (id: number) => Promise<void>;
  activateJurisdiction: (id: number) => Promise<void>;
  reset: () => void;
}

export const useUserStore = create<UserState>()((set, get) => ({
  jurisdictions: [],
  isLoading: false,
  error: null,

  fetchJurisdictions: async () => {
    set({ isLoading: true, error: null });
    try {
      const jurisdictions = await fetchUserJurisdictions();
      set({ jurisdictions: jurisdictions ?? [], isLoading: false });
    } catch (e: unknown) {
      const message =
        e instanceof Error ? e.message : "Failed to load jurisdictions";
      set({ error: message, isLoading: false });
    }
  },

  addJurisdiction: async (jurisdictionId) => {
    set({ isLoading: true, error: null });
    try {
      await addUserJurisdiction({ jurisdictionId });
      await get().fetchJurisdictions();
    } catch (e: unknown) {
      const message =
        e instanceof Error ? e.message : "Failed to add jurisdiction";
      set({ error: message, isLoading: false });
      throw e;
    }
  },

  removeJurisdiction: async (id) => {
    set({ isLoading: true, error: null });
    try {
      await removeUserJurisdiction(id);
      await get().fetchJurisdictions();
    } catch (e: unknown) {
      const message =
        e instanceof Error ? e.message : "Failed to remove jurisdiction";
      set({ error: message, isLoading: false });
      throw e;
    }
  },

  activateJurisdiction: async (id) => {
    set({ isLoading: true, error: null });
    try {
      await activateUserJurisdiction(id);
      await get().fetchJurisdictions();
    } catch (e: unknown) {
      const message =
        e instanceof Error ? e.message : "Failed to activate jurisdiction";
      set({ error: message, isLoading: false });
      throw e;
    }
  },

  reset: () => {
    set({ jurisdictions: [], isLoading: false, error: null });
  },
}));
