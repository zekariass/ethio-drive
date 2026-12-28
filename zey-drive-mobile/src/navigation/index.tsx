import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import {
  CommonActions,
  NavigationContainer,
  useNavigationContainerRef,
  type Theme,
  type LinkingOptions,
} from "@react-navigation/native";
import { MapPinOff, ShieldAlert } from "lucide-react-native";
import { RootStack } from "./RootStack";
import { resetToHomeAction } from "./helpers";
import type { RootStackParamList } from "./types";
import { SplashScreen } from "@/screens/splash";
import { NetworkErrorScreen } from "@/screens/error";
import { Screen, ErrorState, LoadingState } from "@/components/ui";
import { useJurisdictionFlow, useSubscriptionSync } from "@/hooks";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { fonts } from "@/config/theme";
import { OfflineGate } from "@/components/offline/OfflineGate";
import { bootstrapOffline } from "@/offline";

export type { RootStackParamList, MainTabParamList, AppNavigation } from "./types";

const linking: LinkingOptions<RootStackParamList> = {
  prefixes: ["zeydrive://", "ethiodrive://"],
  config: {
    screens: {
      // zeydrive://payment/return?ref=… (ArifPay return, CONTRACT §8)
      PaywallScreen: "payment/return",
    },
  },
};

const SPLASH_FADE_MS = 200;

export function RootNavigator() {
  const [splashDone, setSplashDone] = useState(false);
  const [splashGone, setSplashGone] = useState(false);
  const splashOpacity = useRef(new Animated.Value(1)).current;
  const splashFadeStartedRef = useRef(false);
  const { t } = useTranslation();
  const { colors, isDark } = useResolvedTheme();

  const { flowState, isError, guestError, refetch, retryGuest } = useJurisdictionFlow();

  // Sync subscription state from backend on startup + foreground
  useSubscriptionSync();

  const navigationRef = useNavigationContainerRef<RootStackParamList>();
  const pendingResetRef = useRef<"home" | "signIn" | null>(null);
  const lastFlowRef = useRef(flowState);
  // True from the sign-in screen until the app is ready (a "loading" step may sit in between).
  const signedInFromSignInRef = useRef(flowState === "signInRequired");

  const enteredMainAppRef = useRef(false);
  if (flowState === "ready" || flowState === "signedOut") {
    enteredMainAppRef.current = true;
  }
  if (flowState === "signInRequired") {
    // After signing in, the main app mounts fresh (no stale sign-in stack underneath).
    enteredMainAppRef.current = false;
  }

  // Signing in or out swaps the sign-in stack for the app stack (or back), but the navigation
  // container keeps the old stack's routes. The new stack would pick them up: the code screen
  // again after signing in, a blank Profile after signing out. Reset to the right first screen.
  // The screens' own "go to Home" call cannot do this: it runs on the stack just removed.
  if (flowState !== lastFlowRef.current) {
    if (flowState === "signInRequired") pendingResetRef.current = "signIn";
    else if (flowState === "ready" && signedInFromSignInRef.current) pendingResetRef.current = "home";
    if (flowState === "signInRequired") signedInFromSignInRef.current = true;
    else if (flowState === "ready") signedInFromSignInRef.current = false;
    lastFlowRef.current = flowState;
  }
  useEffect(() => {
    const pending = pendingResetRef.current;
    if (!pending || !navigationRef.isReady()) return;
    pendingResetRef.current = null;
    if (pending === "home") {
      navigationRef.dispatch(resetToHomeAction());
    } else {
      navigationRef.dispatch(
        CommonActions.reset({ index: 0, routes: [{ name: "SignInScreen", params: { required: true } }] }),
      );
    }
  }, [flowState, navigationRef]);

  const handleSplashReady = useCallback(() => setSplashDone(true), []);

  // The splash stays on top until the first screen is laid out behind it. Removing it earlier
  // shows the empty (white) window while that screen is being built.
  const handleContentLayout = useCallback(() => {
    if (splashFadeStartedRef.current) return;
    splashFadeStartedRef.current = true;
    Animated.timing(splashOpacity, { toValue: 0, duration: SPLASH_FADE_MS, useNativeDriver: true }).start(() =>
      setSplashGone(true),
    );
  }, [splashOpacity]);

  // M-2: open the local databases (and import the bundled pack on first launch)
  // while the splash animates. OfflineGate shows progress if it is not done yet.
  useEffect(() => {
    bootstrapOffline();
  }, []);

  const navigationTheme: Theme = useMemo(
    () => ({
      dark: isDark,
      colors: {
        primary: colors.primary,
        background: colors.background,
        card: colors.surface,
        text: colors.text,
        border: colors.border,
        notification: colors.accent,
      },
      fonts: {
        regular: { fontFamily: fonts.regular, fontWeight: "normal" as const },
        medium: { fontFamily: fonts.medium, fontWeight: "normal" as const },
        bold: { fontFamily: fonts.bold, fontWeight: "normal" as const },
        heavy: { fontFamily: fonts.bold, fontWeight: "normal" as const },
      },
    }),
    [isDark, colors],
  );

  const renderContent = () => {
    if (isError) {
      return <NetworkErrorScreen onRetry={() => refetch()} />;
    }

    if (flowState === "noJurisdiction") {
      return (
        <Screen>
          <ErrorState icon={MapPinOff} title={t("jurisdiction.unavailableTitle")} message={t("jurisdiction.empty")} onRetry={() => refetch()} />
        </Screen>
      );
    }

    if (flowState === "authError") {
      const errorMessage =
        guestError === "noLanguagesAvailable" ? t("guest.noLanguagesAvailable") : t("guest.sessionFailed");
      return (
        <Screen>
          <ErrorState icon={ShieldAlert} title={t("guest.sessionFailedTitle")} message={errorMessage} onRetry={retryGuest} />
        </Screen>
      );
    }

    // Keep the navigator mounted once the main app has been shown, so transient
    // auth refreshes don't drop navigation state.
    if ((flowState === "loading" || flowState === "authenticating") && !enteredMainAppRef.current) {
      return (
        <Screen>
          <LoadingState message={flowState === "authenticating" ? t("session.restoring") : undefined} />
        </Screen>
      );
    }

    if (flowState === "signInRequired") {
      return <RootStack key="sign-in" signInRequired />;
    }

    return <RootStack key="app" />;
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {splashDone && (
        <View style={{ flex: 1 }} onLayout={handleContentLayout}>
          <OfflineGate>
            <NavigationContainer ref={navigationRef} theme={navigationTheme} linking={linking}>
              <View style={{ flex: 1 }} className="font-scale">
                {renderContent()}
              </View>
            </NavigationContainer>
          </OfflineGate>
        </View>
      )}

      {/* Branded splash (outside NavigationContainer — no nav hooks used) */}
      {!splashGone && (
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: splashOpacity }]}>
          <SplashScreen onReady={handleSplashReady} />
        </Animated.View>
      )}
    </View>
  );
}
