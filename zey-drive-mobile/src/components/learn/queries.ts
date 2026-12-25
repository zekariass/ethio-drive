/**
 * Learn-feature queries composed from the content and user repositories.
 * Kept here (not in src/offline) so the core layer stays feature-agnostic.
 */
import { META, getMetaNumber } from "@/offline/meta";
import * as content from "@/offline/repos/contentRepo";
import * as user from "@/offline/repos/userRepo";

export interface LibraryBook extends content.BookRow {
  completedCount: number;
  /** 0..1 share of sections completed */
  progress: number;
}

export interface ContinueReading {
  sectionId: number;
  lesson: number;
  title: string;
  bookTitle: string;
  bookNumber: string;
  progress: number;
}

export interface LibraryData {
  books: LibraryBook[];
  continueReading: ContinueReading | null;
  bookmarkCount: number;
}

export async function loadLibrary(lcId: number | null): Promise<LibraryData> {
  const [books, progress, sections, lastRead, bookmarks] = await Promise.all([
    content.listBooks(lcId),
    user.getReadingProgressMap(),
    content.listAllSections(),
    user.getLastRead(),
    user.listBookmarkedSectionIds(),
  ]);
  const completedByBook = new Map<number, number>();
  for (const s of sections) {
    if (progress.get(s.id)?.completed) completedByBook.set(s.bookId, (completedByBook.get(s.bookId) ?? 0) + 1);
  }
  let continueReading: ContinueReading | null = null;
  if (lastRead) {
    const s = await content.getSection(lastRead.sectionId);
    if (s) {
      continueReading = {
        sectionId: s.id,
        lesson: s.lesson,
        title: s.title,
        bookTitle: s.bookTitle,
        bookNumber: s.bookNumber,
        progress: lastRead.progress,
      };
    }
  }
  return {
    books: books.map((b) => {
      const completedCount = completedByBook.get(b.id) ?? 0;
      return { ...b, completedCount, progress: b.sectionCount > 0 ? completedCount / b.sectionCount : 0 };
    }),
    continueReading,
    bookmarkCount: bookmarks.length,
  };
}

export interface TocData {
  book: content.BookRow | null;
  sections: content.SectionRow[];
  progress: Map<number, user.ReadingProgressRow>;
}

export async function loadToc(bookId: number, lcId: number | null): Promise<TocData> {
  const [book, sections, progress] = await Promise.all([
    content.getBook(bookId),
    content.listSections(bookId, lcId),
    user.getReadingProgressMap(),
  ]);
  return { book, sections, progress };
}

export interface ReaderData {
  section: content.SectionDetail | null;
  prev: content.SectionRow | null;
  next: content.SectionRow | null;
  bookmarked: boolean;
  questionIds: number[];
  /** level-1 + own topic ids of the linked questions (for lock checks) */
  questionTopicIds: { topicId: number; level1TopicId: number }[];
  progress: number;
}

export async function loadReader(sectionId: number): Promise<ReaderData> {
  const [section, adjacent, bookmarked, questionIds, progressMap] = await Promise.all([
    content.getSection(sectionId),
    content.getAdjacentSections(sectionId),
    user.isBookmarked(sectionId),
    content.listQuestionIdsForSection(sectionId),
    user.getReadingProgressMap(),
  ]);
  const qs = questionIds.length ? await content.getQuestions(questionIds) : [];
  return {
    section,
    prev: adjacent.prev,
    next: adjacent.next,
    bookmarked,
    questionIds,
    questionTopicIds: qs.map((q) => ({ topicId: q.topicId, level1TopicId: q.level1TopicId })),
    progress: progressMap.get(sectionId)?.progress ?? 0,
  };
}

export const FONT_SCALES = [0.875, 1, 1.125, 1.25, 1.4] as const;

export async function loadFontScale(): Promise<number> {
  const v = await getMetaNumber(META.readerFontScale);
  return v && v >= 0.75 && v <= 1.6 ? v : 1;
}

export interface BookmarkEntry {
  sectionId: number;
  lesson: number;
  title: string;
  bookTitle: string;
  bookNumber: string;
  bookId: number;
  isFree: boolean;
}

export async function loadBookmarks(): Promise<BookmarkEntry[]> {
  const ids = await user.listBookmarkedSectionIds();
  const out: BookmarkEntry[] = [];
  for (const id of ids) {
    const s = await content.getSection(id);
    if (s) {
      out.push({
        sectionId: s.id,
        lesson: s.lesson,
        title: s.title,
        bookTitle: s.bookTitle,
        bookNumber: s.bookNumber,
        bookId: s.bookId,
        isFree: s.isFree,
      });
    }
  }
  return out;
}

export interface SignDetailData {
  sign: content.SignRow | null;
  category: content.SignCategoryRow | null;
  prev: content.SignRow | null;
  next: content.SignRow | null;
  index: number;
  total: number;
}

export async function loadSignDetail(signId: number): Promise<SignDetailData> {
  const sign = await content.getSign(signId);
  if (!sign) return { sign: null, category: null, prev: null, next: null, index: 0, total: 0 };
  const [siblings, categories] = await Promise.all([content.listSigns(sign.categoryId), content.listSignCategories()]);
  const i = siblings.findIndex((s) => s.id === sign.id);
  return {
    sign,
    category: categories.find((c) => c.id === sign.categoryId) ?? null,
    prev: i > 0 ? siblings[i - 1] : null,
    next: i >= 0 && i < siblings.length - 1 ? siblings[i + 1] : null,
    index: i,
    total: siblings.length,
  };
}
