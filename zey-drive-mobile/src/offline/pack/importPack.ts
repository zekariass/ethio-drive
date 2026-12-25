import * as SQLite from "expo-sqlite";
import {
  CONTENT_STAGING_DB_NAME,
  databaseFilePath,
  getContentDb,
  inTransaction,
  isFtsAvailable,
  type DB,
} from "../db";
import { CONTENT_TABLES, contentTablesSql } from "../db/schema";
import { SUPPORTED_PACK_FORMAT, type ContentPack, type PackSection } from "./types";

export type ImportProgress = (fraction: number) => void;

export class PackFormatError extends Error {}

const b = (v: boolean | null | undefined) => (v ? 1 : 0);

/** Validate the structural minimum before touching any database. */
export function assertPack(pack: unknown): asserts pack is ContentPack {
  const p = pack as Partial<ContentPack> | null;
  if (!p || typeof p !== "object") throw new PackFormatError("Pack is not an object");
  if (p.formatVersion !== SUPPORTED_PACK_FORMAT) {
    throw new PackFormatError(`Unsupported pack formatVersion ${String(p.formatVersion)}`);
  }
  if (typeof p.version !== "number") throw new PackFormatError("Pack has no version");
  const arrays: (keyof ContentPack)[] = [
    "licenceCategories",
    "topics",
    "books",
    "sections",
    "questions",
    "options",
    "trafficSignCategories",
    "trafficSigns",
    "mockTestConfigs",
  ];
  for (const key of arrays) {
    if (!Array.isArray(p[key])) throw new PackFormatError(`Pack field ${key} is not an array`);
  }
}

/**
 * Depth-first reading order: books by sort, then each section tree by sort. Lesson numbers count this order
 * (CONTRACT §3.3), so keep it in step with the server's LessonNumbers.
 */
export function computeSectionOrder(pack: Pick<ContentPack, "books" | "sections">): Map<number, number> {
  const byParent = new Map<string, PackSection[]>();
  for (const s of pack.sections) {
    const key = `${s.bookId}:${s.parentId ?? "root"}`;
    const list = byParent.get(key) ?? [];
    list.push(s);
    byParent.set(key, list);
  }
  const cmp = (a: PackSection, z: PackSection) =>
    a.sort - z.sort || a.number.localeCompare(z.number, undefined, { numeric: true });
  const order = new Map<number, number>();
  let i = 0;
  const walk = (bookId: number, parentId: number | null) => {
    const kids = (byParent.get(`${bookId}:${parentId ?? "root"}`) ?? []).slice().sort(cmp);
    for (const k of kids) {
      order.set(k.id, i++);
      walk(bookId, k.id);
    }
  };
  const books = pack.books.slice().sort((a, z) => a.sort - z.sort);
  for (const book of books) walk(book.id, null);
  // Orphans (parent missing) go last, still deterministic.
  for (const s of pack.sections) if (!order.has(s.id)) order.set(s.id, i++);
  return order;
}

async function insertAll(db: DB, schema: string, pack: ContentPack, onProgress?: ImportProgress) {
  const total =
    pack.licenceCategories.length +
    pack.topics.length +
    pack.books.length +
    pack.sections.length +
    pack.questions.length +
    pack.options.length +
    pack.trafficSignCategories.length +
    pack.trafficSigns.length +
    pack.mockTestConfigs.length +
    1;
  let done = 0;
  let lastReported = -1;
  const tick = (n = 1) => {
    done += n;
    const f = Math.min(1, done / total);
    if (onProgress && f - lastReported >= 0.02) {
      lastReported = f;
      onProgress(f);
    }
  };

  const s = schema;
  for (const t of CONTENT_TABLES) await db.execAsync(`DELETE FROM ${s}.${t};`);

  const run = async (sql: string, rows: unknown[][]) => {
    if (rows.length === 0) return;
    const stmt = await db.prepareAsync(sql);
    try {
      for (const r of rows) {
        await stmt.executeAsync(r as SQLite.SQLiteBindValue[]);
        tick();
      }
    } finally {
      await stmt.finalizeAsync();
    }
  };

  await run(`INSERT INTO ${s}.pack_meta (key, value) VALUES (?, ?)`, [
    ["version", String(pack.version)],
    ["lang", pack.lang],
    ["generatedAt", pack.generatedAt],
    ["formatVersion", String(pack.formatVersion)],
    ["settings", JSON.stringify(pack.settings ?? {})],
  ]);

  await run(
    `INSERT INTO ${s}.licence_categories (id, code, name, description, sort, is_default) VALUES (?,?,?,?,?,?)`,
    pack.licenceCategories.map((c) => [c.id, c.code, c.name, c.description ?? "", c.sort ?? 0, b(c.isDefault)]),
  );

  await run(
    `INSERT INTO ${s}.topics (id, code, parent_id, name, description, icon, sort, is_free) VALUES (?,?,?,?,?,?,?,?)`,
    pack.topics.map((t) => [t.id, t.code, t.parentId ?? null, t.name, t.description ?? "", t.icon ?? null, t.sort ?? 0, b(t.isFree)]),
  );
  await run(
    `INSERT OR IGNORE INTO ${s}.topic_licences (topic_id, licence_category_id) VALUES (?,?)`,
    pack.topics.flatMap((t) => (t.licenceCategoryIds ?? []).map((lc) => [t.id, lc])),
  );

  await run(
    `INSERT INTO ${s}.books (id, code, number, title, sort, is_free) VALUES (?,?,?,?,?,?)`,
    pack.books.map((x) => [x.id, x.code, x.number, x.title, x.sort ?? 0, b(x.isFree)]),
  );
  await run(
    `INSERT OR IGNORE INTO ${s}.book_licences (book_id, licence_category_id) VALUES (?,?)`,
    pack.books.flatMap((x) => (x.licenceCategoryIds ?? []).map((lc) => [x.id, lc])),
  );

  const order = computeSectionOrder(pack);
  await run(
    `INSERT INTO ${s}.sections (id, book_id, parent_id, number, title, body_md, sort, is_free, ord) VALUES (?,?,?,?,?,?,?,?,?)`,
    pack.sections.map((x) => [
      x.id,
      x.bookId,
      x.parentId ?? null,
      x.number,
      x.title,
      x.bodyMd ?? "",
      x.sort ?? 0,
      b(x.isFree),
      order.get(x.id) ?? 0,
    ]),
  );
  await run(
    `INSERT OR IGNORE INTO ${s}.section_licences (section_id, licence_category_id) VALUES (?,?)`,
    pack.sections.flatMap((x) => (x.licenceCategoryIds ?? []).map((lc) => [x.id, lc])),
  );

  await run(
    `INSERT INTO ${s}.questions (id, code, topic_id, type, difficulty, shuffle_options, media_key, text, explanation, is_free)
     VALUES (?,?,?,?,?,?,?,?,?,?)`,
    pack.questions.map((q) => [
      q.id,
      q.code,
      q.topicId,
      q.type,
      q.difficulty ?? 1,
      b(q.shuffleOptions !== false),
      q.mediaKey ?? null,
      q.text,
      q.explanation ?? "",
      b(q.isFree),
    ]),
  );
  await run(
    `INSERT OR IGNORE INTO ${s}.question_sections (question_id, section_id, ord) VALUES (?,?,?)`,
    pack.questions.flatMap((q) => (q.sectionIds ?? []).map((sid, i) => [q.id, sid, i])),
  );

  await run(
    `INSERT INTO ${s}.options (id, question_id, position, text, is_correct, media_key) VALUES (?,?,?,?,?,?)`,
    pack.options.map((o) => [o.id, o.questionId, o.position, o.text, b(o.isCorrect), o.mediaKey ?? null]),
  );

  await run(
    `INSERT INTO ${s}.sign_categories (id, code, name, description, sort, media_key) VALUES (?,?,?,?,?,?)`,
    pack.trafficSignCategories.map((c) => [c.id, c.code, c.name, c.description ?? "", c.sort ?? 0, c.mediaKey ?? null]),
  );
  await run(
    `INSERT INTO ${s}.signs (id, category_id, code, name, description, media_key, section_id, sort) VALUES (?,?,?,?,?,?,?,?)`,
    pack.trafficSigns.map((x) => [
      x.id,
      x.categoryId,
      x.code,
      x.name,
      x.description ?? "",
      x.mediaKey ?? null,
      x.sectionId ?? null,
      x.sort ?? 0,
    ]),
  );

  await run(
    `INSERT INTO ${s}.mock_configs (id, licence_category_id, total_questions, duration_minutes, pass_mark, topic_weights, avoid_recent_sessions)
     VALUES (?,?,?,?,?,?,?)`,
    pack.mockTestConfigs.map((c) => [
      c.id,
      c.licenceCategoryId,
      c.totalQuestions,
      c.durationMinutes,
      c.passMark,
      JSON.stringify(c.topicWeights ?? {}),
      c.avoidRecentSessions ?? 0,
    ]),
  );
  tick();
  onProgress?.(1);
}

/** Rebuild the FTS index from the main content tables (no-op without FTS5). */
async function rebuildSearchIndex(db: DB): Promise<void> {
  if (!isFtsAvailable()) return;
  await db.execAsync(`
    DELETE FROM search_fts;
    INSERT INTO search_fts (kind, ref_id, title, body)
      SELECT 'section', id, title, body_md FROM sections;
    INSERT INTO search_fts (kind, ref_id, title, body)
      SELECT 'question', id, '', text || ' ' || explanation FROM questions;
    INSERT INTO search_fts (kind, ref_id, title, body)
      SELECT 'sign', id, name, description FROM signs;
  `);
}

/**
 * Import a pack straight into content.db in one transaction (first launch).
 * Readers never see a half-imported pack: the transaction commits or rolls back.
 */
export async function importPackIntoContentDb(pack: ContentPack, onProgress?: ImportProgress): Promise<void> {
  assertPack(pack);
  const db = await getContentDb();
  await inTransaction(db, async () => {
    await insertAll(db, "main", pack, (f) => onProgress?.(f * 0.95));
    await rebuildSearchIndex(db);
  });
  onProgress?.(1);
}

/**
 * Update path: import into a separate staging database first (slow part, the
 * live pack stays readable), then copy into content.db in a single short
 * transaction (atomic swap) and drop the staging file.
 */
export async function importPackViaStaging(pack: ContentPack, onProgress?: ImportProgress): Promise<void> {
  assertPack(pack);
  await SQLite.deleteDatabaseAsync(CONTENT_STAGING_DB_NAME).catch(() => {});
  const staging = await SQLite.openDatabaseAsync(CONTENT_STAGING_DB_NAME);
  try {
    await staging.execAsync(contentTablesSql("main"));
    await staging.withTransactionAsync(async () => {
      await insertAll(staging, "main", pack, (f) => onProgress?.(f * 0.85));
    });
  } finally {
    await staging.closeAsync();
  }

  const db = await getContentDb();
  const path = databaseFilePath(CONTENT_STAGING_DB_NAME).replace(/'/g, "''");
  await db.execAsync(`ATTACH DATABASE '${path}' AS stg;`);
  try {
    await inTransaction(db, async () => {
      for (const table of CONTENT_TABLES) {
        const cols = await db.getAllAsync<{ name: string }>(`PRAGMA main.table_info(${table})`);
        const list = cols.map((c) => c.name).join(", ");
        await db.execAsync(`DELETE FROM main.${table}; INSERT INTO main.${table} (${list}) SELECT ${list} FROM stg.${table};`);
      }
      await rebuildSearchIndex(db);
    });
  } finally {
    await db.execAsync("DETACH DATABASE stg;").catch(() => {});
    await SQLite.deleteDatabaseAsync(CONTENT_STAGING_DB_NAME).catch(() => {});
  }
  onProgress?.(1);
}

/** Version of the pack currently in content.db, or null when empty. */
export async function getInstalledPackInfo(): Promise<{ version: number; lang: string; generatedAt: string | null } | null> {
  const db = await getContentDb();
  const rows = await db.getAllAsync<{ key: string; value: string }>("SELECT key, value FROM pack_meta");
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const v = Number(map.get("version"));
  if (!Number.isFinite(v) || !map.get("version")) return null;
  return { version: v, lang: map.get("lang") ?? "am", generatedAt: map.get("generatedAt") ?? null };
}
