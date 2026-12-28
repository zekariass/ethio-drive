import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { BookDashed, ChevronDown, ChevronUp, CircleCheck, Circle, Lock, Sparkles } from "lucide-react-native";
import { Badge, Button, Card, EmptyState, ErrorState, Header, ProgressBar, Screen, SkeletonList, Text, cn } from "@/components/ui";
import { SourcesNote } from "@/components/common/SourcesCard";
import { loadToc } from "@/components/learn/queries";
import { groupToc, groupToOpen, type TocLesson } from "@/components/learn/tocGroups";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { isBookLocked, isSectionLocked, useActiveLicenceCategory, useEntitlement, useLocalQuery } from "@/offline";
import type { SectionRow } from "@/offline/repos/contentRepo";
import type { AppNavigation, RootStackParamList } from "@/navigation/types";

/**
 * A chapter's lessons with progress and lock state. Main topics are headings that fold; the main topic's own text
 * is the first lesson below its heading, so every lesson number is in the list.
 */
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
  const groups = useMemo(() => groupToc(data?.sections ?? []), [data?.sections]);
  const openId = data ? groupToOpen(groups, data.progress) : null;
  /** Main topics the learner opened or closed by hand. */
  const [toggled, setToggled] = useState<ReadonlyMap<number, boolean>>(new Map());
  const completed = sections.filter((s) => data?.progress.get(s.id)?.completed).length;
  const bookLocked = book ? isBookLocked(ent, book) : false;
  const partlyFree = bookLocked && (book?.freeSectionCount ?? 0) > 0;

  const header = (
    <Header
      title={book ? t("learnOffline.chapterN", { number: book.number }) : t("learnOffline.title")}
      onBack={navigation.goBack}
    />
  );

  /** `label`: shown instead of the title (the main topic's own text, right below its heading). */
  const lessonRow = ({ section: s, level }: TocLesson<SectionRow>, label?: string) => {
    const p = data?.progress.get(s.id);
    const locked = isSectionLocked(ent, s);
    const StatusIcon = locked ? Lock : p?.completed ? CircleCheck : Circle;
    const statusColor = locked ? colors.accentText : p?.completed ? colors.success : colors.textTertiary;
    return (
      <Pressable
        onPress={() => navigation.navigate("SectionReader", { sectionId: s.id })}
        accessibilityRole="button"
        accessibilityLabel={`${t("learnOffline.lessonN", { number: s.lesson })}. ${label ? `${label}: ` : ""}${s.title}${locked ? `. ${t("learnOffline.premium")}` : ""}`}
        className="min-h-touch flex-row items-center gap-3 py-3 pr-4 active:bg-surface-muted dark:active:bg-surface-muted-dark"
        style={{ paddingLeft: 16 + Math.min(level, 3) * 20 }}
      >
        <Text variant="callout" tone="primary" style={{ minWidth: 28 }}>
          {s.lesson}
        </Text>
        <View className="flex-1">
          <Text variant="body" numberOfLines={3}>
            {label ?? s.title}
          </Text>
          {p && !p.completed && p.progress > 0.02 ? <ProgressBar value={p.progress} height={4} className="mt-1.5" /> : null}
        </View>
        <StatusIcon size={20} color={statusColor} strokeWidth={2.2} />
      </Pressable>
    );
  };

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
            <Card variant="outlined" padding="none" className="overflow-hidden">
              {groups.map((g, i) => {
                const border = i > 0 && "border-t border-line dark:border-line-dark";
                if (g.lessons.length === 1) return <View key={g.id} className={cn(border)}>{lessonRow(g.lessons[0])}</View>;
                const open = toggled.get(g.id) ?? g.id === openId;
                const Chevron = open ? ChevronUp : ChevronDown;
                const done = g.lessons.filter((l) => data?.progress.get(l.section.id)?.completed).length;
                const count = t("learnOffline.sectionsProgress", { done, total: g.lessons.length });
                return (
                  // In dark mode the usual line does not show between two tinted headings.
                  <View key={g.id} className={cn(border, i > 0 && "dark:border-surface-dark")}>
                    <Pressable
                      onPress={() => setToggled((m) => new Map(m).set(g.id, !open))}
                      accessibilityRole="button"
                      accessibilityState={{ expanded: open }}
                      accessibilityLabel={`${g.title}. ${count}`}
                      className="min-h-touch flex-row items-center gap-3 bg-surface-muted px-4 py-3 active:opacity-80 dark:bg-surface-muted-dark"
                    >
                      <View className="flex-1">
                        <Text variant="bodyStrong">{g.title}</Text>
                        <Text variant="caption" tone={done === g.lessons.length ? "success" : "muted"} className="mt-0.5">
                          {count}
                        </Text>
                      </View>
                      <Chevron size={20} color={colors.textTertiary} strokeWidth={2.2} />
                    </Pressable>
                    {open ? (
                      <View style={{ borderLeftWidth: 4, borderLeftColor: colors.primary }}>
                        {g.lessons.map((l) => (
                          <View key={l.section.id} className="border-t border-line dark:border-line-dark">
                            {lessonRow(l, l.section.id === g.id ? t("learnOffline.introduction") : undefined)}
                          </View>
                        ))}
                      </View>
                    ) : null}
                  </View>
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
