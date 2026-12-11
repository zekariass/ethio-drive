import { ActivityIndicator, Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { BookOpen, ChevronRight, FolderOpen, History, Lock } from "lucide-react-native";
import { Badge, Card, IconTile, ProgressBar, Text, cn } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { getTranslatedText } from "@/utils/contentTranslation";
import type { CategoryResponse } from "@/types/category";
import { getCategoryStats } from "./categoryStats";

interface CategoryCardProps {
  category: CategoryResponse;
  /** Current language code, for the translated name. */
  activeLang: string | null;
  /** Active subscription overrides the category lock. */
  hasSubscription: boolean;
  /** Called when an unlocked card is pressed. */
  onPress: (category: CategoryResponse) => void;
  /** "View history" action; hidden when omitted. */
  onHistoryPress?: (category: CategoryResponse) => void;
  /** Called when a locked card is pressed. */
  onLockedPress?: (category: CategoryResponse) => void;
  /** This card is starting a revision session. */
  isStarting?: boolean;
}

function accuracyTone(accuracy: number): "success" | "accent" | "danger" {
  if (accuracy >= 80) return "success";
  if (accuracy >= 50) return "accent";
  return "danger";
}

/** Practice topic card: icon, name, count, progress and accuracy, lock badge, history action. */
export function CategoryCard({
  category,
  activeLang,
  hasSubscription,
  isStarting,
  onPress,
  onHistoryPress,
  onLockedPress,
}: CategoryCardProps) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();

  const isLocked = (category.isLocked ?? false) && !hasSubscription;
  const subcategoryCount = (category.subcategories ?? []).length;
  const hasSubcategories = subcategoryCount > 0;
  const hasHistory = (category.completedSessionIds ?? []).length > 0;
  const displayName = getTranslatedText(category, "name", activeLang);
  const { totalQuestions, attemptedQuestions, progress, accuracy } = getCategoryStats(category);

  const countLabel = hasSubcategories
    ? `${subcategoryCount} ${t("categories.subcategories")}`
    : totalQuestions > 0
      ? t("categories.questionCount", { total: totalQuestions })
      : null;

  const showHistory = !!onHistoryPress && !isLocked && (!hasSubcategories || hasHistory);
  const showAccuracy = accuracy !== undefined && attemptedQuestions > 0;

  const handlePress = () => {
    if (isLocked) {
      onLockedPress?.(category);
      return;
    }
    onPress(category);
  };

  return (
    <Card
      variant={isLocked ? "outlined" : "elevated"}
      padding="none"
      onPress={handlePress}
      accessibilityLabel={`${displayName}${isLocked ? `, ${t("categories.locked")}` : ""}`}
      accessibilityHint={
        isLocked
          ? t("categories.tapToUpgrade")
          : hasSubcategories
            ? t("categories.tapToViewSubcategories")
            : t("categories.tapToStartRevision")
      }
    >
      <View className="p-4">
        <View className="flex-row items-center gap-3">
          <IconTile
            icon={isLocked ? Lock : hasSubcategories ? FolderOpen : BookOpen}
            tone={isLocked ? "accent" : "primary"}
          />
          <View className="flex-1">
            <Text variant="bodyStrong" numberOfLines={2} tone={isLocked ? "muted" : "default"}>
              {displayName}
            </Text>
            {countLabel ? (
              <Text variant="caption" tone="muted" className="mt-0.5">
                {countLabel}
              </Text>
            ) : null}
          </View>
          {isLocked ? (
            <Badge label={t("categories.locked")} tone="accent" icon={Lock} />
          ) : isStarting ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <ChevronRight size={20} color={colors.textTertiary} />
          )}
        </View>

        {!isLocked && totalQuestions > 0 ? (
          <View className="mt-4">
            <ProgressBar value={progress} height={6} accessibilityLabel={t("categories.progressBar")} />
            <View className="mt-2 flex-row items-center justify-between gap-2">
              <Text variant="caption" tone="muted" className="flex-1" numberOfLines={1}>
                {t("categories.answeredOf", { done: attemptedQuestions, total: totalQuestions })}
              </Text>
              {showAccuracy ? (
                <Text variant="captionStrong" tone={accuracyTone(accuracy)}>
                  {t("categories.accuracyValue", { value: accuracy })}
                </Text>
              ) : null}
            </View>
          </View>
        ) : null}

        {isStarting ? (
          <Text variant="caption" tone="primary" className="mt-3">
            {t("categories.startingSession")}
          </Text>
        ) : null}
      </View>

      {showHistory ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("categories.viewHistory")}
          onPress={() => onHistoryPress?.(category)}
          disabled={isStarting}
          className={cn(
            "min-h-[48px] flex-row items-center gap-2 border-t border-line px-4 dark:border-line-dark",
            "rounded-b-card active:bg-surface-muted dark:active:bg-surface-muted-dark",
          )}
        >
          <History size={18} color={colors.primary} strokeWidth={2.2} />
          <Text variant="label" tone="primary">
            {t("categories.viewHistory")}
          </Text>
        </Pressable>
      ) : null}
    </Card>
  );
}
