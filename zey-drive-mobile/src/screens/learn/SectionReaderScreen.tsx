import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { Bookmark, BookmarkCheck, FileX, Type } from "lucide-react-native";
import {
  Badge,
  ErrorState,
  Header,
  IconButton,
  LockOverlay,
  Screen,
  ScreenFooter,
  Skeleton,
  Text,
} from "@/components/ui";
import { MarkdownView, firstParagraph } from "@/components/markdown/MarkdownView";
import { FontSizeControl, PracticeSectionCard, SectionPager } from "@/components/learn/ReaderParts";
import { loadFontScale, loadReader } from "@/components/learn/queries";
import { lineHeightFor } from "@/config/theme";
import {
  META,
  isSectionLocked,
  isTopicLocked,
  setMeta,
  startPractice,
  useActiveLicenceCategory,
  useEntitlement,
  useLocalQuery,
  userRepo,
} from "@/offline";
import { haptics } from "@/utils/haptics";
import type { AppNavigation, RootStackParamList } from "@/navigation/types";

const SAVE_INTERVAL_MS = 1000;
const COMPLETE_AT = 0.95;

/** Offline section reader (content.db), with progress, bookmarks and the locked teaser. */
export function SectionReaderScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();
  const { sectionId } = useRoute<RouteProp<RootStackParamList, "SectionReader">>().params;
  const { lcId } = useActiveLicenceCategory();
  const ent = useEntitlement();
  const { data, loading, error, refetch } = useLocalQuery(() => loadReader(sectionId), [sectionId], ["content"]);
  const { data: storedScale } = useLocalQuery(loadFontScale, [], []);

  const [fontScale, setFontScale] = useState<number | null>(null);
  const [showFont, setShowFont] = useState(false);
  const [bookmarked, setBookmarked] = useState<boolean | null>(null);
  const [startingPractice, setStartingPractice] = useState(false);
  const scale = fontScale ?? storedScale ?? 1;

  const section = data?.section ?? null;
  const locked = section ? isSectionLocked(ent, section) : false;
  const isBookmarked = bookmarked ?? data?.bookmarked ?? false;

  const teaser = useMemo(() => (section && locked ? firstParagraph(section.bodyMd) : null), [section, locked]);

  // ── Reading progress (throttled; flushed on leave) ──────────────────
  const progressRef = useRef({ fraction: 0, lastSaved: 0, dirty: false });
  const viewport = useRef({ height: 0, content: 0 });

  const flush = useCallback(() => {
    const p = progressRef.current;
    if (!section || locked || !p.dirty) return;
    p.dirty = false;
    p.lastSaved = Date.now();
    userRepo
      .saveReadingProgress(section.id, section.bookId, p.fraction, p.fraction >= COMPLETE_AT)
      .catch(() => {});
  }, [section, locked]);

  const track = useCallback(
    (fraction: number) => {
      const p = progressRef.current;
      const f = Math.max(0, Math.min(1, fraction));
      if (f <= p.fraction + 0.01 && !(f >= COMPLETE_AT && p.fraction < COMPLETE_AT)) return;
      p.fraction = Math.max(p.fraction, f);
      p.dirty = true;
      if (Date.now() - p.lastSaved >= SAVE_INTERVAL_MS || p.fraction >= COMPLETE_AT) flush();
    },
    [flush],
  );

  useEffect(() => {
    progressRef.current = { fraction: data?.progress ?? 0, lastSaved: 0, dirty: false };
  }, [sectionId, data?.progress]);

  useEffect(() => () => flush(), [flush]);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
    if (contentSize.height <= 0) return;
    track((contentOffset.y + layoutMeasurement.height) / contentSize.height);
  };

  const checkFits = () => {
    const v = viewport.current;
    // Short sections that fit on one screen count as read once opened.
    if (v.height > 0 && v.content > 0 && v.content <= v.height + 24) track(1);
  };

  // ── Actions ──────────────────────────────────────────────────────────
  const toggleBookmark = async () => {
    if (!section) return;
    const next = !isBookmarked;
    setBookmarked(next);
    haptics.selection();
    try {
      await userRepo.setBookmark(section.id, next);
    } catch {
      setBookmarked(!next);
    }
  };

  const changeFont = (v: number) => {
    setFontScale(v);
    setMeta(META.readerFontScale, v).catch(() => {});
  };

  const go = (id: number | undefined) => {
    if (id == null) return;
    flush();
    navigation.replace("SectionReader", { sectionId: id });
  };

  const questionCount = data?.questionIds.length ?? 0;
  const practiceLocked =
    !ent.premium &&
    (data?.questionTopicIds ?? []).every((q) => isTopicLocked(ent, q.topicId) && isTopicLocked(ent, q.level1TopicId));

  const practice = async () => {
    if (!section) return;
    if (practiceLocked) {
      navigation.navigate("PaywallScreen");
      return;
    }
    setStartingPractice(true);
    try {
      const session = await startPractice({
        mode: "section",
        sectionId: section.id,
        lcId,
        title: section.title,
        limit: 0,
        allowedTopicIds: ent.premium ? null : ent.freeTopicIds,
      });
      if (session) navigation.navigate("PracticeSession", { sessionId: session.id });
    } finally {
      setStartingPractice(false);
    }
  };

  const header = (
    <Header
      title={section ? t("learnOffline.lessonN", { number: section.lesson }) : ""}
      subtitle={section ? `${t("learnOffline.chapterN", { number: section.bookNumber })} · ${section.bookTitle}` : undefined}
      onBack={() => {
        flush();
        navigation.goBack();
      }}
      right={
        section ? (
          <View className="flex-row">
            <IconButton
              icon={Type}
              accessibilityLabel={t("learnOffline.fontSize")}
              variant={showFont ? "tonal" : "plain"}
              onPress={() => setShowFont((s) => !s)}
            />
            <IconButton
              icon={isBookmarked ? BookmarkCheck : Bookmark}
              accessibilityLabel={isBookmarked ? t("learnOffline.removeBookmark") : t("learnOffline.addBookmark")}
              variant={isBookmarked ? "tonal" : "plain"}
              onPress={toggleBookmark}
            />
          </View>
        ) : null
      }
    />
  );

  if ((error && !data) || (data && !section)) {
    return (
      <Screen header={header}>
        <ErrorState icon={FileX} title={t("learnOffline.sectionMissingTitle")} message={t("learnOffline.sectionMissing")} onRetry={refetch} />
      </Screen>
    );
  }

  const titleSize = Math.round(28 * Math.min(scale, 1.25));

  return (
    <Screen
      padded={false}
      header={header}
      footer={
        data && (data.prev || data.next) ? (
          <ScreenFooter className="px-2 pt-1 pb-2">
            <SectionPager prev={data.prev} next={data.next} onPrev={() => go(data.prev?.id)} onNext={() => go(data.next?.id)} />
          </ScreenFooter>
        ) : null
      }
    >
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-screen pb-10 pt-2 gap-5"
        onScroll={onScroll}
        scrollEventThrottle={250}
        onLayout={(e) => {
          viewport.current.height = e.nativeEvent.layout.height;
          checkFits();
        }}
        onContentSizeChange={(_w, h) => {
          viewport.current.content = h;
          checkFits();
        }}
      >
        {showFont ? <FontSizeControl value={scale} onChange={changeFont} /> : null}

        {loading && !data ? (
          <View className="gap-3">
            <Skeleton height={36} width="70%" />
            <Skeleton height={18} />
            <Skeleton height={18} />
            <Skeleton height={18} width="85%" />
            <Skeleton height={160} radius={16} />
          </View>
        ) : section ? (
          <>
            <View className="gap-2">
              <View className="flex-row flex-wrap items-center gap-2">
                <Badge label={t("learnOffline.lessonRef", { chapter: section.bookNumber, lesson: section.lesson })} tone="primary" />
                {section.isFree ? <Badge label={t("common.free")} tone="success" /> : null}
              </View>
              <Text weight="bold" style={{ fontSize: titleSize, lineHeight: lineHeightFor(titleSize) }} accessibilityRole="header">
                {section.title}
              </Text>
            </View>

            {locked ? (
              <LockOverlay
                title={t("learnOffline.lockedTitle")}
                message={t("learnOffline.lockedMessage")}
                onUnlock={() => navigation.navigate("PaywallScreen")}
              >
                {teaser && teaser.length ? <MarkdownView blocks={teaser} fontScale={scale} /> : null}
              </LockOverlay>
            ) : (
              <MarkdownView source={section.bodyMd} fontScale={scale} />
            )}

            {questionCount > 0 ? (
              <PracticeSectionCard count={questionCount} locked={practiceLocked} busy={startingPractice} onPress={practice} />
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
