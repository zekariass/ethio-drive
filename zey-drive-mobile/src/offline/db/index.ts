import * as SQLite from "expo-sqlite";
import { CONTENT_FTS_SQL, CONTENT_MIGRATIONS, USER_MIGRATIONS } from "./schema";

export const CONTENT_DB_NAME = "content.db";
export const CONTENT_STAGING_DB_NAME = "content-staging.db";
export const USER_DB_NAME = "user.db";

export type DB = SQLite.SQLiteDatabase;

let contentDb: DB | null = null;
let userDb: DB | null = null;
let contentOpening: Promise<DB> | null = null;
let userOpening: Promise<DB> | null = null;
let ftsAvailable: boolean | null = null;

async function migrate(db: DB, migrations: string[], label: string): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>("PRAGMA user_version");
  const current = row?.user_version ?? 0;
  for (let v = current; v < migrations.length; v++) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(migrations[v]);
      await db.execAsync(`PRAGMA user_version = ${v + 1}`);
    });
    if (__DEV__) console.log(`[offline] ${label} migrated to v${v + 1}`);
  }
}

async function ensureFts(db: DB): Promise<void> {
  try {
    await db.execAsync(CONTENT_FTS_SQL);
    ftsAvailable = true;
  } catch (e) {
    ftsAvailable = false;
    if (__DEV__) console.warn("[offline] FTS5 unavailable, search falls back to LIKE", e);
  }
}

/** The content mirror. Safe to call repeatedly (single-flight). */
export function getContentDb(): Promise<DB> {
  if (contentDb) return Promise.resolve(contentDb);
  if (!contentOpening) {
    contentOpening = (async () => {
      const db = await SQLite.openDatabaseAsync(CONTENT_DB_NAME);
      await db.execAsync("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = OFF;");
      await migrate(db, CONTENT_MIGRATIONS, "content.db");
      await ensureFts(db);
      contentDb = db;
      return db;
    })().finally(() => {
      contentOpening = null;
    });
  }
  return contentOpening;
}

/** The learner's own data. */
export function getUserDb(): Promise<DB> {
  if (userDb) return Promise.resolve(userDb);
  if (!userOpening) {
    userOpening = (async () => {
      const db = await SQLite.openDatabaseAsync(USER_DB_NAME);
      await db.execAsync("PRAGMA journal_mode = WAL;");
      await migrate(db, USER_MIGRATIONS, "user.db");
      userDb = db;
      return db;
    })().finally(() => {
      userOpening = null;
    });
  }
  return userOpening;
}

export function isFtsAvailable(): boolean {
  return ftsAvailable === true;
}

/** Absolute path of a database file in the default SQLite directory (for ATTACH). */
export function databaseFilePath(name: string): string {
  const dir = String(SQLite.defaultDatabaseDirectory ?? "").replace(/^file:\/\//, "");
  return `${dir.replace(/\/$/, "")}/${name}`;
}

/** Runs `SELECT ... IN (?,?,…)` placeholders for an id list. */
export function placeholders(n: number): string {
  return new Array(Math.max(n, 0)).fill("?").join(",");
}

export function parseJson<T>(value: string | null | undefined, fallback: T): T {
  if (value == null || value === "") return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}
