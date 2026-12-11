import { useMemo } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation, useRoute } from "@react-navigation/native";
import { BookOpen } from "lucide-react-native";
import { EmptyState, Header, Screen, SectionHeader, SkeletonList } from "@/components/ui";
import { BookCard, TrafficSignsEntryCard, estimateReadingMinutes } from "@/components/reading-material";
import { BOOKS } from "@/config/reading-material/books";
import type { AppNavigation } from "@/navigation/types";

/**
 * Learn tab root (route "Learn") and the pushed library screen
 * (route "ReadingMaterialScreen", with a back button).
 */
export function ReadingMaterialScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();
  const route = useRoute();
  const isTabRoot = route.name === "Learn";

  // M-2: books from the offline content pack (until then the bundled config is used and never loads).
  const books = BOOKS;
  const isLoading = false;

  const minutesById = useMemo(
    () => new Map(books.map((book) => [book.id, estimateReadingMinutes(book)])),
    [books],
  );

  const header = isTabRoot ? (
    <Header size="large" title={t("learn.title")} subtitle={t("learn.subtitle")} />
  ) : (
    <Header title={t("learn.title")} onBack={() => navigation.goBack()} />
  );

  return (
    <Screen scroll edges={isTabRoot ? ["top"] : ["top", "bottom"]} header={header} contentClassName="pt-2">
      <View className="w-full max-w-[680px] self-center">
        <TrafficSignsEntryCard onPress={() => navigation.navigate("TrafficSignCategoriesScreen")} />

        <SectionHeader title={t("learn.chapters")} />

        {isLoading ? (
          <SkeletonList rows={4} rowHeight={132} />
        ) : books.length === 0 ? (
          <EmptyState icon={BookOpen} title={t("readingMaterial.empty")} fill={false} />
        ) : (
          <View className="gap-3">
            {books.map((book, index) => (
              <BookCard
                key={book.id}
                book={book}
                number={index + 1}
                minutes={minutesById.get(book.id) ?? 1}
                // M-2: reading progress from local DB (hidden until wired)
                progress={undefined}
                // M-2: isFree from content pack (contract: chapter 2 is free); books.ts has no flag yet
                isFree={undefined}
                // M-2: lock state from lease + content pack isFree
                locked={undefined}
                onPress={() => navigation.navigate("BookReaderScreen", { bookId: book.id, sectionIndex: 0 })}
              />
            ))}
          </View>
        )}
      </View>
    </Screen>
  );
}
