import { Pressable, View } from "react-native";
import { Lock } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text, cn } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { MediaImage } from "@/components/media/MediaImage";

export interface SignTileProps {
  mediaKey: string | null;
  title: string;
  subtitle?: string;
  onPress: () => void;
  /** width of the tile (the grid computes it) */
  width: number;
  /** Premium: the picture is replaced by a lock. */
  locked?: boolean;
}

/** Square-ish card with a sign picture and its name; used by both sign grids. */
export function SignTile({ mediaKey, title, subtitle, onPress, width, locked = false }: SignTileProps) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  const imageSize = Math.max(56, width - 32);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={locked ? `${title}. ${t("learnOffline.premium")}` : title}
      style={{ width }}
      className={cn(
        "items-center gap-2 rounded-card border border-line bg-surface p-3 dark:border-line-dark dark:bg-surface-dark",
        "active:bg-surface-muted dark:active:bg-surface-muted-dark",
      )}
    >
      <View className="items-center justify-center rounded-control bg-surface-muted p-2 dark:bg-surface-muted-dark">
        {locked ? (
          <View style={{ width: imageSize - 16, height: imageSize - 16 }} className="items-center justify-center">
            <Lock size={Math.min(40, imageSize / 3)} color={colors.accentText} strokeWidth={2.2} />
          </View>
        ) : (
          <MediaImage mediaKey={mediaKey} alt={title} size={imageSize - 16} zoomable={false} />
        )}
      </View>
      <Text variant="label" align="center" numberOfLines={3}>
        {title}
      </Text>
      {subtitle ? (
        <Text variant="caption" tone="muted" align="center" numberOfLines={1}>
          {subtitle}
        </Text>
      ) : null}
    </Pressable>
  );
}

/** Tile width for an n-column grid inside a screen with 20px side padding and 12px gaps. */
export function gridTileWidth(screenWidth: number, columns: number, gap = 12, padding = 20) {
  return Math.floor((screenWidth - padding * 2 - gap * (columns - 1)) / columns);
}
