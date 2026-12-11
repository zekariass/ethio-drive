// ── Config ────────────────────────────────────────────────────────────────

export interface MockTestConfigResponse {
  id: number;
  jurisdictionId: number;
  licenceCategoryId: number;
  totalQuestions: number;
  durationMinutes: number;
  passPercentage: number;
  passMark: number;
  freeMockTests: number;
  mockTestsTaken: number;
}

// ── Question data received when starting a test ───────────────────────────

export interface MockTestAssetInfo {
  url: string;
  alt: string;
  order: number;
  type: string;
  caption: string;
}

export interface MockTestOptionInfo {
  id: number;
  text: string;
  translations: Record<string, any>;
  asset: MockTestAssetInfo | null;
  position: number;
  isCorrect?: boolean;
}

export interface MockTestQuestionDetail {
  questionId: number;
  order: number;
  questionText: string;
  translations: Record<string, any>;
  assets: MockTestAssetInfo[];
  categoryId: number;
  categoryName: string;
  options: MockTestOptionInfo[];
}

export interface MockTestJurisdictionInfo {
  id: number;
  code: string;
  name: string;
}

export interface MockTestLicenceCategoryInfo {
  id: number;
  code: string;
  name: string;
}

export interface GetMockTestQuestionsResponse {
  jurisdiction: MockTestJurisdictionInfo;
  licenceCategory: MockTestLicenceCategoryInfo;
  config: {
    totalQuestions: number;
    durationMinutes: number;
    passPercentage: number;
    passMark: number;
    freeMockTests: number;
    mockTestsTaken: number;
  };
  questions: MockTestQuestionDetail[];
}

// ── Answer (local, stored in Zustand during test) ─────────────────────────

export interface MockTestAnswer {
  questionId: number;
  selectedOptionId: number;
  timeTakenSeconds: number;
  answeredAt: number;
}

// ── Submit request / response ─────────────────────────────────────────────

export interface MockTestAnswerDetail {
  questionId: number;
  selectedOptionId: number;
  timeTakenSeconds: number;
}

export interface SubmitMockTestAnswersRequest {
  jurisdictionId: number;
  licenceCategoryId: number;
  timeTakenSeconds: number;
  answers: MockTestAnswerDetail[];
}

export interface MockTestCategoryBreakdown {
  categoryId: number;
  categoryName: string;
  totalQuestions: number;
  correctAnswers: number;
  incorrectAnswers: number;
  accuracyRate: number;
  translations?: Record<string, any>;
}

export interface MockTestQuestionResult {
  itemId: number;
  order: number;
  question: {
    id: number;
    question: string;
    categoryName: string;
    assets: MockTestAssetInfo[];
    translations?: Record<string, any>;
  };
  selectedOption: {
    id: number;
    text: string;
    isCorrect: boolean;
    asset?: MockTestAssetInfo | null;
    translations?: Record<string, any>;
  };
  correctOption: {
    id: number;
    text: string;
    isCorrect: boolean | null;
    asset?: MockTestAssetInfo | null;
    translations?: Record<string, any>;
  };
  explanation: {
    text: string;
    assets: MockTestAssetInfo[];
    translations?: Record<string, any>;
  };
  isCorrect: boolean;
}

export interface SubmitMockTestAnswersResponse {
  id: number;
  jurisdiction: MockTestJurisdictionInfo;
  status: string;
  totalQuestions: number;
  correctAnswers: number;
  incorrectAnswers: number;
  score: number;
  passingScore: number;
  passed: boolean;
  timeTakenSeconds: number;
  accuracyRate: number;
  startedAt: string;
  finishedAt: string;
  categoryBreakdown: MockTestCategoryBreakdown[];
  questions: MockTestQuestionResult[];
}

// ── History list ──────────────────────────────────────────────────────────

export interface MockTestSummaryResponse {
  id: number;
  jurisdiction: MockTestJurisdictionInfo;
  licenceCategory: MockTestLicenceCategoryInfo;
  status: string;
  totalQuestions: number;
  answeredQuestions: number;
  score: number;
  passingScore: number;
  passed: boolean;
  startedAt: string;
  finishedAt: string;
}

export interface MockTestListResponse {
  content: MockTestSummaryResponse[];
  page: {
    number: number;
    size: number;
    totalElements: number;
    totalPages: number;
  };
}

// ── In-progress test state (persisted in Zustand) ─────────────────────────

export interface MockTestState {
  questions: MockTestQuestionDetail[];
  answers: Record<number, MockTestAnswer>;
  currentQuestionIndex: number;
  startTime: number;
  endTime: number;
  timeRemaining: number;
  config: {
    totalQuestions: number;
    durationMinutes: number;
    passPercentage: number;
    passMark: number;
  };
  jurisdictionId: number;
  licenceCategoryId: number;
}
