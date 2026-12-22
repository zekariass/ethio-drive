import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { BookOpen, Check, ChevronRight, Lock, Signpost } from "lucide-react-native";
import { Badge, Card, IconTile, ProgressBar, Text } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import type { ContinueReading, LibraryBook } from "./queries";

/** "Continue reading" hero card on the library. */
export function ContinueReadingCard({ item, onPress }: { item: ContinueReading; onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <Card variant="primary" padding="lg" onPress={onPress} accessibilityLabel={t("learnOffline.continueReading")}>
      <View className="flex-row items-center gap-3">
        <View className="h-12 w-12 items-center justify-center rounded-control bg-white/15">
          <BookOpen size={24} color="#FFFFFF" strokeWidth={2.2} />
        </View>
        <View className="flex-1">
          <Text variant="caption" className="text-white/80">
            {t("learnOffline.continueReading")}
          </Text>
          <Text variant="bodyStrong" className="text-white" numberOfLines={2}>
            {`§${item.number} · ${item.title}`}
          </Text>
          <Text variant="caption" className="text-white/70" numberOfLines={1}>
            {t("learnOffline.chapterN", { number: item.bookNumber })} · {item.bookTitle}
          </Text>
        </View>
        <ChevronRight size={22} color="#FFFFFF" />
      </View>
      <View className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/25">
        <View className="h-full rounded-full bg-white" style={{ width: `${Math.round(item.progress * 100)}%` }} />
      </View>
    </Card>
  );
}

/** Entry card into the traffic-signs browser. */
export function SignsEntryCard({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  return (
    <Card variant="outlined" onPress={onPress} accessibilityLabel={t("signsOffline.title")}>
      <View className="flex-row items-center gap-3">
        <IconTile icon={Signpost} tone="accent" size={48} />
        <View className="flex-1">
          <Text variant="bodyStrong">{t("signsOffline.title")}</Text>
          <Text variant="caption" tone="muted" numberOfLines={2}>
            {t("signsOffline.entrySubtitle")}
          </Text>
        </View>
        <Badge label={t("common.free")} tone="success" />
        <ChevronRight size={20} color={colors.textTertiary} />
      </View>
    </Card>
  );
}

/** A chapter in the library list. */
export function BookCard({ book, locked, onPress }: { book: LibraryBook; locked: boolean; onPress?: () => void }) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  const empty = book.sectionCount === 0;
  const done = !empty && book.completedCount >= book.sectionCount;
  // Only for learners the chapter is locked for: Premium users see no badge.
  const partlyFree = locked && book.freeSectionCount > 0;
  return (
    <Card
      variant="outlined"
      onPress={empty ? undefined : onPress}
      accessibilityLabel={`${t("learnOffline.chapterN", { number: book.number })}. ${book.title}`}
      className={empty ? "opacity-70" : undefined}
    >
      <View className="flex-row items-start gap-3">
        <View
          className={
            done
              ? "h-12 w-12 items-center justify-center rounded-control bg-success-tint dark:bg-success-tint-dark"
              : "h-12 w-12 items-center justify-center rounded-control bg-primary-tint dark:bg-primary-tint-dark"
          }
        >
          {done ? (
            <Check size={22} color={colors.success} strokeWidth={2.6} />
          ) : (
            <Text variant="h3" tone="primary">
              {book.number}
            </Text>
          )}
        </View>
        <View className="flex-1 gap-1">
          <Text variant="caption" tone="muted">
            {t("learnOffline.chapterN", { number: book.number })}
          </Text>
          <Text variant="bodyStrong" numberOfLines={3}>
            {book.title}
          </Text>
          <View className="mt-1 flex-row flex-wrap items-center gap-2">
            {empty ? (
              <Badge label={t("common.comingSoon")} tone="neutral" />
            ) : (
              <Text variant="caption" tone="muted">
                {t("learnOffline.sectionsProgress", { done: book.completedCount, total: book.sectionCount })}
              </Text>
            )}
            {book.isFree ? <Badge label={t("common.free")} tone="success" /> : null}
            {partlyFree && !empty ? <Badge label={t("learnOffline.partlyFree")} tone="success" /> : null}
            {locked && !partlyFree && !empty ? <Badge label={t("learnOffline.premium")} tone="accent" icon={Lock} /> : null}
          </View>
        </View>
        {!empty ? <ChevronRight size={20} color={colors.textTertiary} style={{ marginTop: 14 }} /> : null}
      </View>
      {!empty && book.completedCount > 0 ? (
        <ProgressBar value={book.progress} tone={done ? "success" : "primary"} height={6} className="mt-3" />
      ) : null}
    </Card>
  );
}
