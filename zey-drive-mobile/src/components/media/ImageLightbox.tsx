import { useMemo, useRef } from "react";
import {
  Animated,
  Image,
  Modal,
  PanResponder,
  StatusBar,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
  type ImageSourcePropType,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { X } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { IconButton, Text } from "@/components/ui";

const MIN_SCALE = 1;
const MAX_SCALE = 5;
const DOUBLE_TAP_MS = 260;

function distance(e: GestureResponderEvent): number {
  const [a, b] = e.nativeEvent.touches;
  if (!a || !b) return 0;
  return Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
}

/**
 * Full-screen image viewer with pinch-zoom, pan and double-tap zoom on both
 * Android and iOS (PanResponder; no gesture-handler dependency).
 */
export function ImageLightbox({
  visible,
  source,
  alt,
  onClose,
}: {
  visible: boolean;
  source: ImageSourcePropType;
  alt?: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  const scale = useRef(new Animated.Value(1)).current;
  const tx = useRef(new Animated.Value(0)).current;
  const ty = useRef(new Animated.Value(0)).current;
  const state = useRef({ scale: 1, x: 0, y: 0, startDist: 0, startScale: 1, lastTap: 0 }).current;

  const reset = (animated = true) => {
    state.scale = 1;
    state.x = 0;
    state.y = 0;
    if (animated) {
      Animated.parallel([
        Animated.timing(scale, { toValue: 1, duration: 180, useNativeDriver: true }),
        Animated.timing(tx, { toValue: 0, duration: 180, useNativeDriver: true }),
        Animated.timing(ty, { toValue: 0, duration: 180, useNativeDriver: true }),
      ]).start();
    } else {
      scale.setValue(1);
      tx.setValue(0);
      ty.setValue(0);
    }
  };

  const clampPan = (x: number, y: number, s: number) => {
    const maxX = ((s - 1) * width) / 2;
    const maxY = ((s - 1) * height) / 2;
    return { x: Math.max(-maxX, Math.min(maxX, x)), y: Math.max(-maxY, Math.min(maxY, y)) };
  };

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (e) => {
          state.startDist = distance(e);
          state.startScale = state.scale;
          const now = Date.now();
          if (e.nativeEvent.touches.length === 1 && now - state.lastTap < DOUBLE_TAP_MS) {
            if (state.scale > 1.05) reset();
            else {
              state.scale = 2.5;
              Animated.timing(scale, { toValue: 2.5, duration: 180, useNativeDriver: true }).start();
            }
            state.lastTap = 0;
          } else {
            state.lastTap = now;
          }
        },
        onPanResponderMove: (e, g) => {
          if (e.nativeEvent.touches.length >= 2) {
            const d = distance(e);
            if (!state.startDist) {
              state.startDist = d;
              state.startScale = state.scale;
              return;
            }
            const next = Math.max(MIN_SCALE, Math.min(MAX_SCALE, (state.startScale * d) / state.startDist));
            scale.setValue(next);
            state.scale = next;
          } else if (state.scale > 1) {
            const p = clampPan(state.x + g.dx, state.y + g.dy, state.scale);
            tx.setValue(p.x);
            ty.setValue(p.y);
          }
        },
        onPanResponderRelease: (_e, g) => {
          if (state.scale > 1) {
            const p = clampPan(state.x + g.dx, state.y + g.dy, state.scale);
            state.x = p.x;
            state.y = p.y;
          } else {
            reset();
          }
          state.startDist = 0;
        },
        onPanResponderTerminationRequest: () => false,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [width, height],
  );

  const close = () => {
    reset(false);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
      <StatusBar barStyle="light-content" />
      <View className="flex-1 bg-black">
        <View className="flex-1 items-center justify-center" {...responder.panHandlers}>
          <Animated.View style={{ transform: [{ translateX: tx }, { translateY: ty }, { scale }] }}>
            <Image
              source={source}
              resizeMode="contain"
              accessibilityLabel={alt}
              style={{ width, height: height * 0.8 }}
            />
          </Animated.View>
        </View>
        <View className="absolute right-3" style={{ top: insets.top + 8 }}>
          <IconButton icon={X} accessibilityLabel={t("common.close")} onPress={close} color="#FFFFFF" variant="plain" />
        </View>
        {alt ? (
          <View className="absolute left-5 right-5" style={{ bottom: insets.bottom + 20 }}>
            <Text variant="callout" align="center" className="text-white/80">
              {alt}
            </Text>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}
