export type TranslationMap = Record<string, Record<string, unknown>>;

export interface QuestionAsset {
  url: string;
  alt?: string;
  order?: number;
  type?: string;
  caption?: string;
  contentType?: string;
}

export interface QuestionOption {
  id: number;
  text: string;
  translations?: TranslationMap;
  asset?: QuestionAsset;
  isCorrect?: boolean;
  displayOrder?: number;
  position?: number;
}

export interface RevisionQuestionAttempt {
  selectedOptionId: number;
  isCorrect: boolean;
  attemptCount?: number;
  pointsAwarded?: number;
}

export interface Question {
  id: number;
  text: string;
  question?: string;
  translations?: TranslationMap;
  assets?: QuestionAsset[];
  imageUrl?: string;
  categoryId: number;
  jurisdictionId: number;
  active: boolean;
  options: QuestionOption[];
  explanation?: Explanation;
  tips?: Tip[];
  tip?: Tip;
  currentSessionAttempt?: RevisionQuestionAttempt;
  isFlagged?: boolean;
  userAnswerCorrect?: boolean;
  pointsEarned?: number;
}

export interface Explanation {
  id: number;
  questionId?: number;
  text: string;
  translations?: TranslationMap;
  assets?: QuestionAsset[];
}

export interface Tip {
  id: number;
  questionId?: number;
  title?: string;
  body?: string;
  text?: string;
  translations?: TranslationMap;
  assets?: QuestionAsset[];
  order?: number;
  displayOrder?: number;
  active?: boolean;
}

export interface RevisionSession {
  id: string;
  sessionId?: string;
  categoryId: number;
  questionCount: number | null;
  categoryName?: string;
  allQuestionsAttempted?: boolean;
  status: "IN_PROGRESS" | "COMPLETED";
  startedAt: string;
  completedAt?: string;
  currentQuestionIndex: number;
}

export interface RevisionSessionMeta {
  sessionId: string;
  questionsCount?: number;
  isComplete: boolean;
  interrupted?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PaginationMeta {
  currentPage: number;
  pageSize: number;
  totalPages: number;
  totalElements: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

export interface RevisionSessionGetRequest {
  categoryId: number;
  licenceCategoryId: number;
  restart: boolean;
}

export interface RevisionSessionGetResponse {
  sessionId: string;
  categoryName: string;
  lastQuestionAttemptedId?: number;
  allQuestionsAttempted: boolean;
  questions: Question[];
  sessions: RevisionSessionMeta[];
}

export interface SubmitAnswerRequest {
  questionId: number;
  selectedOptionId: number;
  timeTakenSeconds: number;
  viewedExplanation: boolean;
  viewedTip: boolean;
}

export interface SubmitAnswerResponse {
  attemptId: number;
  questionId: number;
  selectedOptionId: number;
  correctOptionId: number;
  isCorrect: boolean;
  attemptCount: number;
  timeTakenSeconds: number;
  points: {
    basePoints: number;
    bonusPoints: number;
    penaltyPoints: number;
    totalPoints: number;
  };
  feedback?: {
    message?: string;
    canRetry?: boolean;
  };
}

export interface RevisionSessionQuestionsResponse {
  sessionId: string;
  categoryName: string;
  summary?: RevisionSessionSummary;
  questions: Question[];
  pagination?: PaginationMeta;
}

export interface RevisionSessionSummary {
  totalQuestions: number;
  correctlyAnswered: number;
  incorrectlyAnswered: number;
  isComplete: boolean;
}

/** Local-only (not from API) */
export interface RevisionAnswer {
  selectedOptionId: number;
  isCorrect: boolean;
  correctOptionId: number;
  pointsEarned?: number;
}
