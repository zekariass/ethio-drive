import type { NavigatorScreenParams } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { SubmitMockTestAnswersResponse } from "@/types/mock-test";
import type { TrafficSignDetailParams } from "@/types/traffic-signs";
import type { LicenceTabName } from "./tabGates";

/*
 * Navigation map (M-1):
 *
 * RootStack
 * ├─ Tabs (MainTabs)
 * │   ├─ Home      → HomeScreen
 * │   ├─ Learn     → LibraryScreen (offline book library, M-2)
 * │   ├─ Practice  → PracticeHomeScreen (offline topics + modes, M-2)
 * │   ├─ Mock      → MockStartScreen (offline draw, M-2)
 * │   └─ Profile   → ProfileScreen (Settings, Help, Share, About, Downloads)
 * └─ every pushed screen below (full-screen, no tab bar)
 *
 * `navigation.navigate("<RootRoute>")` works from any screen because
 * navigate bubbles up to the root stack.
 * Opening Learn, Practice or Mock from the tab bar or a Home tile goes through ChooseLicence
 * (see `./tabGates`); links that continue something already chosen go straight to the tab.
 * To switch tab use `navigation.navigate("Tabs", { screen: "Practice" })`
 * or the helpers in `./helpers`.
 */

export type CategoriesParams = {
  licenceCategoryId?: number;
  parentId?: number | null;
  parentName?: string;
};

export type PracticeHistoryParams = {
  categoryId: number;
  licenceCategoryId: number;
};

export type MockTestScreenParams = {
  jurisdictionId: number;
  licenceCategoryId: number;
};

export type MockTestResultsParams = {
  testId: number;
  results?: SubmitMockTestAnswersResponse;
};

export type MainTabParamList = {
  Home: undefined;
  Learn: undefined;
  Practice: CategoriesParams | undefined;
  Mock: undefined;
  Profile: undefined;
};

export type MainTabName = keyof MainTabParamList;

export type RootStackParamList = {
  Tabs: NavigatorScreenParams<MainTabParamList> | undefined;
  /** Licence category grid; `next` is the tab it opens after the choice (none: just go back). */
  ChooseLicence: { next?: LicenceTabName } | undefined;

  // ── Learn (offline, content.db) ─────────────────────────────────────
  /** Book library (also the Learn tab). */
  Library: undefined;
  /** A chapter's section tree with progress and lock badges. */
  BookToc: { bookId: number };
  /** Reader for one section; next/previous walk the global reading order. */
  SectionReader: { sectionId: number };
  ContentSearch: { query?: string } | undefined;
  Bookmarks: undefined;

  // ── Traffic signs (offline) ─────────────────────────────────────────
  SignCategories: undefined;
  SignList: { categoryId: number };
  SignDetail: { signId: number };

  // ── Practice (offline, graded on device) ────────────────────────────
  /** Level-2 topics of a level-1 topic. */
  PracticeTopics: { parentId: number };
  PracticeSession: { sessionId: string };
  PracticeSummary: { sessionId: string };

  // ── Mock test (offline, CONTRACT §5 draw) ───────────────────────────
  MockTest: { sessionId: string };
  /** Review answers before submitting. */
  MockReview: { sessionId: string };
  MockResults: { sessionId: string };
  MockHistory: undefined;
  /** Answer-by-answer review of a completed test. */
  MockAnswers: { sessionId: string; index?: number };

  // ── Offline / content ───────────────────────────────────────────────
  Downloads: undefined;
  /** Dev-only diagnostics (pack, lease, outbox, sync). */
  OfflineDiagnostics: undefined;

  // ── Legacy server-driven routes (M-1). No longer registered by RootStack
  //    (M-2 moved these features to local data); kept so the old files compile.
  /** @deprecated use Library */
  ReadingMaterialScreen: undefined;
  /** @deprecated use SectionReader */
  BookReaderScreen: { bookId: string; sectionIndex?: number };
  /** @deprecated use SignCategories */
  TrafficSignCategoriesScreen: undefined;
  /** @deprecated use SignDetail */
  TrafficSignDetailScreen: TrafficSignDetailParams;
  /** @deprecated use Tabs › Practice */
  Categories: CategoriesParams | undefined;
  /** @deprecated use PracticeSession */
  QuestionScreen: undefined;
  /** @deprecated */
  PracticeHistoryScreen: PracticeHistoryParams;
  /** @deprecated use the "flagged" practice mode */
  FlaggedQuestionsScreen: undefined;
  MissingLicenceCategory: undefined;
  /** @deprecated use Tabs › Mock */
  MockTestStartScreen: undefined;
  /** @deprecated use MockTest */
  MockTestScreen: MockTestScreenParams;
  /** @deprecated use MockResults */
  MockTestResultsScreen: MockTestResultsParams;
  /** @deprecated use MockHistory */
  MockTestHistoryScreen: undefined;

  // Billing
  PaywallScreen:
    | {
        fromCategories?: CategoriesParams;
        verifyOnly?: boolean;
        /** Payment to poll: an ArifPay return (deep link) or one opened from the Home payment banner. */
        ref?: string;
        /** `ref` is a pay-and-verify payment. */
        manual?: boolean;
      }
    | undefined;

  // Profile area
  Settings: undefined;
  HelpScreen: undefined;
  SupportMessages: undefined;
  /** "Report a problem", optionally about one question; `page` says where it was opened. */
  ReportProblem: { questionId?: number; page?: string } | undefined;
  InfoScreen: undefined;
  PrivacyPolicy: undefined;
  TermsAndConditions: undefined;
  AccountDeletion: undefined;
  Acknowledgements: undefined;
  ChangePassword: undefined;

  // Auth
  /** required: guest access is off, so there is no close / guest option. */
  SignInScreen: { required?: boolean } | undefined;
  SignUpScreen: undefined;
  EmailSignUpScreen: undefined;
  AccountUpgradeScreen: undefined;
  EmailUpgradeScreen: undefined;
  ForgotPasswordScreen: undefined;
  PhoneInputScreen: undefined;
  EmailInputScreen: undefined;
  /** The 6-digit code screen: SMS code (phone) or emailed code. */
  OtpVerificationScreen:
    | { channel?: "phone"; phoneNumber: string }
    | { channel: "email"; email: string; resendCooldownSeconds?: number };
};

export type RootRouteName = keyof RootStackParamList;

/** Navigation prop usable from any screen (tabs or stack). */
export type AppNavigation = NativeStackNavigationProp<RootStackParamList>;
