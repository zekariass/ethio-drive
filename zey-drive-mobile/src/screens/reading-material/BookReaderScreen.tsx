import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import { BookX, Check, ChevronLeft, ChevronRight, Clock, ListTree } from "lucide-react-native";
import { Button, Divider, EmptyState, Header, IconButton, Screen, ScreenFooter, Text } from "@/components/ui";
import {
  ContentBlockRenderer,
  LockedSectionTeaser,
  READER_DEFAULT_FONT_STEP,
  READER_FONT_STEPS,
  ReaderToolbar,
  TableOfContents,
  readerFontSizes,
} from "@/components/reading-material";
import { getBookById } from "@/config/reading-material/books";
import { useTabletScale } from "@/hooks";
import type { AppNavigation, RootStackParamList } from "@/navigation/types";

type BookReaderRoute = RouteProp<RootStackParamList, "BookReaderScreen">;

/** M-2: lock state from lease + content pack isFree. Nothing is locked with the bundled books. */
function isSectionLocked(_bookId: string, _sectionIndex: number): boolean {
  return false;
}

export function BookReaderScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();
  const route = useRoute<BookReaderRoute>();
  const { fontScale: tabletScale } = useTabletScale();

  const { bookId, sectionIndex: initialIndex = 0 } = route.params;
  const book = useMemo(() => getBookById(bookId), [bookId]);

  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [tocVisible, setTocVisible] = useState(false);
  // M-2: persist reader font size
  const [fontStep, setFontStep] = useState(READER_DEFAULT_FONT_STEP);
  // M-2: bookmarks (BOOKMARK_SET outbox event)
  const [bookmarks, setBookmarks] = useState<Set<string>>(() => new Set());
  const scrollRef = useRef<ScrollView>(null);

  // Reset to top whenever the section changes.
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [currentIndex]);

  const goTo = useCallback(
    (index: number) => {
      if (!book) return;
      setCurrentIndex(Math.max(0, Math.min(book.sections.length - 1, index)));
    },
    [book],
  );

  const goBack = useCallback(() => navigation.goBack(), [navigation]);

  if (!book || book.available === false || book.sections.length === 0) {
    const comingSoon = !!book && book.available === false;
    return (
      <Screen edges={["top", "bottom"]} header={<Header onBack={goBack} />}>
        <EmptyState
          icon={comingSoon ? Clock : BookX}
          title={book?.title}
          message={comingSoon ? t("readingMaterial.contentComingSoon") : t("readingMaterial.bookNotFound")}
          actionLabel={t("readingMaterial.backToList")}
          onAction={goBack}
        />
      </Screen>
    );
  }

  const total = book.sections.length;
  const section = book.sections[currentIndex];
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex < total - 1;
  const fontScale = READER_FONT_STEPS[fontStep];
  const size = readerFontSizes(tabletScale, fontScale);
  const locked = isSectionLocked(book.id, currentIndex);
  const bookmarked = bookmarks.has(section.id);

  const toggleBookmark = () =>
    setBookmarks((prev) => {
      const next = new Set(prev);
      if (next.has(section.id)) next.delete(section.id);
      else next.add(section.id);
      return next;
    });

  return (
    <Screen
      edges={["top", "bottom"]}
      padded={false}
      header={
        <>
          <Header
            title={book.title}
            onBack={goBack}
            right={
              <IconButton
                icon={ListTree}
                accessibilityLabel={t("readingMaterial.contents")}
                onPress={() => setTocVisible(true)}
              />
            }
          />
          <ReaderToolbar
            current={currentIndex}
            total={total}
            canDecreaseFont={fontStep > 0}
            canIncreaseFont={fontStep < READER_FONT_STEPS.length - 1}
            onDecreaseFont={() => setFontStep((s) => Math.max(0, s - 1))}
            onIncreaseFont={() => setFontStep((s) => Math.min(READER_FONT_STEPS.length - 1, s + 1))}
            bookmarked={bookmarked}
            onToggleBookmark={toggleBookmark}
          />
        </>
      }
      footer={
        <ScreenFooter>
          <View className="flex-row gap-3">
            <View className="flex-1">
              <Button
                title={t("readingMaterial.previous")}
                variant="secondary"
                icon={ChevronLeft}
                onPress={() => goTo(currentIndex - 1)}
                disabled={!hasPrev}
              />
            </View>
            <View className="flex-1">
              {hasNext ? (
                <Button title={t("readingMaterial.next")} iconRight={ChevronRight} onPress={() => goTo(currentIndex + 1)} />
              ) : (
                <Button title={t("readingMaterial.finish")} icon={Check} onPress={goBack} />
              )}
            </View>
          </View>
        </ScreenFooter>
      }
    >
      <ScrollView
        ref={scrollRef}
        className="flex-1"
        contentContainerClassName="items-center px-screen pb-10 pt-5"
        showsVerticalScrollIndicator={false}
      >
        <View className="w-full max-w-[680px]">
          <Text variant="label" tone="primary">
            {t("readingMaterial.section")} {section.number}
          </Text>
          <Text accessibilityRole="header" weight="bold" className="mt-1" style={{ fontSize: size.title }}>
            {section.title}
          </Text>
          {section.summary ? (
            <Text tone="muted" className="mt-2" style={{ fontSize: size.note }}>
              {section.summary}
            </Text>
          ) : null}
          <Divider className="my-5" />

          {locked ? (
            <LockedSectionTeaser
              section={section}
              fontScale={fontScale}
              onUnlock={() => navigation.navigate("PaywallScreen")}
            />
          ) : (
            section.blocks.map((block, i) => <ContentBlockRenderer key={i} block={block} fontScale={fontScale} />)
          )}

          {currentIndex === 0 && book.sourceNote ? (
            <Text variant="caption" tone="subtle" className="mt-2">
              {book.sourceNote}
            </Text>
          ) : null}
        </View>
      </ScrollView>

      <TableOfContents
        book={book}
        currentIndex={currentIndex}
        visible={tocVisible}
        onClose={() => setTocVisible(false)}
        onSelect={goTo}
      />
    </Screen>
  );
}
