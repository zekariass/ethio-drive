import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { MockResult, MockSession } from '@/lib/api/learn';

/**
 * The running online mock test (CONTRACT §5/§7). Kept in sessionStorage so a refresh resumes the
 * same session with its answers, flags-for-review and position. The server holds the drawn questions too
 * (`GET /mock-tests/{id}`), so a lost tab can still resume.
 */
interface MockRunState {
  session: MockSession | null;
  answers: Record<number, number>;
  flags: Record<number, boolean>;
  index: number;
  /** The last graded result, handed from the runner to the results page. */
  lastResult: MockResult | null;
  begin: (session: MockSession) => void;
  answer: (questionId: number, optionId: number) => void;
  toggleFlag: (questionId: number) => void;
  setIndex: (index: number) => void;
  finish: (result: MockResult) => void;
  clear: () => void;
}

export const useMockTestStore = create<MockRunState>()(
  persist(
    (set, get) => ({
      session: null,
      answers: {},
      flags: {},
      index: 0,
      lastResult: null,
      begin: (session) => {
        const current = get().session;
        if (current?.sessionId === session.sessionId) {
          // Same session (resume): keep answers, refresh questions.
          set({ session: { ...current, ...session, questions: session.questions ?? current.questions } });
          return;
        }
        set({ session, answers: {}, flags: {}, index: 0 });
      },
      answer: (questionId, optionId) => set({ answers: { ...get().answers, [questionId]: optionId } }),
      toggleFlag: (questionId) => {
        const flags = { ...get().flags };
        if (flags[questionId]) delete flags[questionId];
        else flags[questionId] = true;
        set({ flags });
      },
      setIndex: (index) => set({ index }),
      finish: (result) => set({ session: null, answers: {}, flags: {}, index: 0, lastResult: result }),
      clear: () => set({ session: null, answers: {}, flags: {}, index: 0 }),
    }),
    {
      name: 'zd-mock-run',
      storage: createJSONStorage(() => sessionStorage),
    },
  ),
);
