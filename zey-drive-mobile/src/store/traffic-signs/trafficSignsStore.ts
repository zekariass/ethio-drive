import { create } from "zustand";
import type { TrafficSignCategory, TrafficSign } from "@/types/traffic-signs";

interface TrafficSignsState {
  // Categories list (screen 1)
  categories: TrafficSignCategory[];

  // Signs for current category (screen 2)
  signs: TrafficSign[];
  currentCategoryId: number | null;
  currentSignIndex: number;
  currentPage: number;
  totalPages: number;

  // Shared
  isLoading: boolean;
  error: string | null;

  // Actions
  setCategories: (categories: TrafficSignCategory[]) => void;
  setSigns: (signs: TrafficSign[], page: number, totalPages: number) => void;
  appendSigns: (
    signs: TrafficSign[],
    page: number,
    totalPages: number,
  ) => void;
  setCurrentCategoryId: (categoryId: number) => void;
  setCurrentSignIndex: (index: number) => void;
  setIsLoading: (isLoading: boolean) => void;
  setError: (error: string | null) => void;
  reset: () => void;

  // Computed / helpers
  getCurrentSign: () => TrafficSign | null;
  hasNextSign: () => boolean;
  hasPreviousSign: () => boolean;
  nextSign: () => void;
  previousSign: () => void;
}

export const useTrafficSignsStore = create<TrafficSignsState>()(
  (set, get) => ({
    categories: [],
    signs: [],
    currentCategoryId: null,
    currentSignIndex: 0,
    currentPage: 0,
    totalPages: 0,
    isLoading: false,
    error: null,

    setCategories: (categories) => set({ categories }),

    setSigns: (signs, page, totalPages) =>
      set({ signs, currentPage: page, totalPages, currentSignIndex: 0 }),

    appendSigns: (newSigns, page, totalPages) =>
      set((state) => ({
        signs: [...state.signs, ...newSigns],
        currentPage: page,
        totalPages,
      })),

    setCurrentCategoryId: (categoryId) =>
      set({ currentCategoryId: categoryId, currentSignIndex: 0 }),

    setCurrentSignIndex: (index) => set({ currentSignIndex: index }),

    setIsLoading: (isLoading) => set({ isLoading }),

    setError: (error) => set({ error }),

    reset: () =>
      set({
        signs: [],
        currentCategoryId: null,
        currentSignIndex: 0,
        currentPage: 0,
        totalPages: 0,
        error: null,
      }),

    getCurrentSign: () => {
      const { signs, currentSignIndex } = get();
      return signs[currentSignIndex] ?? null;
    },

    hasNextSign: () => {
      const { currentSignIndex, signs, currentPage, totalPages } = get();
      return currentSignIndex < signs.length - 1 || currentPage < totalPages - 1;
    },

    hasPreviousSign: () => get().currentSignIndex > 0,

    nextSign: () => {
      const { currentSignIndex, signs } = get();
      if (currentSignIndex < signs.length - 1) {
        set({ currentSignIndex: currentSignIndex + 1 });
      }
    },

    previousSign: () => {
      const { currentSignIndex } = get();
      if (currentSignIndex > 0) {
        set({ currentSignIndex: currentSignIndex - 1 });
      }
    },
  }),
);
