/**
 * Content pack JSON (CONTRACT §4). Every text field is already resolved to the
 * pack language (with an Amharic fallback on the server side).
 */
export interface PackSettings {
  maxOptions: number;
  freeMockTests: number;
}

export interface PackLicenceCategory {
  id: number;
  code: string;
  name: string;
  description: string;
  sort: number;
  isDefault: boolean;
}

export interface PackTopic {
  id: number;
  code: string;
  parentId: number | null;
  name: string;
  description: string;
  icon: string | null;
  sort: number;
  isFree: boolean;
  licenceCategoryIds: number[];
}

export interface PackBook {
  id: number;
  code: string;
  number: string;
  title: string;
  sort: number;
  isFree: boolean;
  licenceCategoryIds: number[];
}

export interface PackSection {
  id: number;
  bookId: number;
  parentId: number | null;
  number: string;
  title: string;
  bodyMd: string;
  sort: number;
  /** Already resolved, including inheritance from the book. */
  isFree: boolean;
  licenceCategoryIds: number[];
}

export type QuestionType = "SINGLE_CHOICE" | "TRUE_FALSE";

export interface PackQuestion {
  id: number;
  code: string;
  topicId: number;
  type: QuestionType;
  difficulty: number;
  shuffleOptions: boolean;
  mediaKey: string | null;
  text: string;
  explanation: string;
  sectionIds: number[];
  isFree: boolean;
}

export interface PackOption {
  id: number;
  questionId: number;
  position: number;
  text: string;
  isCorrect: boolean;
  mediaKey: string | null;
}

export interface PackTrafficSignCategory {
  id: number;
  code: string;
  name: string;
  description: string;
  sort: number;
  mediaKey: string | null;
}

export interface PackTrafficSign {
  id: number;
  categoryId: number;
  code: string;
  name: string;
  description: string;
  mediaKey: string | null;
  sectionId: number | null;
  sort: number;
}

export interface PackMockTestConfig {
  id: number;
  licenceCategoryId: number;
  totalQuestions: number;
  durationMinutes: number;
  /** Count of correct answers needed to pass (CONTRACT §5 grading). */
  passMark: number;
  /** level-1 topic id → weight. Empty = weight by eligible question count. */
  topicWeights: Record<string, number>;
  avoidRecentSessions: number;
}

export interface ContentPack {
  formatVersion: number;
  version: number;
  lang: string;
  generatedAt: string;
  settings: PackSettings;
  licenceCategories: PackLicenceCategory[];
  topics: PackTopic[];
  books: PackBook[];
  sections: PackSection[];
  questions: PackQuestion[];
  options: PackOption[];
  trafficSignCategories: PackTrafficSignCategory[];
  trafficSigns: PackTrafficSign[];
  mockTestConfigs: PackMockTestConfig[];
}

/** GET /api/v1/content/manifest?lang= (CONTRACT §4). */
export interface ContentManifest {
  version: number;
  lang: string;
  packUrl: string;
  sha256: string;
  size: number;
  mediaBaseUrl: string;
  media: { key: string; sha256: string; size: number }[];
  minAppVersion?: string;
}

export const SUPPORTED_PACK_FORMAT = 1;
