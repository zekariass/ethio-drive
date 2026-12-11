import { Image, View } from "react-native";
import { Signpost, Video } from "lucide-react-native";
import { Card, IconTile, Text } from "@/components/ui";
import { getAssetUrl } from "@/utils/asset-url";
import { getCategoryDescription, getCategoryName } from "@/utils/traffic-sign-utils";
import type { TrafficSignCategory } from "@/types/traffic-signs";

interface TrafficSignCategoryCardProps {
  category: TrafficSignCategory;
  /** Content language code (am/om/ti/en). */
  selectedLanguage: string;
  /** Number of signs in the category; hidden when unknown. */
  count?: number;
  countLabel?: string;
  onPress: () => void;
}

/** Grid tile (half width) for a traffic-sign category. */
export function TrafficSignCategoryCard({
  category,
  selectedLanguage,
  count,
  countLabel,
  onPress,
}: TrafficSignCategoryCardProps) {
  const name = getCategoryName(category, selectedLanguage);
  const description = getCategoryDescription(category, selectedLanguage);
  const assetUrl = category.asset?.url ? getAssetUrl(category.asset.url) : null;
  const isImage = category.asset?.type === "image" || category.asset?.contentType?.startsWith("image/");
  const isVideo = category.asset?.contentType?.startsWith("video/");

  return (
    <Card onPress={onPress} padding="none" accessibilityLabel={name} className="flex-1 overflow-hidden">
      <View className="aspect-[4/3] items-center justify-center bg-surface-muted p-3 dark:bg-surface-muted-dark">
        {assetUrl && isImage ? (
          <Image source={{ uri: assetUrl }} className="h-full w-full" resizeMode="contain" />
        ) : (
          <IconTile icon={isVideo ? Video : Signpost} tone="accent" size={56} />
        )}
      </View>
      <View className="p-3">
        <Text variant="bodyStrong" numberOfLines={2}>
          {name}
        </Text>
        {count !== undefined && countLabel ? (
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {countLabel}
          </Text>
        ) : description ? (
          <Text variant="caption" tone="muted" numberOfLines={2}>
            {description}
          </Text>
        ) : null}
      </View>
    </Card>
  );
}
