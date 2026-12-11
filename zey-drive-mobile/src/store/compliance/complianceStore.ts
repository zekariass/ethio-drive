import { create } from "zustand";
import type { Country, Jurisdiction } from "@/types/profile";
import {
  fetchCountries as apiFetchCountries,
  fetchAvailableJurisdictions,
} from "@/api/profile";

interface ComplianceState {
  countries: Country[];
  jurisdictions: Jurisdiction[];
  selectedCountry: Country | null;
  selectedJurisdiction: Jurisdiction | null;
  isLoading: boolean;
  error: string | null;

  fetchCountries: (activeOnly?: boolean) => Promise<void>;
  fetchJurisdictions: (
    countryId: number,
    activeOnly?: boolean,
  ) => Promise<void>;
  selectCountry: (country: Country | null) => void;
  selectJurisdiction: (jurisdiction: Jurisdiction | null) => void;
  reset: () => void;
}

export const useComplianceStore = create<ComplianceState>()((set) => ({
  countries: [],
  jurisdictions: [],
  selectedCountry: null,
  selectedJurisdiction: null,
  isLoading: false,
  error: null,

  fetchCountries: async (activeOnly = true) => {
    set({ isLoading: true, error: null });
    try {
      const countries = await apiFetchCountries(activeOnly);
      set({ countries, isLoading: false });
    } catch (e: unknown) {
      const message =
        e instanceof Error ? e.message : "Failed to load countries";
      set({ error: message, isLoading: false });
    }
  },

  fetchJurisdictions: async (countryId, activeOnly = true) => {
    set({ isLoading: true, error: null });
    try {
      const jurisdictions = await fetchAvailableJurisdictions(
        countryId,
        activeOnly,
      );
      set({ jurisdictions, isLoading: false });
    } catch (e: unknown) {
      const message =
        e instanceof Error ? e.message : "Failed to load jurisdictions";
      set({ error: message, isLoading: false });
    }
  },

  selectCountry: (country) => {
    set({
      selectedCountry: country,
      jurisdictions: [],
      selectedJurisdiction: null,
    });
  },

  selectJurisdiction: (jurisdiction) => {
    set({ selectedJurisdiction: jurisdiction });
  },

  reset: () => {
    set({
      countries: [],
      jurisdictions: [],
      selectedCountry: null,
      selectedJurisdiction: null,
      isLoading: false,
      error: null,
    });
  },
}));
