import { useEffect, useMemo, useState } from "react";
import { Image, Pressable, View, type ImageStyle, type StyleProp } from "react-native";
import { ImageOff } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { resolveMedia } from "@/offline";
import { cn } from "@/components/ui";
import { ImageLightbox } from "./ImageLightbox";

export interface MediaImageProps {
  /** media key, with or without the "media:" prefix */
  mediaKey: string | null | undefined;
  alt?: string;
  /** width/height; default: measured from the image, else 1 */
  aspectRatio?: number;
  /** fixed size (square) instead of full width */
  size?: number;
  /** fixed pixel width; the height follows the image's aspect ratio (never wider than this) */
  width?: number;
  /** tap opens a full-screen pinch-zoom viewer (default true) */
  zoomable?: boolean;
  className?: string;
  style?: StyleProp<ImageStyle>;
  /** "contain" keeps signs whole (default) */
  resizeMode?: "contain" | "cover";
}

/**
 * Offline image for a content media key: downloaded file, then bundled asset,
 * then remote URL. Shows a quiet placeholder when it cannot be resolved.
 */
export function MediaImage({
  mediaKey,
  alt,
  aspectRatio,
  size,
  width,
  zoomable = true,
  className,
  style,
  resizeMode = "contain",
}: MediaImageProps) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  const source = useMemo(() => resolveMedia(mediaKey), [mediaKey]);
  const [ratio, setRatio] = useState<number | null>(aspectRatio ?? null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (aspectRatio || !source) return;
    if (typeof source === "number") {
      const r = Image.resolveAssetSource(source);
      if (r?.width && r?.height) setRatio(r.width / r.height);
      return;
    }
    const uri = (source as { uri?: string }).uri;
    if (uri) Image.getSize(uri, (w, h) => h > 0 && setRatio(w / h), () => {});
  }, [source, aspectRatio]);

  const dims = size
    ? { width: size, height: size }
    : width
      ? { width, height: width / (ratio ?? 1) }
      : { width: "100%" as const, aspectRatio: ratio ?? 1 };

  if (!source || failed) {
    return (
      <View
        style={dims}
        className={cn("items-center justify-center rounded-control bg-surface-muted dark:bg-surface-muted-dark", className)}
        accessibilityLabel={alt || t("media.unavailable")}
      >
        <ImageOff size={size ? Math.min(28, size / 2.5) : 28} color={colors.textTertiary} />
      </View>
    );
  }

  const img = (
    <Image
      source={source}
      accessibilityLabel={alt}
      resizeMode={resizeMode}
      onError={() => setFailed(true)}
      style={[dims, style]}
    />
  );

  if (!zoomable) return <View className={className} style={width ? { width } : undefined}>{img}</View>;

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="imagebutton"
        accessibilityLabel={alt ? `${alt}. ${t("media.tapToZoom")}` : t("media.tapToZoom")}
        className={cn("active:opacity-80", className)}
        style={width ? { width } : undefined}
      >
        {img}
      </Pressable>
      <ImageLightbox visible={open} source={source} alt={alt} onClose={() => setOpen(false)} />
    </>
  );
}
