import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { MainTabs } from "./MainTabs";
import type { RootStackParamList } from "./types";
import {
  SignInScreen,
  SignUpScreen,
  EmailSignUpScreen,
  AccountUpgradeScreen,
  EmailUpgradeScreen,
  ForgotPasswordScreen,
  PhoneInputScreen,
  EmailInputScreen,
  OtpVerificationScreen,
} from "@/screens/auth";
import { ChooseLicenceScreen } from "@/screens/licence";
import { MissingLicenceCategoryScreen } from "@/screens/question-bank";
import { LibraryScreen, BookTocScreen, SectionReaderScreen, ContentSearchScreen, BookmarksScreen } from "@/screens/learn";
import { SignCategoriesScreen, SignListScreen, SignDetailScreen } from "@/screens/signs";
import { PracticeTopicsScreen, PracticeSessionScreen, PracticeSummaryScreen } from "@/screens/practice";
import {
  MockTestRunScreen,
  MockReviewScreen,
  MockResultsScreen,
  MockHistoryScreen,
  MockAnswersScreen,
} from "@/screens/mock";
import { DownloadsScreen, OfflineDiagnosticsScreen } from "@/screens/offline";
import { PaywallScreen } from "@/screens/pricing";
import { SettingsScreen } from "@/screens/settings";
import { HelpScreen } from "@/screens/help/HelpScreen";
import { SupportMessagesScreen } from "@/screens/help/SupportMessagesScreen";
import { ReportProblemScreen } from "@/screens/help/ReportProblemScreen";
import {
  InfoScreen,
  AccountDeletionScreen,
  AcknowledgementsScreen,
  PrivacyPolicyScreen,
  TermsAndConditionsScreen,
} from "@/screens/info";
import { ChangePasswordScreen } from "@/screens/profile";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { useReduceMotion } from "@/hooks/useReduceMotion";

const Stack = createNativeStackNavigator<RootStackParamList>();

export interface RootStackProps {
  /** Guest access is off and nobody is signed in: open on the sign-in screen. */
  signInRequired?: boolean;
}

/** Root stack: the tab shell plus every pushed (full-screen) route. */
export function RootStack({ signInRequired = false }: RootStackProps = {}) {
  const { colors } = useResolvedTheme();
  const reduceMotion = useReduceMotion();

  return (
    <Stack.Navigator
      initialRouteName={signInRequired ? "SignInScreen" : "Tabs"}
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: reduceMotion ? "none" : "default",
      }}
    >
      <Stack.Screen name="Tabs" component={MainTabs} />
      <Stack.Screen name="ChooseLicence" component={ChooseLicenceScreen} />

      {/* Learn (offline) */}
      <Stack.Screen name="Library" component={LibraryScreen} />
      <Stack.Screen name="BookToc" component={BookTocScreen} />
      <Stack.Screen name="SectionReader" component={SectionReaderScreen} />
      <Stack.Screen name="ContentSearch" component={ContentSearchScreen} />
      <Stack.Screen name="Bookmarks" component={BookmarksScreen} />
      <Stack.Screen name="SignCategories" component={SignCategoriesScreen} />
      <Stack.Screen name="SignList" component={SignListScreen} />
      <Stack.Screen name="SignDetail" component={SignDetailScreen} />

      {/* Practice (offline) */}
      <Stack.Screen name="PracticeTopics" component={PracticeTopicsScreen} />
      <Stack.Screen name="PracticeSession" component={PracticeSessionScreen} options={{ gestureEnabled: false }} />
      <Stack.Screen name="PracticeSummary" component={PracticeSummaryScreen} />
      <Stack.Screen name="MissingLicenceCategory" component={MissingLicenceCategoryScreen} />

      {/* Mock test (offline) */}
      <Stack.Screen name="MockTest" component={MockTestRunScreen} options={{ gestureEnabled: false }} />
      <Stack.Screen name="MockReview" component={MockReviewScreen} options={{ gestureEnabled: false }} />
      <Stack.Screen name="MockResults" component={MockResultsScreen} options={{ gestureEnabled: false }} />
      <Stack.Screen name="MockHistory" component={MockHistoryScreen} />
      <Stack.Screen name="MockAnswers" component={MockAnswersScreen} />

      {/* Offline / content */}
      <Stack.Screen name="Downloads" component={DownloadsScreen} />
      {__DEV__ ? <Stack.Screen name="OfflineDiagnostics" component={OfflineDiagnosticsScreen} /> : null}

      {/* Billing */}
      <Stack.Screen
        name="PaywallScreen"
        component={PaywallScreen}
        options={{ presentation: "fullScreenModal", animation: reduceMotion ? "none" : "slide_from_bottom" }}
      />

      {/* Profile area */}
      <Stack.Screen name="Settings" component={SettingsScreen} />
      <Stack.Screen name="HelpScreen" component={HelpScreen} />
      <Stack.Screen name="SupportMessages" component={SupportMessagesScreen} />
      <Stack.Screen name="ReportProblem" component={ReportProblemScreen} />
      <Stack.Screen name="InfoScreen" component={InfoScreen} />
      <Stack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} />
      <Stack.Screen name="TermsAndConditions" component={TermsAndConditionsScreen} />
      <Stack.Screen name="AccountDeletion" component={AccountDeletionScreen} />
      <Stack.Screen name="Acknowledgements" component={AcknowledgementsScreen} />
      <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} />

      {/* Auth */}
      <Stack.Group screenOptions={{ animation: reduceMotion ? "none" : "slide_from_bottom" }}>
        <Stack.Screen
          name="SignInScreen"
          component={SignInScreen}
          initialParams={signInRequired ? { required: true } : undefined}
          options={signInRequired ? { gestureEnabled: false } : undefined}
        />
        <Stack.Screen name="SignUpScreen" component={SignUpScreen} />
        <Stack.Screen name="EmailSignUpScreen" component={EmailSignUpScreen} />
        <Stack.Screen name="AccountUpgradeScreen" component={AccountUpgradeScreen} />
        <Stack.Screen name="EmailUpgradeScreen" component={EmailUpgradeScreen} />
        <Stack.Screen name="ForgotPasswordScreen" component={ForgotPasswordScreen} />
        <Stack.Screen name="PhoneInputScreen" component={PhoneInputScreen} />
        <Stack.Screen name="EmailInputScreen" component={EmailInputScreen} />
        <Stack.Screen name="OtpVerificationScreen" component={OtpVerificationScreen} />
      </Stack.Group>
    </Stack.Navigator>
  );
}
