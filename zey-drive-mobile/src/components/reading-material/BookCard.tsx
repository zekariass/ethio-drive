import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { ChevronRight, Clock, Lock } from "lucide-react-native";
import { Badge, Card, Icon, ProgressBar, Text, cn } from "@/components/ui";
import type { Book } from "@/types/reading-material";

export interface BookCardProps {
  book: Book;
  /** 1-based chapter number shown in the badge. */
  number: number;
  /** Estimated reading time in minutes. */
  minutes: number;
  /** Reading progress 0..1; hidden when undefined. */
  progress?: number;
  /** Shows a "Free" badge. */
  isFree?: boolean;
  /** Shows a lock badge. */
  locked?: boolean;
  onPress: () => void;
}

/** Library card for one book / chapter of the handbook. */
export function BookCard({ book, number, minutes, progress, isFree, locked, onPress }: BookCardProps) {
  const { t } = useTranslation();
  const available = book.available !== false && book.sections.length > 0;

  return (
    <Card
      onPress={available ? onPress : undefined}
      padding="lg"
      accessibilityLabel={`${number}. ${book.title}`}
      className={cn(!available && "opacity-70")}
    >
      <View className="flex-row items-start gap-4">
        <View
          className={cn(
            "h-12 w-12 items-center justify-center rounded-control",
            available ? "bg-primary-tint dark:bg-primary-tint-dark" : "bg-surface-muted dark:bg-surface-muted-dark",
          )}
        >
          <Text variant="h3" weight="bold" tone={available ? "primary" : "muted"}>
            {number}
          </Text>
        </View>

        <View className="flex-1">
          <Text variant="h3" numberOfLines={2}>
            {book.title}
          </Text>
          {available ? (
            <Text variant="caption" tone="muted" className="mt-0.5">
              {t("readingMaterial.sectionsCount", { count: book.sections.length })}
              {" · "}
              {t("readingMaterial.readingTime", { minutes })}
            </Text>
          ) : null}
        </View>

        {available ? (
          <View className="pt-3">
            <Icon icon={ChevronRight} size={20} tone="subtle" />
          </View>
        ) : null}
      </View>

      {book.subtitle ? (
        <Text variant="callout" tone="muted" numberOfLines={2} className="mt-3">
          {book.subtitle}
        </Text>
      ) : null}

      {!available || isFree || locked ? (
        <View className="mt-3 flex-row flex-wrap gap-2">
          {!available ? <Badge label={t("readingMaterial.comingSoon")} icon={Clock} /> : null}
          {available && isFree ? <Badge label={t("common.free")} tone="success" /> : null}
          {available && locked ? <Badge label={t("common.premium")} tone="accent" icon={Lock} /> : null}
        </View>
      ) : null}

      {available && progress !== undefined ? (
        <ProgressBar
          value={progress}
          height={6}
          className="mt-4"
          accessibilityLabel={`${Math.round(progress * 100)}%`}
        />
      ) : null}
    </Card>
  );
}
