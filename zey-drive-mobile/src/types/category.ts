/** Nested user progress stats (included when includeStats=true) */
export interface CategoryUserProgress {
  totalQuestions?: number;
  attemptedQuestions?: number;
  correctAnswers?: number;
  progressPercentage?: number;
  accuracyRate?: number;
}

/**
 * Category response from GET /api/v1/categories
 * The backend may nest progress under `userProgress` / `userStats`,
 * or expose flat fields depending on the endpoint version.
 */
export interface CategoryResponse {
  id: number;
  name: string;
  description: string | null;
  parentCategoryId: number | null;
  subcategories?: CategoryResponse[];
  /** Whether the category is locked (premium-only). Defaults to false if absent. */
  isLocked?: boolean;
  /** Whether the category has an incomplete revision session */
  hasIncompleteSession?: boolean;
  /** IDs of completed revision sessions for this category */
  completedSessionIds?: string[];

  /**
   * Translations keyed by language code, e.g.
   * `{ "am": { "name": "...", "description": "..." }, "ti": { ... } }`
   */
  translations?: Record<string, Record<string, unknown> | undefined> | null;

  // ── Nested progress (primary source) ────────────────────────────────
  userProgress?: CategoryUserProgress;
  userStats?: CategoryUserProgress;

  // ── Flat fallback fields (may or may not be present) ────────────────
  totalQuestions?: number;
  questionCount?: number;
  answeredQuestions?: number;
  completedQuestions?: number;
  correctAnswers?: number;
  progressPercentage?: number;
  accuracy?: number;
  [key: string]: unknown;
}

/** Request body for POST /v1/content/revision-sessions */
export interface StartRevisionSessionRequest {
  categoryId: number;
  licenceCategoryId: number;
  languageId: number;
}

/** Response from POST /v1/content/revision-sessions */
export interface RevisionSessionResponse {
  sessionId: string;
  categoryId: number;
  categoryName: string;
  licenceCategoryId: number;
  languageId: number;
  totalQuestions: number;
  answeredQuestions: number;
  createdAt: string;
}
