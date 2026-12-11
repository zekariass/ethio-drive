import { useEffect, useRef } from "react";
import { AccessibilityInfo, Animated, Easing, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { Car } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text } from "@/components/ui";
import { APP_VERSION } from "@/constants";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";

/** Brand wordmark: fixed in every UI language. */
const WORDMARK_AM = "ዜይ ድራይቭ";
const WORDMARK_LATIN = "Zey Drive";

const FADE_MS = 250;
/** Progress fill duration; onReady fires when it completes (≈1 s total). */
const PROGRESS_MS = 1000;
/** With reduce-motion on: no animation, short hold. */
const REDUCED_HOLD_MS = 300;
const TRACK_WIDTH = 160;

interface SplashScreenProps {
  onReady: () => void;
}

/**
 * JS splash shown briefly after fonts load (outside NavigationContainer, so no
 * navigation hooks). Emerald background, white brand tile, wordmark, tagline
 * and a thin progress bar. Calls `onReady` exactly once.
 */
export function SplashScreen({ onReady }: SplashScreenProps) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  const fade = useRef(new Animated.Value(0)).current;
  const progress = useRef(new Animated.Value(0)).current;
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;

  useEffect(() => {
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
  }, [fade, progress]);

  const scale = fade.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] });
  const fillTranslate = progress.interpolate({ inputRange: [0, 1], outputRange: [-TRACK_WIDTH, 0] });

  return (
    <View className="flex-1 items-center justify-center bg-primary px-screen dark:bg-canvas-dark">
      <StatusBar style="light" />

      <Animated.View style={{ opacity: fade, transform: [{ scale }] }} className="items-center">
        <View className="h-24 w-24 items-center justify-center rounded-sheet bg-white">
          <Car size={52} color={colors.primary} strokeWidth={2} />
        </View>

        <Text variant="display" align="center" className="mt-6 text-white">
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
            className="h-full rounded-full bg-white"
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
