import { Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight, LayoutGrid, Send } from "lucide-react-native";
import { Button, Text } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";

export interface MockTestBottomBarProps {
  canGoPrev: boolean;
  canGoNext: boolean;
  /** On the last question "Next" becomes "Submit". */
  isLast: boolean;
  answeredCount: number;
  total: number;
  onPrev: () => void;
  onNext: () => void;
  /** Opens the question navigator sheet. */
  onOpenNavigator: () => void;
}

/** Sticky test footer: Prev · questions grid button · Next/Submit. */
export function MockTestBottomBar({
  canGoPrev,
  canGoNext,
  isLast,
  answeredCount,
  total,
  onPrev,
  onNext,
  onOpenNavigator,
}: MockTestBottomBarProps) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();

  return (
    <View className="flex-row items-center gap-2 border-t border-line bg-surface px-screen pb-3 pt-3 dark:border-line-dark dark:bg-surface-dark">
      <View className="flex-1">
        <Button
          title={t("mockTest.screen.previous")}
          variant="secondary"
          icon={ChevronLeft}
          onPress={onPrev}
          disabled={!canGoPrev}
        />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t("mockTest.screen.questions")} ${answeredCount}/${total}`}
        onPress={onOpenNavigator}
        className="min-h-[48px] min-w-[64px] items-center justify-center rounded-control bg-primary-tint px-3 active:opacity-80 dark:bg-primary-tint-dark"
      >
        <LayoutGrid size={18} color={colors.primary} strokeWidth={2.2} />
        <Text variant="captionStrong" tone="primary" style={{ fontVariant: ["tabular-nums"] }}>
          {answeredCount}/{total}
        </Text>
      </Pressable>

      <View className="flex-1">
        <Button
          title={isLast ? t("mockTest.screen.submit") : t("mockTest.screen.next")}
          iconRight={isLast ? Send : ChevronRight}
          onPress={onNext}
          disabled={!canGoNext}
        />
      </View>
    </View>
  );
}
