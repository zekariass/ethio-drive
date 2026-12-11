import { useState } from "react";
import { Image, Modal, Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { useTranslation } from "react-i18next";
import { useVideoPlayer, VideoView } from "expo-video";
import { Maximize2, X } from "lucide-react-native";
import { Text } from "@/components/ui";
import { useReduceMotion } from "@/hooks/useReduceMotion";
import { getAssetUrl } from "@/utils/asset-url";
import type { QuestionAsset } from "@/types/revision";

interface AssetProps {
  asset: QuestionAsset;
}

/** Looping inline video with native controls. */
export function VideoViewer({ asset }: AssetProps) {
  const uri = getAssetUrl(asset.url);

  const player = useVideoPlayer(uri || null, (p) => {
    p.loop = true;
    p.play();
  });

  if (!uri) return null;

  return (
    <View className="mb-3 overflow-hidden rounded-card bg-surface-muted dark:bg-surface-muted-dark">
      <VideoView player={player} style={{ width: "100%", aspectRatio: 16 / 9 }} nativeControls contentFit="contain" />
      {asset.caption ? (
        <Text variant="caption" tone="muted" align="center" className="px-3 py-2">
          {asset.caption}
        </Text>
      ) : null}
    </View>
  );
}

/** Inline image; tap opens a full-screen viewer (pinch-zoom on iOS). */
export function ImageViewer({ asset }: AssetProps) {
  const { t } = useTranslation();
  const reduce = useReduceMotion();
  const { width, height } = useWindowDimensions();
  const [open, setOpen] = useState(false);
  const [hasError, setHasError] = useState(false);
  const uri = getAssetUrl(asset.url);

  if (!uri || hasError) return null;

  return (
    <>
      <Pressable
        accessibilityRole="imagebutton"
        accessibilityLabel={asset.alt || asset.caption || t("question.zoomImage")}
        onPress={() => setOpen(true)}
        className="mb-3 overflow-hidden rounded-card border border-line bg-surface dark:border-line-dark dark:bg-surface-dark active:opacity-90"
      >
        <Image
          source={{ uri }}
          style={{ width: "100%", aspectRatio: 16 / 9 }}
          resizeMode="contain"
          onError={() => setHasError(true)}
        />
        <View className="absolute bottom-2 right-2 h-8 w-8 items-center justify-center rounded-full bg-black/55">
          <Maximize2 size={16} color="white" strokeWidth={2.2} />
        </View>
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType={reduce ? "none" : "fade"}
        onRequestClose={() => setOpen(false)}
        statusBarTranslucent
      >
        <View className="flex-1 bg-black/95">
          <ScrollView
            maximumZoomScale={3}
            minimumZoomScale={1}
            centerContent
            contentContainerClassName="flex-grow items-center justify-center"
            showsHorizontalScrollIndicator={false}
            showsVerticalScrollIndicator={false}
          >
            <Image source={{ uri }} style={{ width: width - 32, height: height * 0.7 }} resizeMode="contain" />
            {asset.caption ? (
              <Text variant="callout" align="center" className="mt-3 px-6 text-white/80">
                {asset.caption}
              </Text>
            ) : null}
          </ScrollView>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("common.close")}
            onPress={() => setOpen(false)}
            hitSlop={8}
            className="absolute right-4 top-14 h-12 w-12 items-center justify-center rounded-full bg-white/20 active:bg-white/30"
          >
            <X size={26} color="white" />
          </Pressable>
        </View>
      </Modal>
    </>
  );
}

/** Renders a question/explanation/tip asset list (images and videos) in order. */
export function AssetRenderer({ assets }: { assets: QuestionAsset[] }) {
  if (!assets || assets.length === 0) return null;

  return (
    <>
      {assets.map((asset, idx) => {
        const isVideo = asset.contentType
          ? asset.contentType.startsWith("video")
          : (asset.type?.toLowerCase().includes("video") ?? false);
        return isVideo ? (
          <VideoViewer key={`asset-v-${idx}`} asset={asset} />
        ) : (
          <ImageViewer key={`asset-i-${idx}`} asset={asset} />
        );
      })}
    </>
  );
}
