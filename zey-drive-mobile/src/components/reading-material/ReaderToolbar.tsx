import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { AArrowDown, AArrowUp, Bookmark, BookmarkCheck } from "lucide-react-native";
import { IconButton, ProgressBar, Text } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";

interface ReaderToolbarProps {
  /** 0-based current section index. */
  current: number;
  total: number;
  canDecreaseFont: boolean;
  canIncreaseFont: boolean;
  onDecreaseFont: () => void;
  onIncreaseFont: () => void;
  bookmarked: boolean;
  onToggleBookmark: () => void;
}

/** "Section 3 of 12" + progress bar, text size (A−/A+) and bookmark controls. */
export function ReaderToolbar({
  current,
  total,
  canDecreaseFont,
  canIncreaseFont,
  onDecreaseFont,
  onIncreaseFont,
  bookmarked,
  onToggleBookmark,
}: ReaderToolbarProps) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();

  return (
    <View className="border-b border-line px-screen pb-3 dark:border-line-dark">
      <View className="flex-row items-center">
        <Text variant="captionStrong" tone="muted" className="flex-1">
          {t("readingMaterial.sectionOf", { current: current + 1, total })}
        </Text>
        <IconButton
          icon={AArrowDown}
          size={20}
          accessibilityLabel={t("readingMaterial.smallerText")}
          onPress={onDecreaseFont}
          disabled={!canDecreaseFont}
          className={canDecreaseFont ? undefined : "opacity-40"}
        />
        <IconButton
          icon={AArrowUp}
          size={20}
          accessibilityLabel={t("readingMaterial.largerText")}
          onPress={onIncreaseFont}
          disabled={!canIncreaseFont}
          className={canIncreaseFont ? undefined : "opacity-40"}
        />
        <IconButton
          icon={bookmarked ? BookmarkCheck : Bookmark}
          size={20}
          color={bookmarked ? colors.primary : undefined}
          accessibilityLabel={t("readingMaterial.bookmark")}
          accessibilityState={{ selected: bookmarked }}
          onPress={onToggleBookmark}
        />
      </View>
      <ProgressBar
        value={total > 0 ? (current + 1) / total : 0}
        height={4}
        className="mt-1"
        accessibilityLabel={t("readingMaterial.sectionOf", { current: current + 1, total })}
      />
    </View>
  );
}
