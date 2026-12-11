import type { Book, ContentBlock } from "@/types/reading-material";

/** Max width of the reading column on tablets (comfortable line length). */
export const READER_MAX_WIDTH = 680;

/** Font-size multipliers offered by the reader's A− / A+ control. */
export const READER_FONT_STEPS = [0.9, 1, 1.12, 1.25, 1.4] as const;
export const READER_DEFAULT_FONT_STEP = 1;

/**
 * Reader type scale in dp. `tabletScale` comes from `useTabletScale().fontScale`
 * and `step` is the user's A−/A+ multiplier. Line height (≈1.6×) is added by <Text>.
 */
export function readerFontSizes(tabletScale: number, step: number) {
  const s = (n: number) => Math.round(n * tabletScale * step);
  return {
    title: s(26),
    heading: s(22),
    subheading: s(19),
    body: s(17),
    note: s(16),
    table: s(15),
    caption: s(13),
  };
}

export type ReaderFontSizes = ReturnType<typeof readerFontSizes>;

function blockText(block: ContentBlock): string {
  switch (block.type) {
    case "paragraph":
    case "heading":
    case "subheading":
    case "note":
      return block.text;
    case "bullets":
    case "numbered":
      return block.items.join(" ");
    case "table":
      return [...block.headers, ...block.rows.flat()].join(" ");
    case "image":
      return block.caption ?? "";
    default:
      return "";
  }
}

/** Approximate words read per minute for Amharic study text. */
const WORDS_PER_MINUTE = 120;

/** Reading time estimate (minutes) derived from the book's actual word count. */
export function estimateReadingMinutes(book: Book): number {
  let words = 0;
  for (const section of book.sections) {
    words += section.title.split(/\s+/).length;
    for (const block of section.blocks) {
      const text = blockText(block).trim();
      if (text) words += text.split(/\s+/).length;
    }
  }
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
}
