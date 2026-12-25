import { Pressable, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { BookmarkX, Bookmark, Trash2 } from "lucide-react-native";
import { Card, EmptyState, Header, IconButton, IconTile, Screen, SkeletonList, Text, cn } from "@/components/ui";
import { loadBookmarks } from "@/components/learn/queries";
import { useLocalQuery, userRepo } from "@/offline";
import type { AppNavigation } from "@/navigation/types";

/** Bookmarked handbook sections (local; synced as BOOKMARK_SET). */
export function BookmarksScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();
  const { data, loading } = useLocalQuery(loadBookmarks, [], ["bookmarks", "content"]);
  const items = data ?? [];

  return (
    <Screen scroll header={<Header title={t("learnOffline.bookmarks")} onBack={navigation.goBack} />} contentClassName="pt-2">
      {loading && !data ? (
        <SkeletonList rows={4} rowHeight={72} />
      ) : items.length === 0 ? (
        <EmptyState icon={BookmarkX} title={t("learnOffline.noBookmarksTitle")} message={t("learnOffline.noBookmarks")} />
      ) : (
        <Card variant="outlined" padding="none">
          {items.map((b, i) => (
            <View
              key={b.sectionId}
              className={cn("flex-row items-center", i < items.length - 1 && "border-b border-line dark:border-line-dark")}
            >
              <Pressable
                onPress={() => navigation.navigate("SectionReader", { sectionId: b.sectionId })}
                accessibilityRole="button"
                className="min-h-touch flex-1 flex-row items-center gap-3 py-3 pl-4 active:bg-surface-muted dark:active:bg-surface-muted-dark"
              >
                <IconTile icon={Bookmark} tone="primary" size={40} />
                <View className="flex-1">
                  <Text variant="label" numberOfLines={2}>
                    {b.title}
                  </Text>
                  <Text variant="caption" tone="muted" numberOfLines={1}>
                    {t("learnOffline.lessonRef", { chapter: b.bookNumber, lesson: b.lesson })} · {b.bookTitle}
                  </Text>
                </View>
              </Pressable>
              <IconButton
                icon={Trash2}
                accessibilityLabel={t("learnOffline.removeBookmark")}
                onPress={() => userRepo.setBookmark(b.sectionId, false).catch(() => {})}
                className="mr-2"
              />
            </View>
          ))}
        </Card>
      )}
    </Screen>
  );
}
