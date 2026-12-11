/**
 * SQLite schemas for the two local databases.
 *
 *  - content.db: a replaceable mirror of the content pack (CONTRACT §4).
 *  - user.db:    the learner's own data (attempts, sessions, progress, outbox, lease).
 *
 * Both are versioned with `PRAGMA user_version`. Each entry of a MIGRATIONS
 * array upgrades from version i to i+1; never edit a shipped migration, append.
 */

/** Content tables, in dependency order. Used for import, swap and FTS rebuild. */
export const CONTENT_TABLES = [
  "pack_meta",
  "licence_categories",
  "topics",
  "topic_licences",
  "books",
  "book_licences",
  "sections",
  "section_licences",
  "questions",
  "question_sections",
  "options",
  "sign_categories",
  "signs",
  "mock_configs",
] as const;

const CONTENT_TABLES_SQL = `
CREATE TABLE IF NOT EXISTS pack_meta (key TEXT PRIMARY KEY NOT NULL, value TEXT);
CREATE TABLE IF NOT EXISTS licence_categories (
  id INTEGER PRIMARY KEY NOT NULL, code TEXT NOT NULL, name TEXT NOT NULL, description TEXT,
  sort INTEGER NOT NULL DEFAULT 0, is_default INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS topics (
  id INTEGER PRIMARY KEY NOT NULL, code TEXT NOT NULL, parent_id INTEGER, name TEXT NOT NULL,
  description TEXT, icon TEXT, sort INTEGER NOT NULL DEFAULT 0, is_free INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS idx_topics_parent ON topics(parent_id);
CREATE TABLE IF NOT EXISTS topic_licences (topic_id INTEGER NOT NULL, licence_category_id INTEGER NOT NULL,
  PRIMARY KEY (topic_id, licence_category_id));
CREATE TABLE IF NOT EXISTS books (
  id INTEGER PRIMARY KEY NOT NULL, code TEXT NOT NULL, number TEXT NOT NULL, title TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0, is_free INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS book_licences (book_id INTEGER NOT NULL, licence_category_id INTEGER NOT NULL,
  PRIMARY KEY (book_id, licence_category_id));
CREATE TABLE IF NOT EXISTS sections (
  id INTEGER PRIMARY KEY NOT NULL, book_id INTEGER NOT NULL, parent_id INTEGER, number TEXT NOT NULL,
  title TEXT NOT NULL, body_md TEXT NOT NULL DEFAULT '', sort INTEGER NOT NULL DEFAULT 0,
  is_free INTEGER NOT NULL DEFAULT 0, ord INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS idx_sections_book ON sections(book_id);
CREATE INDEX IF NOT EXISTS idx_sections_parent ON sections(parent_id);
CREATE INDEX IF NOT EXISTS idx_sections_number ON sections(number);
CREATE TABLE IF NOT EXISTS section_licences (section_id INTEGER NOT NULL, licence_category_id INTEGER NOT NULL,
  PRIMARY KEY (section_id, licence_category_id));
CREATE TABLE IF NOT EXISTS questions (
  id INTEGER PRIMARY KEY NOT NULL, code TEXT NOT NULL, topic_id INTEGER NOT NULL, type TEXT NOT NULL,
  difficulty INTEGER NOT NULL DEFAULT 1, shuffle_options INTEGER NOT NULL DEFAULT 1, media_key TEXT,
  text TEXT NOT NULL, explanation TEXT NOT NULL DEFAULT '', is_free INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS idx_questions_topic ON questions(topic_id);
CREATE TABLE IF NOT EXISTS question_sections (question_id INTEGER NOT NULL, section_id INTEGER NOT NULL,
  ord INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (question_id, section_id));
CREATE INDEX IF NOT EXISTS idx_qs_section ON question_sections(section_id);
CREATE TABLE IF NOT EXISTS options (
  id INTEGER PRIMARY KEY NOT NULL, question_id INTEGER NOT NULL, position INTEGER NOT NULL,
  text TEXT NOT NULL, is_correct INTEGER NOT NULL DEFAULT 0, media_key TEXT);
CREATE INDEX IF NOT EXISTS idx_options_question ON options(question_id);
CREATE TABLE IF NOT EXISTS sign_categories (
  id INTEGER PRIMARY KEY NOT NULL, code TEXT NOT NULL, name TEXT NOT NULL, description TEXT,
  sort INTEGER NOT NULL DEFAULT 0, media_key TEXT);
CREATE TABLE IF NOT EXISTS signs (
  id INTEGER PRIMARY KEY NOT NULL, category_id INTEGER NOT NULL, code TEXT NOT NULL, name TEXT NOT NULL,
  description TEXT, media_key TEXT, section_id INTEGER, sort INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS idx_signs_category ON signs(category_id);
CREATE INDEX IF NOT EXISTS idx_signs_section ON signs(section_id);
CREATE TABLE IF NOT EXISTS mock_configs (
  id INTEGER PRIMARY KEY NOT NULL, licence_category_id INTEGER NOT NULL, total_questions INTEGER NOT NULL,
  duration_minutes INTEGER NOT NULL, pass_mark INTEGER NOT NULL, topic_weights TEXT NOT NULL DEFAULT '{}',
  avoid_recent_sessions INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS idx_mock_configs_lc ON mock_configs(licence_category_id);
`;

/** Content tables in a given schema ("main" or an attached staging db). */
export function contentTablesSql(schema = "main"): string {
  if (schema === "main") return CONTENT_TABLES_SQL;
  return CONTENT_TABLES_SQL.replace(/CREATE (TABLE|INDEX) IF NOT EXISTS (\w+)/g, (_m, kind, name) =>
    `CREATE ${kind} IF NOT EXISTS ${schema}.${name}`,
  );
}

/** FTS5 search index; created separately so a missing FTS5 build only disables search ranking. */
export const CONTENT_FTS_SQL = `
CREATE VIRTUAL TABLE IF NOT EXISTS search_fts USING fts5(
  kind UNINDEXED, ref_id UNINDEXED, title, body, tokenize = 'unicode61 remove_diacritics 0');
`;

export const CONTENT_MIGRATIONS: string[] = [
  // v1
  CONTENT_TABLES_SQL,
];

export const USER_MIGRATIONS: string[] = [
  // v1
  `
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY NOT NULL, value TEXT);
CREATE TABLE IF NOT EXISTS attempts (
  id TEXT PRIMARY KEY NOT NULL, question_id INTEGER NOT NULL, topic_id INTEGER, selected_option_id INTEGER,
  is_correct INTEGER NOT NULL, time_ms INTEGER NOT NULL DEFAULT 0, session_id TEXT, source TEXT NOT NULL DEFAULT 'practice',
  created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_attempts_question ON attempts(question_id, created_at);
CREATE INDEX IF NOT EXISTS idx_attempts_topic ON attempts(topic_id);
CREATE INDEX IF NOT EXISTS idx_attempts_created ON attempts(created_at);
CREATE TABLE IF NOT EXISTS practice_sessions (
  id TEXT PRIMARY KEY NOT NULL, mode TEXT NOT NULL, topic_id INTEGER, title TEXT,
  question_ids TEXT NOT NULL, option_order TEXT NOT NULL DEFAULT '{}', answers TEXT NOT NULL DEFAULT '{}',
  current_index INTEGER NOT NULL DEFAULT 0, correct_count INTEGER NOT NULL DEFAULT 0,
  answered_count INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'in_progress',
  started_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, completed_at INTEGER);
CREATE INDEX IF NOT EXISTS idx_practice_status ON practice_sessions(status, updated_at);
CREATE TABLE IF NOT EXISTS mock_sessions (
  id TEXT PRIMARY KEY NOT NULL, config_id INTEGER NOT NULL, licence_category_id INTEGER NOT NULL,
  question_ids TEXT NOT NULL, option_order TEXT NOT NULL, answers TEXT NOT NULL DEFAULT '{}',
  marked TEXT NOT NULL DEFAULT '[]', current_index INTEGER NOT NULL DEFAULT 0,
  duration_sec INTEGER NOT NULL, pass_mark INTEGER NOT NULL, started_at INTEGER NOT NULL, deadline_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'in_progress', score INTEGER, passed INTEGER, total INTEGER NOT NULL,
  completed_at INTEGER, used_sec INTEGER, free_use INTEGER NOT NULL DEFAULT 0, pack_version INTEGER);
CREATE INDEX IF NOT EXISTS idx_mock_status ON mock_sessions(status, started_at);
CREATE TABLE IF NOT EXISTS reading_progress (
  section_id INTEGER PRIMARY KEY NOT NULL, book_id INTEGER, progress REAL NOT NULL DEFAULT 0,
  completed INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_reading_updated ON reading_progress(updated_at);
CREATE TABLE IF NOT EXISTS bookmarks (
  section_id INTEGER PRIMARY KEY NOT NULL, bookmarked INTEGER NOT NULL, updated_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS flags (
  question_id INTEGER PRIMARY KEY NOT NULL, flagged INTEGER NOT NULL, updated_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS outbox (
  id TEXT PRIMARY KEY NOT NULL, type TEXT NOT NULL, occurred_at TEXT NOT NULL, payload TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0, last_error TEXT, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_outbox_created ON outbox(created_at);
CREATE TABLE IF NOT EXISTS lease (
  id INTEGER PRIMARY KEY NOT NULL CHECK (id = 1), token TEXT NOT NULL, key_id TEXT,
  server_time TEXT, received_at INTEGER NOT NULL);
`,
];
