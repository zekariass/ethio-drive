import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { BookOpen, CircleHelp, Lock, SearchX, Search, Signpost, X, type LucideIcon } from "lucide-react-native";
import { EmptyState, Header, IconTile, Screen, SectionHeader, SkeletonList, Text, TextInput, cn } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { contentRepo, isSearchHitLocked, useEntitlement, useLocalQuery, type SearchHit } from "@/offline";
import type { AppNavigation, RootStackParamList } from "@/navigation/types";

const DEBOUNCE_MS = 250;

/** Bold every occurrence of `term` inside `text`. */
function Highlighted({ text, term }: { text: string; term: string }) {
  if (!term) return <>{text}</>;
  const parts = text.split(term);
  return (
    <>
      {parts.map((p, i) => (
        <Text key={i} tone="inherit" className="text-sm">
          {p}
          {i < parts.length - 1 ? (
            <Text tone="primary" weight="bold" className="text-sm">
              {term}
            </Text>
          ) : null}
        </Text>
      ))}
    </>
  );
}

const KIND_META: Record<SearchHit["kind"], { icon: LucideIcon; tone: "primary" | "accent" | "info" }> = {
  section: { icon: BookOpen, tone: "primary" },
  sign: { icon: Signpost, tone: "accent" },
  question: { icon: CircleHelp, tone: "info" },
};

/** Amharic full-text search over the handbook, signs and questions (FTS5 with LIKE fallback). */
export function ContentSearchScreen() {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  const navigation = useNavigation<AppNavigation>();
  const ent = useEntitlement();
  const initial = useRoute<RouteProp<RootStackParamList, "ContentSearch">>().params?.query ?? "";
  const [query, setQuery] = useState(initial);
  const [debounced, setDebounced] = useState(initial.trim());

  useEffect(() => {
    const h = setTimeout(() => setDebounced(query.trim()), DEBOUNCE_MS);
    return () => clearTimeout(h);
  }, [query]);

  const enabled = debounced.length >= 2;
  const { data, loading } = useLocalQuery(() => contentRepo.search(debounced, 60), [debounced], ["content"], { enabled });
  const term = debounced.split(/\s+/)[0] ?? "";

  const groups = useMemo(() => {
    const hits = enabled ? data ?? [] : [];
    return (["section", "sign", "question"] as const)
      .map((kind) => ({ kind, items: hits.filter((h) => h.kind === kind) }))
      .filter((g) => g.items.length > 0);
  }, [data, enabled]);

  const open = async (hit: SearchHit) => {
    if (hit.kind === "section") navigation.navigate("SectionReader", { sectionId: hit.refId });
    else if (hit.kind === "sign") navigation.navigate("SignDetail", { signId: hit.refId });
    else {
      const [q] = await contentRepo.getQuestions([hit.refId]);
      if (q?.primarySection) navigation.navigate("SectionReader", { sectionId: q.primarySection.id });
    }
  };

  const groupTitle = (kind: SearchHit["kind"]) =>
    kind === "section" ? t("learnOffline.searchSections") : kind === "sign" ? t("learnOffline.searchSigns") : t("learnOffline.searchQuestions");

  return (
    <Screen header={<Header title={t("learnOffline.search")} onBack={navigation.goBack} />} keyboard padded={false}>
      <View className="px-screen pb-3">
        <View className="min-h-touch flex-row items-center gap-2 rounded-control border border-line bg-surface px-3 dark:border-line-dark dark:bg-surface-dark">
          <Search size={20} color={colors.textTertiary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t("learnOffline.searchPlaceholder")}
            autoFocus
            returnKeyType="search"
            className="flex-1 py-2.5"
            accessibilityLabel={t("learnOffline.search")}
          />
          {query ? (
            <Pressable onPress={() => setQuery("")} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("learnOffline.clearSearch")}>
              <X size={18} color={colors.textTertiary} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView className="flex-1" contentContainerClassName="px-screen pb-10 gap-4" keyboardShouldPersistTaps="handled">
        {!enabled ? (
          <EmptyState icon={Search} title={t("learnOffline.searchHintTitle")} message={t("learnOffline.searchHint")} />
        ) : loading && !data ? (
          <SkeletonList rows={5} rowHeight={72} />
        ) : groups.length === 0 ? (
          <EmptyState icon={SearchX} title={t("learnOffline.noResultsTitle")} message={t("learnOffline.noResults", { query: debounced })} />
        ) : (
          groups.map((g) => (
            <View key={g.kind} className="gap-2">
              <SectionHeader title={`${groupTitle(g.kind)} · ${g.items.length}`} />
              {g.items.map((hit) => {
                const meta = KIND_META[hit.kind];
                // Locked results keep their title (as the book's contents do) but never show Premium text.
                const locked = isSearchHitLocked(ent, hit);
                return (
                  <Pressable
                    key={`${hit.kind}-${hit.refId}`}
                    onPress={() => open(hit)}
                    accessibilityRole="button"
                    className={cn(
                      "min-h-touch flex-row gap-3 rounded-card border border-line bg-surface p-3 dark:border-line-dark dark:bg-surface-dark",
                      "active:bg-surface-muted dark:active:bg-surface-muted-dark",
                    )}
                  >
                    <IconTile icon={meta.icon} tone={meta.tone} size={40} />
                    <View className="flex-1 gap-0.5">
                      {hit.title ? (
                        <Text variant="label" numberOfLines={2}>
                          {hit.title}
                        </Text>
                      ) : null}
                      {locked ? (
                        <View className="flex-row items-center gap-1.5">
                          <Lock size={14} color={colors.textTertiary} />
                          <Text variant="callout" tone="muted">
                            {t("learnOffline.searchLocked")}
                          </Text>
                        </View>
                      ) : (
                        <Text variant="callout" tone="muted" numberOfLines={3}>
                          <Highlighted text={hit.snippet} term={term} />
                        </Text>
                      )}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}
