import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type {
  MockTestState,
  MockTestAnswer,
  GetMockTestQuestionsResponse,
} from "@/types/mock-test";

interface MockTestStore {
  testState: MockTestState | null;

  initializeTest: (
    data: GetMockTestQuestionsResponse,
    jurisdictionId: number,
    licenceCategoryId: number,
  ) => void;
  updateAnswer: (questionId: number, optionId: number) => void;
  setCurrentQuestion: (index: number) => void;
  updateTimeRemaining: (seconds: number) => void;
  clearTest: () => void;

  getAnsweredCount: () => number;
  getProgress: () => number;
  isQuestionAnswered: (questionId: number) => boolean;
}

export const useMockTestStore = create<MockTestStore>()(
  persist(
    (set, get) => ({
      testState: null,

      initializeTest: (data, jurisdictionId, licenceCategoryId) => {
        const startTime = Date.now();
        const endTime = startTime + data.config.durationMinutes * 60 * 1000;
        const timeRemaining = data.config.durationMinutes * 60;

        set({
          testState: {
            questions: data.questions,
            answers: {},
            currentQuestionIndex: 0,
            startTime,
            endTime,
            timeRemaining,
            config: {
              totalQuestions: data.config.totalQuestions,
              durationMinutes: data.config.durationMinutes,
              passPercentage: data.config.passPercentage,
              passMark: data.config.passMark,
            },
            jurisdictionId,
            licenceCategoryId,
          },
        });
      },

      updateAnswer: (questionId, optionId) => {
        const { testState } = get();
        if (!testState) return;

        const existing = testState.answers[questionId];
        const now = Date.now();
        const timeTakenSeconds = existing
          ? Math.floor((now - existing.answeredAt) / 1000)
          : 0;

        const answer: MockTestAnswer = {
          questionId,
          selectedOptionId: optionId,
          timeTakenSeconds,
          answeredAt: now,
        };

        set({
          testState: {
            ...testState,
            answers: {
              ...testState.answers,
              [questionId]: answer,
            },
          },
        });
      },

      setCurrentQuestion: (index) => {
        const { testState } = get();
        if (!testState) return;

        const clamped = Math.max(
          0,
          Math.min(index, (testState.questions?.length ?? 1) - 1),
        );
        set({
          testState: {
            ...testState,
            currentQuestionIndex: clamped,
          },
        });
      },

      updateTimeRemaining: (seconds) => {
        const { testState } = get();
        if (!testState) return;

        set({
          testState: {
            ...testState,
            timeRemaining: seconds,
          },
        });
      },

      clearTest: () => {
        set({ testState: null });
      },

      getAnsweredCount: () => {
        const { testState } = get();
        if (!testState) return 0;
        return Object.keys(testState.answers).length;
      },

      getProgress: () => {
        const { testState } = get();
        if (!testState || !testState.questions?.length) return 0;
        return (
          (Object.keys(testState.answers).length /
            testState.questions.length) *
          100
        );
      },

      isQuestionAnswered: (questionId) => {
        const { testState } = get();
        if (!testState) return false;
        return !!testState.answers[questionId];
      },
    }),
    {
      name: "mock-test-storage",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ testState: state.testState }),
    },
  ),
);
