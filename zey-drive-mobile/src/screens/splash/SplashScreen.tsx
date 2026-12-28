import { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Image, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import * as ExpoSplashScreen from "expo-splash-screen";
import { useTranslation } from "react-i18next";
import { Text } from "@/components/ui";
import { APP_VERSION } from "@/constants";

/**
 * Same colour, picture and size as the native launch screen (app.json, expo-splash-screen),
 * so the wheel stays in place when this screen takes over.
 */
const LAUNCH_BG = "#0F1930";
const LOGO = require("../../../assets/splash-icon.png");
const LOGO_SIZE = 200;

/** Brand wordmark: fixed in every UI language. */
const WORDMARK_AM = "ዜይ ድራይቭ";
const WORDMARK_LATIN = "Zey Drive";

const FADE_MS = 250;
/** Progress fill duration; onReady fires when it completes (≈1 s total). */
const PROGRESS_MS = 1000;
/** With reduce-motion on: no animation, short hold. */
const REDUCED_HOLD_MS = 300;
const TRACK_WIDTH = 160;
/** Start anyway if the logo has not reported that it is loaded by then. */
const LOGO_WAIT_MS = 1000;

interface SplashScreenProps {
  onReady: () => void;
}

/**
 * JS splash shown briefly after fonts load (outside NavigationContainer, so no
 * navigation hooks). Navy background, the wheel, wordmark, tagline and a thin
 * progress bar. The native launch screen stays up until the wheel is loaded here,
 * so the wheel never blinks. Calls `onReady` exactly once.
 */
export function SplashScreen({ onReady }: SplashScreenProps) {
  const { t } = useTranslation();
  const fade = useRef(new Animated.Value(0)).current;
  const progress = useRef(new Animated.Value(0)).current;
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;

  const [logoReady, setLogoReady] = useState(false);
  const handleLogoReady = useCallback(() => setLogoReady(true), []);

  useEffect(() => {
    const timer = setTimeout(handleLogoReady, LOGO_WAIT_MS);
    return () => clearTimeout(timer);
  }, [handleLogoReady]);

  useEffect(() => {
    if (!logoReady) return;
    ExpoSplashScreen.hideAsync().catch(() => {});

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let anim: Animated.CompositeAnimation | null = null;
    const finish = () => {
      if (!cancelled) onReadyRef.current();
    };

    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (cancelled) return;
        if (reduce) {
          fade.setValue(1);
          progress.setValue(1);
          timer = setTimeout(finish, REDUCED_HOLD_MS);
          return;
        }
        anim = Animated.parallel([
          Animated.timing(fade, {
            toValue: 1,
            duration: FADE_MS,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(progress, {
            toValue: 1,
            duration: PROGRESS_MS,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
        ]);
        anim.start(({ finished }) => {
          if (finished) finish();
        });
      });

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      anim?.stop();
    };
  }, [logoReady, fade, progress]);

  const rise = fade.interpolate({ inputRange: [0, 1], outputRange: [8, 0] });
  const fillTranslate = progress.interpolate({ inputRange: [0, 1], outputRange: [-TRACK_WIDTH, 0] });

  return (
    <View className="flex-1 items-center justify-center px-screen" style={{ backgroundColor: LAUNCH_BG }}>
      <StatusBar style="light" />

      <Image
        source={LOGO}
        style={{ width: LOGO_SIZE, height: LOGO_SIZE }}
        fadeDuration={0}
        onLoadEnd={handleLogoReady}
      />

      <Animated.View
        style={{ position: "absolute", top: "50%", left: 0, right: 0, marginTop: LOGO_SIZE / 2, opacity: fade, transform: [{ translateY: rise }] }}
        className="items-center px-screen"
      >
        <Text variant="display" align="center" className="text-white">
          {WORDMARK_AM}
        </Text>
        <Text variant="h3" align="center" weight="medium" className="mt-1 text-white/70">
          {WORDMARK_LATIN}
        </Text>
        <Text variant="body" align="center" className="mt-4 text-white/80">
          {t("splash.tagline")}
        </Text>
      </Animated.View>

      <View className="absolute bottom-20 items-center">
        <View
          className="h-1 overflow-hidden rounded-full bg-white/25"
          style={{ width: TRACK_WIDTH }}
          accessibilityRole="progressbar"
        >
          <Animated.View
            className="h-full rounded-full bg-accent-dark"
            style={{ width: TRACK_WIDTH, transform: [{ translateX: fillTranslate }] }}
          />
        </View>
        <Text variant="caption" className="mt-3 text-white/60">
          v{APP_VERSION}
        </Text>
      </View>
    </View>
  );
}
