import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { ImageIcon } from "lucide-react-native";
import { Icon, Text } from "@/components/ui";

interface ImagePlaceholderProps {
  /** Pattern / file name used to identify the (future) image asset. */
  pattern: string;
  caption?: string;
  /** Caption font size in dp (follows the reader's A−/A+ setting). */
  captionSize?: number;
}

/**
 * Placeholder for ebook images that have not yet been digitised.
 *
 * Shows the image's pattern name in small print so the matching asset can be
 * dropped in later without touching the data model.
 */
export function ImagePlaceholder({ pattern, caption, captionSize }: ImagePlaceholderProps) {
  const { t } = useTranslation();

  return (
    <View className="mb-5">
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={caption ?? t("readingMaterial.imagePending")}
        className="aspect-video w-full items-center justify-center rounded-card border border-dashed border-line bg-surface-muted px-4 dark:border-line-dark dark:bg-surface-muted-dark"
      >
        <View className="mb-2 h-12 w-12 items-center justify-center rounded-full bg-surface dark:bg-surface-dark">
          <Icon icon={ImageIcon} size={24} tone="subtle" />
        </View>
        <Text variant="label" tone="muted" align="center">
          {t("readingMaterial.imagePending")}
        </Text>
        <Text variant="caption" tone="subtle" align="center" numberOfLines={1} className="mt-0.5">
          {pattern}
        </Text>
      </View>
      {caption ? (
        <Text
          tone="muted"
          align="center"
          className="mt-2 px-2 text-sm"
          style={captionSize ? { fontSize: captionSize } : undefined}
        >
          {caption}
        </Text>
      ) : null}
    </View>
  );
}
