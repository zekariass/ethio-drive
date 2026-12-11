import { create } from "zustand";
import {
  fetchFlaggedQuestionsList,
  removeFlagFromQuestion,
} from "@/api/flagged-questions";
import { fetchQuestionExplanation, fetchQuestionTips } from "@/api/revision";
import type { FlaggedQuestionResponse } from "@/types/flagged-questions";
import type { Explanation, Tip } from "@/types/revision";

interface FlaggedQuestionsState {
  flaggedQuestions: FlaggedQuestionResponse[];
  page: number;
  size: number;
  loading: boolean;
  expandedQuestionId: number | null;
  explanations: Record<number, Explanation>;
  tips: Record<number, Tip[]>;
  showAnswer: Record<number, boolean>;
  showExplanation: Record<number, boolean>;
  showTips: Record<number, boolean>;
  hasMore: boolean;

  fetchFlaggedQuestions: (page?: number) => Promise<void>;
  setExpandedQuestion: (id: number | null) => void;
  removeFlag: (questionId: number) => Promise<void>;
  fetchExplanation: (questionId: number) => Promise<void>;
  fetchTips: (questionId: number) => Promise<void>;
  toggleShowAnswer: (questionId: number) => void;
  toggleShowExplanation: (questionId: number) => void;
  toggleShowTips: (questionId: number) => void;
  reset: () => void;
}

const DEFAULT_SIZE = 20;

const initialState = {
  flaggedQuestions: [] as FlaggedQuestionResponse[],
  page: 0,
  size: DEFAULT_SIZE,
  loading: false,
  expandedQuestionId: null as number | null,
  explanations: {} as Record<number, Explanation>,
  tips: {} as Record<number, Tip[]>,
  showAnswer: {} as Record<number, boolean>,
  showExplanation: {} as Record<number, boolean>,
  showTips: {} as Record<number, boolean>,
  hasMore: true,
};

export const useFlaggedQuestionsStore = create<FlaggedQuestionsState>()(
  (set, get) => ({
    ...initialState,

    fetchFlaggedQuestions: async (page?: number) => {
      const currentPage = page ?? get().page;
      set({ loading: true });

      try {
        const data = await fetchFlaggedQuestionsList(currentPage, get().size);
        const content = Array.isArray(data.content) ? data.content : [];

        set({
          flaggedQuestions: content,
          page: currentPage,
          loading: false,
          hasMore: content.length >= get().size,
        });
      } catch (error) {
        if (__DEV__) {
          console.error("[FlaggedQuestionsStore] fetchFlaggedQuestions error:", error);
        }
        set({ flaggedQuestions: [], loading: false });
      }
    },

    setExpandedQuestion: (id) => {
      set({ expandedQuestionId: id });
    },

    removeFlag: async (questionId) => {
      const previousList = get().flaggedQuestions;

      // Optimistic update
      set({
        flaggedQuestions: previousList.filter(
          (fq) => fq.question.id !== questionId,
        ),
      });

      try {
        await removeFlagFromQuestion(questionId);
      } catch (error) {
        // Rollback
        set({ flaggedQuestions: previousList });
        throw error;
      }
    },

    fetchExplanation: async (questionId) => {
      if (get().explanations[questionId]) return;

      try {
        const explanation = await fetchQuestionExplanation(questionId);
        if (explanation) {
          set({
            explanations: { ...get().explanations, [questionId]: explanation },
          });
        }
      } catch (error) {
        if (__DEV__) {
          console.error("[FlaggedQuestionsStore] fetchExplanation error:", error);
        }
      }
    },

    fetchTips: async (questionId) => {
      if (get().tips[questionId]) return;

      try {
        const tipsData = await fetchQuestionTips(questionId);
        set({ tips: { ...get().tips, [questionId]: tipsData } });
      } catch (error) {
        if (__DEV__) {
          console.error("[FlaggedQuestionsStore] fetchTips error:", error);
        }
      }
    },

    toggleShowAnswer: (questionId) => {
      set({
        showAnswer: {
          ...get().showAnswer,
          [questionId]: !get().showAnswer[questionId],
        },
      });
    },

    toggleShowExplanation: (questionId) => {
      const current = get().showExplanation[questionId] ?? false;
      const next = !current;

      set({
        showExplanation: {
          ...get().showExplanation,
          [questionId]: next,
        },
      });

      if (next) {
        get().fetchExplanation(questionId);
      }
    },

    toggleShowTips: (questionId) => {
      const current = get().showTips[questionId] ?? false;
      const next = !current;

      set({
        showTips: {
          ...get().showTips,
          [questionId]: next,
        },
      });

      if (next) {
        get().fetchTips(questionId);
      }
    },

    reset: () => {
      set({ ...initialState });
    },
  }),
);
