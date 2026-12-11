/**
 * Reading Material (ebook) domain types.
 *
 * The structure is intentionally generic so additional Ethiopian driving
 * theory reading materials can be registered later using the same shape.
 */

/** A single renderable content block inside a book section. */
export type ContentBlock =
  | { type: "paragraph"; text: string }
  | { type: "heading"; text: string }
  | { type: "subheading"; text: string }
  | { type: "bullets"; items: string[] }
  | { type: "numbered"; items: string[] }
  | { type: "table"; headers: string[]; rows: string[][] }
  | { type: "image"; pattern: string; caption?: string }
  | { type: "note"; text: string }
  | { type: "divider" };

/** A independently scrollable / readable section of a book. */
export interface BookSection {
  /** Stable unique id within the book (e.g. "1-3-1"). */
  id: string;
  /** Section number label as it appears in the source (e.g. "1.3.1"). */
  number: string;
  /** Section title (Amharic / source language). */
  title: string;
  /** Optional short summary shown in the table of contents. */
  summary?: string;
  /** Ordered content blocks for this section. */
  blocks: ContentBlock[];
}

/**
 * A group of sections in the table of contents.
 * Parent headings (e.g. "1.3", "1.4") are rendered as non-clickable group
 * labels; their children are the readable sections.
 */
export interface BookTocGroup {
  /** Group label (e.g. "1.3 የመንገድ አጠቃቀም ሕጎች"). */
  label: string;
  /** Section ids that belong to this group. */
  sectionIds: string[];
}

/** A complete ebook / reading material. */
export interface Book {
  /** Stable unique id (e.g. "ethiopian-driving-theory-1-3-1-4"). */
  id: string;
  /** Display title. */
  title: string;
  /** Short subtitle / description. */
  subtitle?: string;
  /** Optional source citation note. */
  sourceNote?: string;
  /** Total number of printed pages covered (for metadata). */
  pageRange?: string;
  /** Ordered list of sections. */
  sections: BookSection[];
  /** Table-of-contents grouping (optional — flat list when omitted). */
  tocGroups?: BookTocGroup[];
  /**
   * Whether the book's content is available to read.
   * Defaults to `true`. Set to `false` for placeholder library entries
   * whose sections will be authored later.
   */
  available?: boolean;
}
