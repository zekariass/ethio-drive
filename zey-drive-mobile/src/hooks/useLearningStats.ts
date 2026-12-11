import {
  META,
  computeReadiness,
  contentRepo,
  getMetaNumber,
  useActiveLicenceCategory,
  useLocalQuery,
  useOfflineStore,
  userRepo,
} from "@/offline";

/**
 * Learner progress shown on Home (readiness ring, streak, daily goal, sync),
 * computed from the local databases (M-2). Null = not known yet; the UI shows
 * "–" and never invents numbers.
 *  - readiness: weighted accuracy over level-1 topics (`computeReadiness`)
 *  - streakDays / todayAnswered: local calendar days with ≥1 attempt
 *  - lastSyncedAt / syncing: the outbox sync
 *  - readingResume: the most recently read section
 */
export interface ReadingResume {
  sectionId: number;
  number: string;
  title: string;
  bookTitle: string;
  progress: number;
}

export interface LearningStats {
  readiness: number | null;
  streakDays: number | null;
  todayAnswered: number | null;
  dailyGoal: number;
  lastSyncedAt: number | null;
  syncing: boolean;
  readingResume: ReadingResume | null;
  loading: boolean;
}

export const DAILY_GOAL_DEFAULT = 20;

interface LocalStats {
  readiness: number | null;
  streakDays: number;
  todayAnswered: number;
  dailyGoal: number;
  readingResume: ReadingResume | null;
}

async function loadStats(lcId: number | null): Promise<LocalStats> {
  const [readiness, activity, goal, last] = await Promise.all([
    computeReadiness(lcId),
    userRepo.getActivityStats(),
    getMetaNumber(META.dailyGoal),
    userRepo.getLastRead(),
  ]);
  let readingResume: ReadingResume | null = null;
  if (last) {
    const section = await contentRepo.getSection(last.sectionId);
    if (section) {
      readingResume = {
        sectionId: section.id,
        number: section.number,
        title: section.title,
        bookTitle: section.bookTitle,
        progress: last.progress,
      };
    }
  }
  return {
    readiness,
    streakDays: activity.streakDays,
    todayAnswered: activity.todayAnswered,
    dailyGoal: goal && goal > 0 ? goal : DAILY_GOAL_DEFAULT,
    readingResume,
  };
}

export function useLearningStats(): LearningStats {
  const { lcId } = useActiveLicenceCategory();
  const lastSyncedAt = useOfflineStore((s) => s.lastSyncedAt);
  const syncing = useOfflineStore((s) => s.syncing);
  const { data, loading } = useLocalQuery(() => loadStats(lcId), [lcId], ["attempts", "reading", "content", "mock"]);

  return {
    readiness: data?.readiness ?? null,
    streakDays: data ? data.streakDays : null,
    todayAnswered: data ? data.todayAnswered : null,
    dailyGoal: data?.dailyGoal ?? DAILY_GOAL_DEFAULT,
    lastSyncedAt,
    syncing,
    readingResume: data?.readingResume ?? null,
    loading,
  };
}
