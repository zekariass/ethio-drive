import { Image, Pressable, View } from "react-native";
import { CirclePlay, type LucideIcon } from "lucide-react-native";
import { Badge, Icon, Text, cn } from "@/components/ui";
import { getAssetUrl } from "@/utils/asset-url";
import { sortTrafficSignAssets } from "@/utils/traffic-sign-utils";
import type { TrafficSignAsset } from "@/types/traffic-signs";

interface SignAssetSectionProps {
  title: string;
  icon: LucideIcon;
  /** Tint of the section card. */
  tone: "primary" | "accent";
  assets: TrafficSignAsset[];
  videoLabel: string;
  onImagePress: (asset: TrafficSignAsset) => void;
}

const toneClass = {
  primary: "bg-primary-tint dark:bg-primary-tint-dark",
  accent: "bg-accent-tint dark:bg-accent-tint-dark",
} as const;

/** Tinted card with a 2-column gallery ("Real life", "Additional"). Images open in the lightbox. */
export function SignAssetSection({ title, icon, tone, assets, videoLabel, onImagePress }: SignAssetSectionProps) {
  if (assets.length === 0) return null;
  const sorted = sortTrafficSignAssets(assets);

  return (
    <View className={cn("mt-4 rounded-card p-4", toneClass[tone])}>
      <View className="mb-3 flex-row items-center gap-2">
        <Icon icon={icon} size={18} tone={tone} />
        <Text variant="h3" className="flex-1">
          {title}
        </Text>
        <Badge label={String(assets.length)} tone={tone} />
      </View>
      <View className="flex-row flex-wrap gap-2">
        {sorted.map((asset, index) => {
          const isVideo = asset.contentType?.startsWith("video/");
          const caption = asset.caption ?? asset.alt ?? undefined;
          return (
            <Pressable
              key={`${asset.filename}-${index}`}
              accessibilityRole={isVideo ? undefined : "imagebutton"}
              accessibilityLabel={caption ?? `${title} ${index + 1}`}
              disabled={isVideo}
              onPress={() => onImagePress(asset)}
              className="aspect-[4/3] grow basis-[45%] overflow-hidden rounded-control bg-surface active:opacity-80 dark:bg-surface-dark"
            >
              {isVideo ? (
                <View className="flex-1 items-center justify-center gap-1 p-2">
                  <Icon icon={CirclePlay} size={36} tone="primary" />
                  <Badge label={videoLabel} />
                  {caption ? (
                    <Text variant="caption" tone="muted" numberOfLines={1}>
                      {caption}
                    </Text>
                  ) : null}
                </View>
              ) : (
                <Image source={{ uri: getAssetUrl(asset.url) }} className="h-full w-full" resizeMode="contain" />
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
