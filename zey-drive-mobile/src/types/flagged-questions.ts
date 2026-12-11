import type { QuestionAsset, QuestionOption, TranslationMap } from "./revision";

export interface FlaggedQuestionInfo {
  id: number;
  question: string;
  text?: string;
  categoryId: number;
  categoryName: string;
  translations?: TranslationMap;
  assets: QuestionAsset[];
  options: QuestionOption[];
}

export interface UserAttemptInfo {
  isCorrect: boolean;
  lastAttemptedAt: string;
}

export interface FlaggedQuestionResponse {
  id: number;
  question: FlaggedQuestionInfo;
  userAttempt: UserAttemptInfo | null;
  flaggedAt: string;
}
