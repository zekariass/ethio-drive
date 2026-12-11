import { ENV } from "@/config/env";

export const QUERY_KEYS = {
  JURISDICTIONS: "jurisdictions",
  JURISDICTION_BY_ID: "jurisdiction",
  JURISDICTION_LANGUAGES: "jurisdictionLanguages",
  USER_LANGUAGES: "userLanguages",
  LICENCE_CATEGORIES: "licenceCategories",
  CATEGORIES: "categories",
  REVISION_SESSION: "revisionSession",
  SESSION_QUESTIONS: "sessionQuestions",
  QUESTION_EXPLANATION: "questionExplanation",
  QUESTION_TIPS: "questionTips",
  MOCK_TEST_CONFIG: "mockTestConfig",
  MOCK_TEST_HISTORY: "mockTestHistory",
  MOCK_TEST_RESULTS: "mockTestResults",
  FLAGGED_QUESTIONS: "flaggedQuestions",
  TRAFFIC_SIGN_CATEGORIES: "trafficSignCategories",
  TRAFFIC_SIGNS: "trafficSigns",
} as const;

// eslint-disable-next-line @typescript-eslint/no-var-requires
const appJson = require("../../app.json");
export const APP_VERSION: string = appJson?.expo?.version ?? "1.0.0";

// ── Brand & links ───────────────────────────────────────────────────────
export const APP_NAME = "Zey Drive";
export const APP_NAME_AM = "ዜይ ድራይቭ";
export const SUPPORT_EMAIL = "support@zeydrive.com";
export const WEBSITE_URL = "https://www.zeydrive.com";
export const IOS_STORE_URL = "https://apps.apple.com/app/id6770119178";
export const ANDROID_STORE_URL = "https://play.google.com/store/apps/details?id=com.ethiodrive.app";
