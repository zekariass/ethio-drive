import type { CategoryResponse } from "@/types/category";

export interface CategoryStats {
  totalQuestions: number;
  attemptedQuestions: number;
  /** 0..1 share of questions attempted. */
  progress: number;
  /** 0..100 accuracy, or undefined when the backend sent none. */
  accuracy: number | undefined;
}

/**
 * Resolves progress numbers for a category using the same fallback chain as
 * the web app (nested userProgress → userStats → flat fields).
 */
export function getCategoryStats(category: CategoryResponse): CategoryStats {
  const totalQuestions =
    category.userProgress?.totalQuestions ??
    category.userStats?.totalQuestions ??
    category.totalQuestions ??
    category.questionCount ??
    0;
  const attemptedQuestions =
    category.userProgress?.attemptedQuestions ??
    category.userStats?.attemptedQuestions ??
    category.completedQuestions ??
    0;

  const progress = totalQuestions > 0 ? Math.min(1, attemptedQuestions / totalQuestions) : 0;

  const accuracy =
    category.userProgress?.accuracyRate !== undefined
      ? Math.round(category.userProgress.accuracyRate * 100)
      : category.userStats?.accuracyRate !== undefined
        ? Math.round(category.userStats.accuracyRate * 100)
        : category.accuracy !== undefined
          ? Math.round(category.accuracy)
          : undefined;

  return { totalQuestions, attemptedQuestions, progress, accuracy };
}
