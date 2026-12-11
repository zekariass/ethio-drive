import { Image, Modal, Pressable, StatusBar, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { X } from "lucide-react-native";
import { Text } from "@/components/ui";
import { useReduceMotion } from "@/hooks/useReduceMotion";
import { getAssetUrl } from "@/utils/asset-url";
import type { TrafficSignAsset } from "@/types/traffic-signs";

interface SignLightboxModalProps {
  asset: TrafficSignAsset | null;
  onClose: () => void;
}

/** Full-screen image viewer. Tap anywhere, the X or the back button to close. */
export function SignLightboxModal({ asset, onClose }: SignLightboxModalProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const reduce = useReduceMotion();

  if (!asset) return null;
  const caption = asset.caption ?? asset.alt ?? undefined;

  return (
    <Modal visible transparent animationType={reduce ? "none" : "fade"} onRequestClose={onClose} statusBarTranslucent>
      <StatusBar barStyle="light-content" />
      <View className="flex-1 bg-black/95">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("common.close")}
          onPress={onClose}
          className="flex-1 items-center justify-center px-4"
        >
          <Image
            source={{ uri: getAssetUrl(asset.url) }}
            className="h-4/5 w-full"
            resizeMode="contain"
            accessibilityLabel={caption}
          />
          {caption ? (
            <Text variant="callout" tone="inverse" align="center" className="mt-4 px-4">
              {caption}
            </Text>
          ) : null}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("common.close")}
          onPress={onClose}
          hitSlop={8}
          className="absolute right-4 h-12 w-12 items-center justify-center rounded-full bg-white/15 active:bg-white/25"
          style={{ top: insets.top + 8 }}
        >
          <X size={24} color="white" strokeWidth={2.2} />
        </Pressable>
      </View>
    </Modal>
  );
}
