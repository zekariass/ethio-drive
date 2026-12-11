import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  initRevisionSession,
  submitRevisionAnswer,
  completeRevisionSession,
  fetchSessionQuestions,
  fetchQuestionExplanation,
  fetchQuestionTips,
} from "@/api/revision";
import {
  normalizeQuestion,
  extractAnswersFromQuestions,
  mergeQuestionsById,
} from "@/utils/question-helpers";
import type {
  RevisionSession,
  RevisionSessionMeta,
  RevisionSessionSummary,
  PaginationMeta,
  Question,
  RevisionAnswer,
  Explanation,
  Tip,
  RevisionSessionGetRequest,
  SubmitAnswerRequest,
  SubmitAnswerResponse,
  RevisionSessionGetResponse,
} from "@/types/revision";

// ── State shape ─────────────────────────────────────────────────────────

interface RevisionState {
  currentSession: RevisionSession | null;
  questions: Question[];
  currentIndex: number;
  activeCategoryId: number | null;
  activeLicenceCategoryId: number | null;
  categoryName: string;
  allQuestionsAttempted: boolean;
  sessions: RevisionSessionMeta[];
  sessionPagination: PaginationMeta | null;
  loadedSessionPages: number[];
  questionCountPerCategory: Record<number, number | null>;
  answers: Record<number, RevisionAnswer>;
  explanations: Record<number, Explanation>;
  tips: Record<number, Tip[]>;
  viewedExplanation: Record<number, boolean>;
  viewedTip: Record<number, boolean>;
  timers: Record<number, number>;
  questionStartTimes: Record<number, number>;
  flaggedQuestions: Record<number, boolean>;
  selectedSessionId: string | null;
  selectedSessionSummary: RevisionSessionSummary | null;
  selectedSessionQuestions: Question[];
  selectedSessionPagination: PaginationMeta | null;
  isLoading: boolean;
  error: string | null;
}

interface RevisionActions {
  initializeSession: (req: RevisionSessionGetRequest) => Promise<RevisionSessionGetResponse>;
  restartCurrentSession: () => Promise<RevisionSessionGetResponse>;
  setCurrentIndex: (index: number) => void;
  loadAdjacentQuestions: (direction: "next" | "previous") => Promise<boolean>;
  submitAnswer: (
    sessionId: string,
    request: SubmitAnswerRequest,
  ) => Promise<SubmitAnswerResponse>;
  fetchExplanation: (questionId: number) => Promise<Explanation | null>;
  fetchTips: (questionId: number) => Promise<Tip[]>;
  prefetchQuestionContext: (questionIds: number[]) => void;
  startQuestionTimer: (questionId: number) => void;
  setQuestionElapsedSeconds: (questionId: number, seconds: number) => void;
  markExplanationViewed: (questionId: number) => void;
  markTipViewed: (questionId: number) => void;
  setQuestionFlagged: (questionId: number, isFlagged: boolean) => void;
  completeSession: (sessionId: string) => Promise<void>;
  openCompletedSession: (sessionId: string) => Promise<void>;
  loadCompletedSessionPage: (direction: "next" | "previous") => Promise<boolean>;
  resetSession: () => void;
}

type RevisionStore = RevisionState & RevisionActions;

// ── Defaults ────────────────────────────────────────────────────────────

const defaultState: RevisionState = {
  currentSession: null,
  questions: [],
  currentIndex: 0,
  activeCategoryId: null,
  activeLicenceCategoryId: null,
  categoryName: "",
  allQuestionsAttempted: false,
  sessions: [],
  sessionPagination: null,
  loadedSessionPages: [],
  questionCountPerCategory: {},
  answers: {},
  explanations: {},
  tips: {},
  viewedExplanation: {},
  viewedTip: {},
  timers: {},
  questionStartTimes: {},
  flaggedQuestions: {},
  selectedSessionId: null,
  selectedSessionSummary: null,
  selectedSessionQuestions: [],
  selectedSessionPagination: null,
  isLoading: false,
  error: null,
};

// ── Store ───────────────────────────────────────────────────────────────

export const useRevisionStore = create<RevisionStore>()(
  persist(
    (set, get) => ({
      ...defaultState,

      // ── initializeSession ───────────────────────────────────────────
      initializeSession: async (req) => {
        set({
          isLoading: true,
          error: null,
          activeCategoryId: req.categoryId,
          activeLicenceCategoryId: req.licenceCategoryId,
        });

        try {
          const data = await initRevisionSession(req);

          const normalized = data.questions
            .map(normalizeQuestion)
            .sort((a, b) => a.id - b.id);

          const existingAnswers = extractAnswersFromQuestions(normalized);

          let initialIndex = 0;
          if (data.allQuestionsAttempted) {
            initialIndex = 0;
          } else if (data.lastQuestionAttemptedId != null) {
            const idx = normalized.findIndex(
              (q) => q.id === data.lastQuestionAttemptedId,
            );
            initialIndex =
              idx >= 0
                ? Math.min(idx + 1, normalized.length - 1)
                : 0;
          }

          const session: RevisionSession = {
            id: data.sessionId,
            categoryId: req.categoryId,
            questionCount: normalized.length,
            categoryName: data.categoryName,
            allQuestionsAttempted: data.allQuestionsAttempted,
            status: data.allQuestionsAttempted ? "COMPLETED" : "IN_PROGRESS",
            startedAt: new Date().toISOString(),
            currentQuestionIndex: initialIndex,
          };

          const initialStartTimes: Record<number, number> = {};
          if (normalized[initialIndex]) {
            initialStartTimes[normalized[initialIndex].id] = Date.now();
          }

          set({
            currentSession: session,
            questions: normalized,
            currentIndex: initialIndex,
            categoryName: data.categoryName,
            allQuestionsAttempted: data.allQuestionsAttempted,
            sessions: data.sessions ?? [],
            answers: existingAnswers,
            explanations: {},
            tips: {},
            viewedExplanation: {},
            viewedTip: {},
            timers: {},
            questionStartTimes: initialStartTimes,
            flaggedQuestions: {},
            isLoading: false,
            error: null,
            questionCountPerCategory: {
              ...get().questionCountPerCategory,
              [req.categoryId]: normalized.length,
            },
          });

          return data;
        } catch (e: unknown) {
          const msg =
            e instanceof Error ? e.message : "Failed to initialize session";
          set({ isLoading: false, error: msg });
          throw e;
        }
      },

      // ── restartCurrentSession ───────────────────────────────────────
      restartCurrentSession: async () => {
        const { activeCategoryId, activeLicenceCategoryId } = get();
        if (!activeCategoryId || !activeLicenceCategoryId) {
          throw new Error("No active category to restart");
        }
        return get().initializeSession({
          categoryId: activeCategoryId,
          licenceCategoryId: activeLicenceCategoryId,
          restart: true,
        });
      },

      // ── setCurrentIndex ─────────────────────────────────────────────
      setCurrentIndex: (index) => {
        const { questions, questionStartTimes } = get();
        const clamped = Math.max(0, Math.min(index, questions.length - 1));
        const targetQ = questions[clamped];
        const newStartTimes = { ...questionStartTimes };
        if (targetQ && !newStartTimes[targetQ.id]) {
          newStartTimes[targetQ.id] = Date.now();
        }
        set({ currentIndex: clamped, questionStartTimes: newStartTimes });
      },

      // ── loadAdjacentQuestions ───────────────────────────────────────
      loadAdjacentQuestions: async (direction) => {
        const { currentSession, sessionPagination, loadedSessionPages, questions, currentIndex } =
          get();

        if (!currentSession || !sessionPagination) return false;

        const canLoad =
          direction === "next"
            ? sessionPagination.hasNext
            : sessionPagination.hasPrevious;
        if (!canLoad) return false;

        const targetPage =
          direction === "next"
            ? sessionPagination.currentPage + 1
            : sessionPagination.currentPage - 1;

        if (targetPage < 1) return false;
        if (loadedSessionPages.includes(targetPage)) return true;

        try {
          const data = await fetchSessionQuestions(
            currentSession.id,
            targetPage,
            sessionPagination.pageSize,
          );

          const incoming = data.questions.map(normalizeQuestion);
          const merged = mergeQuestionsById(questions, incoming);
          const incomingAnswers = extractAnswersFromQuestions(incoming);

          const currentQId = questions[currentIndex]?.id;
          const newIndex = currentQId
            ? merged.findIndex((q) => q.id === currentQId)
            : currentIndex;

          set({
            questions: merged,
            currentIndex: newIndex >= 0 ? newIndex : currentIndex,
            answers: { ...get().answers, ...incomingAnswers },
            sessionPagination: data.pagination ?? sessionPagination,
            loadedSessionPages: [...loadedSessionPages, targetPage],
          });

          return true;
        } catch {
          return false;
        }
      },

      // ── submitAnswer ────────────────────────────────────────────────
      submitAnswer: async (sessionId, request) => {
        const response = await submitRevisionAnswer(sessionId, request);

        const { questions, answers, timers } = get();
        const updatedAnswers = {
          ...answers,
          [request.questionId]: {
            selectedOptionId: response.selectedOptionId,
            isCorrect: response.isCorrect,
            correctOptionId: response.correctOptionId,
            pointsEarned: response.points?.totalPoints,
          },
        };

        const updatedTimers = {
          ...timers,
          [request.questionId]: request.timeTakenSeconds,
        };

        const updatedQuestions = questions.map((q) =>
          q.id === request.questionId
            ? {
                ...q,
                userAnswerCorrect: response.isCorrect,
                pointsEarned: response.points?.totalPoints,
              }
            : q,
        );

        set({
          answers: updatedAnswers,
          timers: updatedTimers,
          questions: updatedQuestions,
        });

        return response;
      },

      // ── fetchExplanation ────────────────────────────────────────────
      fetchExplanation: async (questionId) => {
        const cached = get().explanations[questionId];
        if (cached) return cached;

        const explanation = await fetchQuestionExplanation(questionId);
        if (explanation) {
          set({
            explanations: { ...get().explanations, [questionId]: explanation },
          });
        }
        return explanation;
      },

      // ── fetchTips ───────────────────────────────────────────────────
      fetchTips: async (questionId) => {
        const cached = get().tips[questionId];
        if (cached) return cached;

        const tipsData = await fetchQuestionTips(questionId);
        set({ tips: { ...get().tips, [questionId]: tipsData } });
        return tipsData;
      },

      // ── prefetchQuestionContext ─────────────────────────────────────
      prefetchQuestionContext: (questionIds) => {
        const { fetchExplanation: fe, fetchTips: ft } = get();
        questionIds.forEach((id) => {
          Promise.all([fe(id), ft(id)]).catch(() => {});
        });
      },

      // ── Timer helpers ───────────────────────────────────────────────
      startQuestionTimer: (questionId) => {
        const { questionStartTimes } = get();
        if (questionStartTimes[questionId]) return;
        set({
          questionStartTimes: {
            ...questionStartTimes,
            [questionId]: Date.now(),
          },
        });
      },

      setQuestionElapsedSeconds: (questionId, seconds) => {
        set({ timers: { ...get().timers, [questionId]: seconds } });
      },

      // ── Viewed markers ─────────────────────────────────────────────
      markExplanationViewed: (questionId) => {
        set({
          viewedExplanation: {
            ...get().viewedExplanation,
            [questionId]: true,
          },
        });
      },

      markTipViewed: (questionId) => {
        set({
          viewedTip: { ...get().viewedTip, [questionId]: true },
        });
      },

      // ── Flag ────────────────────────────────────────────────────────
      setQuestionFlagged: (questionId, isFlagged) => {
        set({
          flaggedQuestions: {
            ...get().flaggedQuestions,
            [questionId]: isFlagged,
          },
        });
      },

      // ── completeSession ─────────────────────────────────────────────
      completeSession: async (sessionId) => {
        await completeRevisionSession(sessionId);
        set((s) => ({
          currentSession: s.currentSession
            ? { ...s.currentSession, status: "COMPLETED" as const }
            : null,
        }));
      },

      // ── openCompletedSession ────────────────────────────────────────
      openCompletedSession: async (sessionId) => {
        set({ isLoading: true, error: null });
        try {
          const data = await fetchSessionQuestions(sessionId, 1, 10);
          const normalized = data.questions.map(normalizeQuestion);

          set({
            selectedSessionId: sessionId,
            selectedSessionSummary: data.summary ?? null,
            selectedSessionQuestions: normalized,
            selectedSessionPagination: data.pagination ?? null,
            isLoading: false,
          });
        } catch (e: unknown) {
          const msg =
            e instanceof Error ? e.message : "Failed to load session";
          set({ isLoading: false, error: msg });
        }
      },

      // ── loadCompletedSessionPage ────────────────────────────────────
      loadCompletedSessionPage: async (direction) => {
        const { selectedSessionId, selectedSessionPagination, selectedSessionQuestions } =
          get();

        if (!selectedSessionId || !selectedSessionPagination) return false;

        const canLoad =
          direction === "next"
            ? selectedSessionPagination.hasNext
            : selectedSessionPagination.hasPrevious;
        if (!canLoad) return false;

        const targetPage =
          direction === "next"
            ? selectedSessionPagination.currentPage + 1
            : selectedSessionPagination.currentPage - 1;

        if (targetPage < 1) return false;

        try {
          const data = await fetchSessionQuestions(
            selectedSessionId,
            targetPage,
            selectedSessionPagination.pageSize,
          );

          const incoming = data.questions.map(normalizeQuestion);
          const merged = mergeQuestionsById(
            selectedSessionQuestions,
            incoming,
          );

          set({
            selectedSessionQuestions: merged,
            selectedSessionPagination: data.pagination ?? selectedSessionPagination,
            selectedSessionSummary: data.summary ?? get().selectedSessionSummary,
          });

          return true;
        } catch {
          return false;
        }
      },

      // ── resetSession ────────────────────────────────────────────────
      resetSession: () => {
        const { questionCountPerCategory } = get();
        set({ ...defaultState, questionCountPerCategory });
      },
    }),
    {
      name: "revision-store",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        questionCountPerCategory: state.questionCountPerCategory,
      }),
    },
  ),
);
