/**
 * Read-only access to content.db (the pack mirror). All text is already in the
 * pack language. `lcId` filters by licence category; null = no filter.
 * A row with no licence links is available to every category (CONTRACT §2).
 */
import { type DB, getContentDb, isFtsAvailable, parseJson, placeholders } from "../db";
import type { PackMockTestConfig, PackSettings, QuestionType } from "../pack/types";

export interface LicenceCategoryRow {
  id: number;
  code: string;
  name: string;
  description: string;
  sort: number;
  isDefault: boolean;
}

export interface BookRow {
  id: number;
  code: string;
  number: string;
  title: string;
  sort: number;
  isFree: boolean;
  sectionCount: number;
  /** Sections open to everyone (own flag, or the chapter's). A paid chapter can have some. */
  freeSectionCount: number;
  firstSectionId: number | null;
}

export interface SectionRow {
  id: number;
  bookId: number;
  parentId: number | null;
  number: string;
  title: string;
  sort: number;
  isFree: boolean;
  ord: number;
  /** Lesson number inside the chapter (1, 2, 3 …), shown to learners. */
  lesson: number;
  /** 0 for top-level sections of a book. */
  depth: number;
}

/**
 * A section's lesson number: its place in its chapter's reading order (CONTRACT §3.3; the server's LessonNumbers
 * counts the same way). Learners see this; `number` ("1.1.2.3") is an internal key.
 */
function lessonSql(alias: string): string {
  return `(SELECT COUNT(*) FROM sections x WHERE x.book_id = ${alias}.book_id AND x.ord <= ${alias}.ord) AS lesson`;
}

/** Packs made before December 2026 end each explanation with the internal section number ("(📖 1.1.1)"). */
function withoutSourceNote(text: string): string {
  return text.replace(/\s*\(📖[^)]*\)\s*$/, "");
}

/** "Chapter {bookNumber} · Lesson {lesson}" */
export interface LessonRef {
  bookNumber: string;
  lesson: number;
}

export interface SectionDetail extends SectionRow {
  bodyMd: string;
  bookTitle: string;
  bookNumber: string;
}

export interface TopicRow {
  id: number;
  code: string;
  parentId: number | null;
  name: string;
  description: string;
  icon: string | null;
  sort: number;
  isFree: boolean;
  /** Free because it or its parent is free (CONTRACT §3 free rules). */
  effectiveFree: boolean;
  /** Questions in this topic, plus its children for a level-1 topic. */
  questionCount: number;
  childCount: number;
}

export interface OptionRow {
  id: number;
  questionId: number;
  position: number;
  text: string;
  isCorrect: boolean;
  mediaKey: string | null;
}

export interface QuestionRow {
  id: number;
  code: string;
  topicId: number;
  level1TopicId: number;
  type: QuestionType;
  difficulty: number;
  shuffleOptions: boolean;
  mediaKey: string | null;
  text: string;
  explanation: string;
  isFree: boolean;
  options: OptionRow[];
  sectionIds: number[];
  /** Primary book section (first of sectionIds), for "Read in the handbook". */
  primarySection: (LessonRef & { id: number; title: string }) | null;
}

export interface BankQuestion {
  id: number;
  topicId: number;
  level1TopicId: number;
  type: QuestionType;
  shuffleOptions: boolean;
  optionIds: number[];
}

export interface SignCategoryRow {
  id: number;
  code: string;
  name: string;
  description: string;
  sort: number;
  mediaKey: string | null;
  signCount: number;
  /** Signs open to everyone (their handbook section is free). 0 = the whole category is Premium. */
  freeSignCount: number;
}

export interface SignRow {
  id: number;
  categoryId: number;
  code: string;
  name: string;
  description: string;
  mediaKey: string | null;
  sectionId: number | null;
  /** Where the sign is taught; null when it has no handbook section. */
  section: LessonRef | null;
  /** Free when its handbook section is free (a sign without a section is free). */
  isFree: boolean;
  sort: number;
}

export interface SearchHit {
  kind: "section" | "question" | "sign";
  refId: number;
  title: string;
  snippet: string;
  /**
   * What the lock rules need (offline/entitlement.ts `isSearchHitLocked`): a section's or sign's free flag and
   * book, a question's topics. A locked hit shows no snippet, so search never reads out Premium text.
   */
  access: { isFree: boolean; bookId?: number; topicId?: number; level1TopicId?: number };
}

const bool = (v: unknown) => v === 1 || v === true;

function lcFilter(alias: string, joinTable: string, fk: string, lcId: number | null): { sql: string; params: number[] } {
  if (lcId == null) return { sql: "1=1", params: [] };
  return {
    sql: `(NOT EXISTS (SELECT 1 FROM ${joinTable} j WHERE j.${fk} = ${alias}.id)
           OR EXISTS (SELECT 1 FROM ${joinTable} j WHERE j.${fk} = ${alias}.id AND j.licence_category_id = ?))`,
    params: [lcId],
  };
}

// ── Pack metadata ─────────────────────────────────────────────────────

export async function getPackSettings(): Promise<PackSettings> {
  const db = await getContentDb();
  const row = await db.getFirstAsync<{ value: string }>("SELECT value FROM pack_meta WHERE key = 'settings'");
  const s = parseJson<Partial<PackSettings>>(row?.value, {});
  return { maxOptions: s.maxOptions ?? 4, freeMockTests: s.freeMockTests ?? 1 };
}

// ── Licence categories ────────────────────────────────────────────────

export async function listLicenceCategories(): Promise<LicenceCategoryRow[]> {
  const db = await getContentDb();
  const rows = await db.getAllAsync<any>("SELECT * FROM licence_categories ORDER BY sort, id");
  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    name: r.name,
    description: r.description ?? "",
    sort: r.sort,
    isDefault: bool(r.is_default),
  }));
}

export async function getDefaultLicenceCategory(): Promise<LicenceCategoryRow | null> {
  const all = await listLicenceCategories();
  return all.find((c) => c.isDefault) ?? all[0] ?? null;
}

// ── Books and sections ────────────────────────────────────────────────

export async function listBooks(lcId: number | null = null): Promise<BookRow[]> {
  const db = await getContentDb();
  const f = lcFilter("b", "book_licences", "book_id", lcId);
  const rows = await db.getAllAsync<any>(
    `SELECT b.*, (SELECT COUNT(*) FROM sections s WHERE s.book_id = b.id) AS section_count,
            (SELECT COUNT(*) FROM sections s WHERE s.book_id = b.id AND s.is_free = 1) AS free_section_count,
            (SELECT s.id FROM sections s WHERE s.book_id = b.id ORDER BY s.ord LIMIT 1) AS first_section_id
       FROM books b WHERE ${f.sql} ORDER BY b.sort, b.id`,
    ...f.params,
  );
  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    number: r.number,
    title: r.title,
    sort: r.sort,
    isFree: bool(r.is_free),
    sectionCount: r.section_count ?? 0,
    freeSectionCount: r.free_section_count ?? 0,
    firstSectionId: r.first_section_id ?? null,
  }));
}

export async function getBook(bookId: number): Promise<BookRow | null> {
  const all = await listBooks(null);
  return all.find((b) => b.id === bookId) ?? null;
}

function withDepth(rows: any[]): SectionRow[] {
  const parent = new Map<number, number | null>(rows.map((r) => [r.id, r.parent_id ?? null]));
  const depthOf = (id: number): number => {
    let d = 0;
    let p = parent.get(id) ?? null;
    while (p != null && d < 10) {
      d++;
      p = parent.get(p) ?? null;
    }
    return d;
  };
  return rows.map((r) => ({
    id: r.id,
    bookId: r.book_id,
    parentId: r.parent_id ?? null,
    number: r.number,
    title: r.title,
    sort: r.sort,
    isFree: bool(r.is_free),
    ord: r.ord,
    lesson: r.lesson,
    depth: depthOf(r.id),
  }));
}

/** Sections of a book in reading order (depth-first), without bodies. */
export async function listSections(bookId: number, lcId: number | null = null): Promise<SectionRow[]> {
  const db = await getContentDb();
  const f = lcFilter("s", "section_licences", "section_id", lcId);
  const rows = await db.getAllAsync<any>(
    `SELECT s.id, s.book_id, s.parent_id, s.number, s.title, s.sort, s.is_free, s.ord, ${lessonSql("s")}
       FROM sections s WHERE s.book_id = ? AND ${f.sql} ORDER BY s.ord`,
    bookId,
    ...f.params,
  );
  return withDepth(rows);
}

/** Every section (no bodies), for progress roll-ups. */
export async function listAllSections(): Promise<SectionRow[]> {
  const db = await getContentDb();
  const rows = await db.getAllAsync<any>(
    `SELECT s.id, s.book_id, s.parent_id, s.number, s.title, s.sort, s.is_free, s.ord, ${lessonSql("s")} FROM sections s ORDER BY s.ord`,
  );
  return withDepth(rows);
}

export async function getSection(sectionId: number): Promise<SectionDetail | null> {
  const db = await getContentDb();
  const r = await db.getFirstAsync<any>(
    `SELECT s.*, b.title AS book_title, b.number AS book_number, ${lessonSql("s")} FROM sections s
       JOIN books b ON b.id = s.book_id WHERE s.id = ?`,
    sectionId,
  );
  if (!r) return null;
  const siblings = await listSections(r.book_id);
  const depth = siblings.find((x) => x.id === r.id)?.depth ?? 0;
  return {
    id: r.id,
    bookId: r.book_id,
    parentId: r.parent_id ?? null,
    number: r.number,
    title: r.title,
    sort: r.sort,
    isFree: bool(r.is_free),
    ord: r.ord,
    lesson: r.lesson,
    depth,
    bodyMd: r.body_md ?? "",
    bookTitle: r.book_title,
    bookNumber: r.book_number,
  };
}

export async function getSectionIdByNumber(number: string): Promise<number | null> {
  const db = await getContentDb();
  const r = await db.getFirstAsync<{ id: number }>("SELECT id FROM sections WHERE number = ?", number);
  return r?.id ?? null;
}

/** Previous / next section in global reading order (crosses chapter boundaries). */
export async function getAdjacentSections(
  sectionId: number,
): Promise<{ prev: SectionRow | null; next: SectionRow | null }> {
  const db = await getContentDb();
  const cur = await db.getFirstAsync<{ ord: number }>("SELECT ord FROM sections WHERE id = ?", sectionId);
  if (!cur) return { prev: null, next: null };
  const cols = `s.id, s.book_id, s.parent_id, s.number, s.title, s.sort, s.is_free, s.ord, ${lessonSql("s")}`;
  const prev = await db.getFirstAsync<any>(`SELECT ${cols} FROM sections s WHERE s.ord < ? ORDER BY s.ord DESC LIMIT 1`, cur.ord);
  const next = await db.getFirstAsync<any>(`SELECT ${cols} FROM sections s WHERE s.ord > ? ORDER BY s.ord ASC LIMIT 1`, cur.ord);
  const map = (r: any) => (r ? { ...withDepth([r])[0], depth: 0 } : null);
  return { prev: map(prev), next: map(next) };
}

// ── Topics and questions ──────────────────────────────────────────────

async function topicRows(lcId: number | null): Promise<TopicRow[]> {
  const db = await getContentDb();
  const f = lcFilter("t", "topic_licences", "topic_id", lcId);
  const rows = await db.getAllAsync<any>(
    `SELECT t.*, (SELECT COUNT(*) FROM questions q WHERE q.topic_id = t.id) AS own_count
       FROM topics t WHERE ${f.sql} ORDER BY t.sort, t.id`,
    ...f.params,
  );
  const byId = new Map<number, any>(rows.map((r) => [r.id, r]));
  return rows.map((r) => {
    const children = rows.filter((c) => c.parent_id === r.id);
    const parent = r.parent_id != null ? byId.get(r.parent_id) : null;
    return {
      id: r.id,
      code: r.code,
      parentId: r.parent_id ?? null,
      name: r.name,
      description: r.description ?? "",
      icon: r.icon ?? null,
      sort: r.sort,
      isFree: bool(r.is_free),
      effectiveFree: bool(r.is_free) || (parent ? bool(parent.is_free) : false),
      questionCount: (r.own_count ?? 0) + children.reduce((n, c) => n + (c.own_count ?? 0), 0),
      childCount: children.length,
    };
  });
}

/** Topics at one level: parentId null = level 1. */
export async function listTopics(parentId: number | null, lcId: number | null = null): Promise<TopicRow[]> {
  const all = await topicRows(lcId);
  return all.filter((t) => t.parentId === parentId);
}

export async function listAllTopics(lcId: number | null = null): Promise<TopicRow[]> {
  return topicRows(lcId);
}

export async function getTopic(topicId: number): Promise<TopicRow | null> {
  const all = await topicRows(null);
  return all.find((t) => t.id === topicId) ?? null;
}

/** Available question ids for a licence category; topic and its level-1 parent must both be available. */
export async function listQuestionIds(opts: {
  lcId?: number | null;
  topicId?: number | null;
  /** include questions of child topics when topicId is level 1 (default true) */
  includeChildren?: boolean;
  limitToIds?: number[];
}): Promise<number[]> {
  const db = await getContentDb();
  const lc = opts.lcId ?? null;
  const topics = await topicRows(lc);
  const available = new Set(
    topics.filter((t) => t.parentId == null || topics.some((p) => p.id === t.parentId)).map((t) => t.id),
  );
  let topicIds = Array.from(available);
  if (opts.topicId != null) {
    const includeChildren = opts.includeChildren ?? true;
    topicIds = topicIds.filter(
      (id) => id === opts.topicId || (includeChildren && topics.find((t) => t.id === id)?.parentId === opts.topicId),
    );
  }
  if (topicIds.length === 0) return [];
  const params: number[] = [...topicIds];
  let extra = "";
  if (opts.limitToIds) {
    if (opts.limitToIds.length === 0) return [];
    extra = ` AND q.id IN (${placeholders(opts.limitToIds.length)})`;
    params.push(...opts.limitToIds);
  }
  const rows = await db.getAllAsync<{ id: number }>(
    `SELECT q.id FROM questions q WHERE q.topic_id IN (${placeholders(topicIds.length)})${extra} ORDER BY q.id`,
    ...params,
  );
  return rows.map((r) => r.id);
}

/** Full questions with options (by position) and section links, in the order of `ids`. */
export async function getQuestions(ids: number[]): Promise<QuestionRow[]> {
  if (ids.length === 0) return [];
  const db = await getContentDb();
  const out = new Map<number, QuestionRow>();
  for (let i = 0; i < ids.length; i += 400) {
    const chunk = ids.slice(i, i + 400);
    const ph = placeholders(chunk.length);
    const qs = await db.getAllAsync<any>(
      `SELECT q.*, COALESCE(t.parent_id, t.id) AS level1_topic_id FROM questions q
         LEFT JOIN topics t ON t.id = q.topic_id WHERE q.id IN (${ph})`,
      ...chunk,
    );
    const opts = await db.getAllAsync<any>(
      `SELECT * FROM options WHERE question_id IN (${ph}) ORDER BY question_id, position`,
      ...chunk,
    );
    const secs = await db.getAllAsync<any>(
      `SELECT qs.question_id, qs.section_id, qs.ord, s.title, b.number AS book_number, ${lessonSql("s")}
         FROM question_sections qs
         LEFT JOIN sections s ON s.id = qs.section_id LEFT JOIN books b ON b.id = s.book_id WHERE qs.question_id IN (${ph}) ORDER BY qs.question_id, qs.ord`,
      ...chunk,
    );
    for (const q of qs) {
      const qSecs = secs.filter((s) => s.question_id === q.id);
      const first = qSecs.find((s) => s.book_number != null);
      out.set(q.id, {
        id: q.id,
        code: q.code,
        topicId: q.topic_id,
        level1TopicId: q.level1_topic_id ?? q.topic_id,
        type: q.type,
        difficulty: q.difficulty,
        shuffleOptions: bool(q.shuffle_options),
        mediaKey: q.media_key ?? null,
        text: q.text,
        explanation: withoutSourceNote(q.explanation ?? ""),
        isFree: bool(q.is_free),
        options: opts
          .filter((o) => o.question_id === q.id)
          .map((o) => ({
            id: o.id,
            questionId: o.question_id,
            position: o.position,
            text: o.text,
            isCorrect: bool(o.is_correct),
            mediaKey: o.media_key ?? null,
          })),
        sectionIds: qSecs.map((s) => s.section_id),
        primarySection: first ? { id: first.section_id, bookNumber: first.book_number, lesson: first.lesson, title: first.title } : null,
      });
    }
  }
  return ids.map((id) => out.get(id)).filter((q): q is QuestionRow => !!q);
}

/** The mock-test bank for a licence category (CONTRACT §5 inputs). */
export async function getQuestionBank(lcId: number | null): Promise<BankQuestion[]> {
  const ids = await listQuestionIds({ lcId });
  if (ids.length === 0) return [];
  const db = await getContentDb();
  const rows: any[] = [];
  const opts: any[] = [];
  for (let i = 0; i < ids.length; i += 400) {
    const chunk = ids.slice(i, i + 400);
    const ph = placeholders(chunk.length);
    rows.push(
      ...(await db.getAllAsync<any>(
        `SELECT q.id, q.topic_id, q.type, q.shuffle_options, COALESCE(t.parent_id, t.id) AS level1
           FROM questions q LEFT JOIN topics t ON t.id = q.topic_id WHERE q.id IN (${ph})`,
        ...chunk,
      )),
    );
    opts.push(
      ...(await db.getAllAsync<any>(
        `SELECT id, question_id FROM options WHERE question_id IN (${ph}) ORDER BY question_id, position`,
        ...chunk,
      )),
    );
  }
  const optsByQ = new Map<number, number[]>();
  for (const o of opts) {
    const list = optsByQ.get(o.question_id) ?? [];
    list.push(o.id);
    optsByQ.set(o.question_id, list);
  }
  return rows.map((r) => ({
    id: r.id,
    topicId: r.topic_id,
    level1TopicId: r.level1 ?? r.topic_id,
    type: r.type,
    shuffleOptions: bool(r.shuffle_options),
    optionIds: optsByQ.get(r.id) ?? [],
  }));
}

/** Questions that link to a section (for "practice this section"). */
export async function listQuestionIdsForSection(sectionId: number): Promise<number[]> {
  const db = await getContentDb();
  const rows = await db.getAllAsync<{ question_id: number }>(
    "SELECT question_id FROM question_sections WHERE section_id = ? ORDER BY question_id",
    sectionId,
  );
  return rows.map((r) => r.question_id);
}

// ── Mock-test configs ─────────────────────────────────────────────────

export interface MockConfigRow extends PackMockTestConfig {
  /** true when this config belongs to another (the default) licence category. */
  isFallback: boolean;
}

/** Config for a licence category, falling back to the default category's config. */
export async function getMockConfig(lcId: number | null): Promise<MockConfigRow | null> {
  const db = await getContentDb();
  const map = (r: any, isFallback: boolean): MockConfigRow => ({
    id: r.id,
    licenceCategoryId: r.licence_category_id,
    totalQuestions: r.total_questions,
    durationMinutes: r.duration_minutes,
    passMark: r.pass_mark,
    topicWeights: parseJson<Record<string, number>>(r.topic_weights, {}),
    avoidRecentSessions: r.avoid_recent_sessions ?? 0,
    isFallback,
  });
  if (lcId != null) {
    const own = await db.getFirstAsync<any>("SELECT * FROM mock_configs WHERE licence_category_id = ? ORDER BY id LIMIT 1", lcId);
    if (own) return map(own, false);
  }
  const def = await db.getFirstAsync<any>(
    `SELECT m.* FROM mock_configs m JOIN licence_categories lc ON lc.id = m.licence_category_id
      ORDER BY lc.is_default DESC, lc.sort, m.id LIMIT 1`,
  );
  if (def) return map(def, lcId != null);
  const any = await db.getFirstAsync<any>("SELECT * FROM mock_configs ORDER BY id LIMIT 1");
  return any ? map(any, lcId != null) : null;
}

// ── Traffic signs ─────────────────────────────────────────────────────

export async function listSignCategories(): Promise<SignCategoryRow[]> {
  const db = await getContentDb();
  const rows = await db.getAllAsync<any>(
    `SELECT c.*, (SELECT COUNT(*) FROM signs s WHERE s.category_id = c.id) AS sign_count,
            (SELECT COUNT(*) FROM signs s LEFT JOIN sections x ON x.id = s.section_id
              WHERE s.category_id = c.id AND (s.section_id IS NULL OR x.is_free = 1)) AS free_sign_count,
            (SELECT s.media_key FROM signs s WHERE s.category_id = c.id AND s.media_key IS NOT NULL
              ORDER BY s.sort, s.id LIMIT 1) AS first_sign_media_key
       FROM sign_categories c ORDER BY c.sort, c.id`,
  );
  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    name: r.name,
    description: r.description ?? "",
    sort: r.sort,
    // No cover set in the back office: show the category's first sign, like the website.
    mediaKey: r.media_key ?? r.first_sign_media_key ?? null,
    signCount: r.sign_count ?? 0,
    freeSignCount: r.free_sign_count ?? 0,
  }));
}

function mapSign(r: any): SignRow {
  return {
    id: r.id,
    categoryId: r.category_id,
    code: r.code,
    name: r.name,
    description: r.description ?? "",
    mediaKey: r.media_key ?? null,
    sectionId: r.section_id ?? null,
    section: r.book_number != null ? { bookNumber: r.book_number, lesson: r.lesson } : null,
    isFree: r.section_id == null ? true : bool(r.section_is_free),
    sort: r.sort,
  };
}

const SIGN_SELECT = `SELECT s.*, sec.is_free AS section_is_free, b.number AS book_number, ${lessonSql("sec")}
  FROM signs s LEFT JOIN sections sec ON sec.id = s.section_id LEFT JOIN books b ON b.id = sec.book_id`;

export async function listSigns(categoryId: number | null = null): Promise<SignRow[]> {
  const db = await getContentDb();
  const rows = await db.getAllAsync<any>(
    `${SIGN_SELECT}
      ${categoryId != null ? "WHERE s.category_id = ?" : ""} ORDER BY s.category_id, s.sort, s.id`,
    ...(categoryId != null ? [categoryId] : []),
  );
  return rows.map(mapSign);
}

export async function getSign(signId: number): Promise<SignRow | null> {
  const db = await getContentDb();
  const r = await db.getFirstAsync<any>(
    `${SIGN_SELECT} WHERE s.id = ?`,
    signId,
  );
  return r ? mapSign(r) : null;
}

// ── Search (FTS5 with a LIKE fallback) ────────────────────────────────

function snippetOf(text: string, term: string, radius = 60): string {
  const plain = text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/[#>*|`_]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const i = plain.indexOf(term);
  if (i < 0) return plain.slice(0, radius * 2);
  const start = Math.max(0, i - radius);
  return (start > 0 ? "…" : "") + plain.slice(start, i + term.length + radius) + "…";
}

/** Amharic-friendly search over section titles/bodies, question text and signs. */
export async function search(query: string, limit = 40): Promise<SearchHit[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const db = await getContentDb();
  const terms = q.split(/\s+/).filter(Boolean).slice(0, 6);
  const firstTerm = terms[0];
  let rows: { kind: string; ref_id: number; title: string; body: string }[] = [];

  if (isFtsAvailable()) {
    const match = terms.map((t) => `"${t.replace(/"/g, '""')}"*`).join(" ");
    try {
      rows = await db.getAllAsync<any>(
        "SELECT kind, ref_id, title, body FROM search_fts WHERE search_fts MATCH ? ORDER BY rank LIMIT ?",
        match,
        limit,
      );
    } catch {
      rows = [];
    }
  }
  // Amharic words carry prefixes (የ, በ, ለ…), so token-prefix matching can miss: fall back to substring.
  if (rows.length === 0) {
    const like = `%${firstTerm.replace(/[%_]/g, "")}%`;
    const secs = await db.getAllAsync<any>(
      "SELECT 'section' AS kind, id AS ref_id, title AS title, body_md AS body FROM sections WHERE title LIKE ? OR body_md LIKE ? ORDER BY ord LIMIT ?",
      like,
      like,
      limit,
    );
    const qs = await db.getAllAsync<any>(
      "SELECT 'question' AS kind, id AS ref_id, '' AS title, text AS body FROM questions WHERE text LIKE ? LIMIT ?",
      like,
      Math.ceil(limit / 2),
    );
    const sg = await db.getAllAsync<any>(
      "SELECT 'sign' AS kind, id AS ref_id, name AS title, description AS body FROM signs WHERE name LIKE ? OR description LIKE ? LIMIT ?",
      like,
      like,
      Math.ceil(limit / 2),
    );
    rows = [...secs, ...sg, ...qs].filter((r) =>
      terms.every((t) => `${r.title} ${r.body}`.includes(t)),
    );
  }
  const picked = rows.slice(0, limit);
  const idsOf = (kind: string) => picked.filter((r) => r.kind === kind).map((r) => Number(r.ref_id));
  const access = await searchAccess(db, idsOf("section"), idsOf("sign"), idsOf("question"));
  return picked.map((r) => ({
    kind: r.kind as SearchHit["kind"],
    refId: Number(r.ref_id),
    // The search index of installed packs holds "1.1.2 Title"; learners see the plain title.
    title: (r.title || "").replace(/^\d+(\.\d+)+ /, ""),
    snippet: snippetOf(withoutSourceNote(r.body || ""), firstTerm),
    // Unknown rows count as Premium: better a hidden snippet than a leaked one.
    access: access.get(`${r.kind}:${Number(r.ref_id)}`) ?? { isFree: false },
  }));
}

async function searchAccess(
  db: DB,
  sectionIds: number[],
  signIds: number[],
  questionIds: number[],
): Promise<Map<string, SearchHit["access"]>> {
  const out = new Map<string, SearchHit["access"]>();
  if (sectionIds.length) {
    const rows = await db.getAllAsync<any>(
      `SELECT id, is_free, book_id FROM sections WHERE id IN (${placeholders(sectionIds.length)})`,
      ...sectionIds,
    );
    for (const r of rows) out.set(`section:${r.id}`, { isFree: bool(r.is_free), bookId: r.book_id });
  }
  if (signIds.length) {
    const rows = await db.getAllAsync<any>(
      `SELECT g.id, g.section_id, s.is_free FROM signs g LEFT JOIN sections s ON s.id = g.section_id
        WHERE g.id IN (${placeholders(signIds.length)})`,
      ...signIds,
    );
    for (const r of rows) out.set(`sign:${r.id}`, { isFree: r.section_id == null ? true : bool(r.is_free) });
  }
  if (questionIds.length) {
    const rows = await db.getAllAsync<any>(
      `SELECT q.id, q.topic_id, COALESCE(t.parent_id, t.id) AS level1 FROM questions q
         LEFT JOIN topics t ON t.id = q.topic_id WHERE q.id IN (${placeholders(questionIds.length)})`,
      ...questionIds,
    );
    for (const r of rows) {
      out.set(`question:${r.id}`, { isFree: false, topicId: r.topic_id, level1TopicId: r.level1 ?? r.topic_id });
    }
  }
  return out;
}
