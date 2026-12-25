import { Pressable, View } from "react-native";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { BookDashed, CircleCheck, Circle, Lock, Sparkles } from "lucide-react-native";
import { Badge, Button, Card, EmptyState, ErrorState, Header, ProgressBar, Screen, SkeletonList, Text, cn } from "@/components/ui";
import { SourcesNote } from "@/components/common/SourcesCard";
import { loadToc } from "@/components/learn/queries";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { isBookLocked, isSectionLocked, useActiveLicenceCategory, useEntitlement, useLocalQuery } from "@/offline";
import type { AppNavigation, RootStackParamList } from "@/navigation/types";

/** A chapter's section tree with progress and lock state. */
export function BookTocScreen() {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  const navigation = useNavigation<AppNavigation>();
  const { bookId } = useRoute<RouteProp<RootStackParamList, "BookToc">>().params;
  const { lcId } = useActiveLicenceCategory();
  const ent = useEntitlement();
  const { data, loading, error, refetch } = useLocalQuery(() => loadToc(bookId, lcId), [bookId, lcId], [
    "content",
    "reading",
  ]);

  const book = data?.book ?? null;
  const sections = data?.sections ?? [];
  const completed = sections.filter((s) => data?.progress.get(s.id)?.completed).length;
  const bookLocked = book ? isBookLocked(ent, book) : false;
  const partlyFree = bookLocked && (book?.freeSectionCount ?? 0) > 0;

  const header = (
    <Header
      title={book ? t("learnOffline.chapterN", { number: book.number }) : t("learnOffline.title")}
      onBack={navigation.goBack}
    />
  );

  if (error && !data) {
    return (
      <Screen header={header}>
        <ErrorState title={t("common.errorTitle")} message={t("learnOffline.loadError")} onRetry={refetch} />
      </Screen>
    );
  }

  return (
    <Screen scroll header={header} contentClassName="gap-4 pt-2">
      {loading && !data ? (
        <SkeletonList rows={7} rowHeight={56} />
      ) : (
        <>
          {book ? (
            <Card variant="elevated" padding="lg">
              <Text variant="h2">{book.title}</Text>
              <View className="mt-2 flex-row flex-wrap items-center gap-2">
                <Text variant="caption" tone="muted">
                  {t("learnOffline.sectionsProgress", { done: completed, total: sections.length })}
                </Text>
                {book.isFree ? <Badge label={t("common.free")} tone="success" /> : null}
                {partlyFree ? <Badge label={t("learnOffline.partlyFree")} tone="success" /> : null}
                {bookLocked && !partlyFree ? <Badge label={t("learnOffline.premium")} tone="accent" icon={Lock} /> : null}
              </View>
              {sections.length > 0 ? (
                <ProgressBar
                  value={sections.length ? completed / sections.length : 0}
                  tone={completed === sections.length ? "success" : "primary"}
                  height={6}
                  className="mt-3"
                />
              ) : null}
            </Card>
          ) : null}

          {bookLocked && sections.length > 0 ? (
            <Card variant="tonal">
              <Text variant="callout" tone="muted">
                {t("learnOffline.lockedChapterHint")}
              </Text>
              <Button
                title={t("lock.unlock")}
                icon={Sparkles}
                variant="accent"
                size="sm"
                fullWidth={false}
                className="mt-3 self-start"
                onPress={() => navigation.navigate("PaywallScreen")}
              />
            </Card>
          ) : null}

          {sections.length === 0 ? (
            <EmptyState icon={BookDashed} fill={false} title={t("common.comingSoon")} message={t("learnOffline.chapterEmpty")} />
          ) : (
            <Card variant="outlined" padding="none">
              {sections.map((s, i) => {
                const p = data?.progress.get(s.id);
                const locked = isSectionLocked(ent, s);
                const StatusIcon = locked ? Lock : p?.completed ? CircleCheck : Circle;
                const statusColor = locked ? colors.accentText : p?.completed ? colors.success : colors.textTertiary;
                return (
                  <Pressable
                    key={s.id}
                    onPress={() => navigation.navigate("SectionReader", { sectionId: s.id })}
                    accessibilityRole="button"
                    accessibilityLabel={`${t("learnOffline.lessonN", { number: s.lesson })}. ${s.title}${locked ? `. ${t("learnOffline.premium")}` : ""}`}
                    className={cn(
                      "min-h-touch flex-row items-center gap-3 py-3 pr-4 active:bg-surface-muted dark:active:bg-surface-muted-dark",
                      i < sections.length - 1 && "border-b border-line dark:border-line-dark",
                    )}
                    style={{ paddingLeft: 16 + Math.min(s.depth, 4) * 16 }}
                  >
                    <Text variant={s.depth === 0 ? "label" : "callout"} tone="primary" style={{ minWidth: 28 }}>
                      {s.lesson}
                    </Text>
                    <View className="flex-1">
                      <Text variant={s.depth === 0 ? "bodyStrong" : "body"} numberOfLines={3}>
                        {s.title}
                      </Text>
                      {p && !p.completed && p.progress > 0.02 ? (
                        <ProgressBar value={p.progress} height={4} className="mt-1.5" />
                      ) : null}
                    </View>
                    <StatusIcon size={20} color={statusColor} strokeWidth={2.2} />
                  </Pressable>
                );
              })}
            </Card>
          )}
          <SourcesNote />
        </>
      )}
    </Screen>
  );
}
