import { useCallback } from "react";
import { View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { Bookmark, BookX, Search } from "lucide-react-native";
import { EmptyState, ErrorState, Header, IconButton, Screen, SectionHeader, Skeleton, SkeletonList } from "@/components/ui";
import { BookCard, ContinueReadingCard, SignsEntryCard } from "@/components/learn/LearnCards";
import { loadLibrary } from "@/components/learn/queries";
import { isBookLocked, useActiveLicenceCategory, useEntitlement, useLocalQuery } from "@/offline";
import type { AppNavigation } from "@/navigation/types";

/** Learn tab: the offline handbook library (content.db). */
export function LibraryScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();
  const { lcId, loading: lcLoading } = useActiveLicenceCategory();
  const ent = useEntitlement();
  const { data, loading, error, refetch } = useLocalQuery(
    () => loadLibrary(lcId),
    [lcId],
    ["content", "reading", "bookmarks"],
    { enabled: !lcLoading },
  );

  const openSearch = useCallback(() => navigation.navigate("ContentSearch"), [navigation]);
  const openBookmarks = useCallback(() => navigation.navigate("Bookmarks"), [navigation]);

  const header = (
    <Header
      size="large"
      title={t("learnOffline.title")}
      subtitle={t("learnOffline.subtitle")}
      right={
        <View className="flex-row gap-1">
          <IconButton icon={Search} variant="tonal" accessibilityLabel={t("learnOffline.search")} onPress={openSearch} />
          <IconButton icon={Bookmark} variant="tonal" accessibilityLabel={t("learnOffline.bookmarks")} onPress={openBookmarks} />
        </View>
      }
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
      {(loading || lcLoading) && !data ? (
        <View className="gap-4">
          <Skeleton height={112} radius={16} />
          <Skeleton height={76} radius={16} />
          <SkeletonList rows={5} rowHeight={96} />
        </View>
      ) : (
        <>
          {data?.continueReading ? (
            <ContinueReadingCard
              item={data.continueReading}
              onPress={() => navigation.navigate("SectionReader", { sectionId: data.continueReading!.sectionId })}
            />
          ) : null}

          <SignsEntryCard onPress={() => navigation.navigate("SignCategories")} />

          <SectionHeader title={t("learnOffline.chapters")} subtitle={t("learnOffline.chaptersHint")} />

          {data && data.books.length === 0 ? (
            <EmptyState icon={BookX} fill={false} title={t("learnOffline.emptyTitle")} message={t("learnOffline.emptyMessage")} />
          ) : (
            <View className="gap-3">
              {data?.books.map((book) => (
                <BookCard
                  key={book.id}
                  book={book}
                  locked={isBookLocked(ent, book)}
                  onPress={() => navigation.navigate("BookToc", { bookId: book.id })}
                />
              ))}
            </View>
          )}
        </>
      )}
    </Screen>
  );
}
