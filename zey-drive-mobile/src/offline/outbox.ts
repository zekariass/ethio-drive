import { type DB, getUserDb, placeholders } from "./db";
import { notify } from "./events";
import { uuid } from "./ids";
import { useOfflineStore } from "./store";

/** Event types and payloads (CONTRACT §7). */
export interface OutboxPayloads {
  PRACTICE_ATTEMPT: {
    questionId: number;
    selectedOptionId: number | null;
    isCorrect: boolean;
    timeMs: number;
    sessionId: string | null;
    topicId: number | null;
  };
  MOCK_TEST_COMPLETED: {
    sessionId: string;
    licenceCategoryId: number;
    configId: number;
    startedAt: string;
    durationSec: number;
    questionIds: number[];
    answers: { questionId: number; selectedOptionId: number | null }[];
  };
  READING_PROGRESS: { sectionId: number; progress: number; completed: boolean };
  FLAG_SET: { questionId: number; flagged: boolean };
  BOOKMARK_SET: { sectionId: number; bookmarked: boolean };
}

export type OutboxType = keyof OutboxPayloads;

export interface OutboxEvent<T extends OutboxType = OutboxType> {
  id: string;
  type: T;
  occurredAt: string;
  payload: OutboxPayloads[T];
}

interface OutboxRow {
  id: string;
  type: string;
  occurred_at: string;
  payload: string;
  attempts: number;
  last_error: string | null;
}

export async function refreshOutboxCount(): Promise<number> {
  const db = await getUserDb();
  const row = await db.getFirstAsync<{ n: number }>("SELECT COUNT(*) AS n FROM outbox");
  const n = row?.n ?? 0;
  useOfflineStore.getState().set({ outboxCount: n });
  return n;
}

/** Queue an event for /sync/push. Returns the client event id. */
export async function enqueue<T extends OutboxType>(
  type: T,
  payload: OutboxPayloads[T],
  occurredAt: Date = new Date(),
): Promise<string> {
  const id = await insertOutboxRow(await getUserDb(), type, payload, occurredAt);
  outboxChanged();
  return id;
}

/**
 * The outbox row alone, for a caller that writes it in its own transaction together with the data it
 * describes (call `outboxChanged()` after the commit).
 */
export async function insertOutboxRow<T extends OutboxType>(
  db: DB,
  type: T,
  payload: OutboxPayloads[T],
  occurredAt: Date = new Date(),
): Promise<string> {
  const id = uuid();
  await db.runAsync(
    "INSERT INTO outbox (id, type, occurred_at, payload, attempts, created_at) VALUES (?, ?, ?, ?, 0, ?)",
    id,
    type,
    occurredAt.toISOString(),
    JSON.stringify(payload),
    Date.now(),
  );
  return id;
}

export function outboxChanged(): void {
  notify("outbox");
  refreshOutboxCount().catch(() => {});
}

export async function peekBatch(limit = 200): Promise<OutboxEvent[]> {
  const db = await getUserDb();
  const rows = await db.getAllAsync<OutboxRow>(
    // Events the server failed before go last, so they never hold back newer ones.
    "SELECT id, type, occurred_at, payload, attempts, last_error FROM outbox ORDER BY attempts ASC, created_at ASC LIMIT ?",
    limit,
  );
  return rows.map((r) => ({
    id: r.id,
    type: r.type as OutboxType,
    occurredAt: r.occurred_at,
    payload: JSON.parse(r.payload),
  }));
}

export async function removeEvents(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const db = await getUserDb();
  for (let i = 0; i < ids.length; i += 500) {
    const chunk = ids.slice(i, i + 500);
    await db.runAsync(`DELETE FROM outbox WHERE id IN (${placeholders(chunk.length)})`, ...chunk);
  }
  notify("outbox");
  await refreshOutboxCount();
}

/**
 * Remember why a push did not get through. `counts` is for the server's own `failed` answer (a server-side
 * error for that event); a lost connection does not count against the event.
 */
export async function markAttemptFailed(ids: string[], error: string, counts = false): Promise<void> {
  if (ids.length === 0) return;
  const db = await getUserDb();
  for (let i = 0; i < ids.length; i += 500) {
    const chunk = ids.slice(i, i + 500);
    await db.runAsync(
      `UPDATE outbox SET attempts = attempts + ?, last_error = ? WHERE id IN (${placeholders(chunk.length)})`,
      counts ? 1 : 0,
      error.slice(0, 500),
      ...chunk,
    );
  }
}

/** After this many `failed` answers from the server an event is given up (CONTRACT §7 keeps it for retries). */
export const MAX_SERVER_FAILURES = 50;

/** Drops events the server failed too often. Returns how many were dropped. */
export async function dropExhaustedEvents(): Promise<number> {
  const db = await getUserDb();
  const r = await db.runAsync("DELETE FROM outbox WHERE attempts >= ?", MAX_SERVER_FAILURES);
  if (r.changes > 0) outboxChanged();
  return r.changes;
}
