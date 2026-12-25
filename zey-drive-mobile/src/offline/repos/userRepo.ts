/**
 * The learner's own data in user.db. Every user action that the server must
 * know about also writes an outbox event (CONTRACT §7).
 */
import { getUserDb, inTransaction, parseJson, placeholders } from "../db";
import { notify } from "../events";
import { uuid } from "../ids";
import { enqueue, insertOutboxRow, outboxChanged } from "../outbox";

// ── Practice attempts ─────────────────────────────────────────────────

export interface AttemptInput {
  questionId: number;
  topicId: number | null;
  selectedOptionId: number | null;
  isCorrect: boolean;
  timeMs: number;
  sessionId: string | null;
}

/** Store a practice answer and queue PRACTICE_ATTEMPT. */
export async function recordPracticeAttempt(a: AttemptInput): Promise<string> {
  const db = await getUserDb();
  const id = uuid();
  const now = Date.now();
  await db.runAsync(
    `INSERT INTO attempts (id, question_id, topic_id, selected_option_id, is_correct, time_ms, session_id, source, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'practice', ?)`,
    id,
    a.questionId,
    a.topicId,
    a.selectedOptionId,
    a.isCorrect ? 1 : 0,
    Math.max(0, Math.round(a.timeMs)),
    a.sessionId,
    now,
  );
  await enqueue("PRACTICE_ATTEMPT", {
    questionId: a.questionId,
    selectedOptionId: a.selectedOptionId,
    isCorrect: a.isCorrect,
    timeMs: Math.max(0, Math.round(a.timeMs)),
    sessionId: a.sessionId,
    topicId: a.topicId,
  });
  notify("attempts");
  return id;
}

/** Latest result per answered question: questionId → correct. Mock answers count too. */
export async function getLatestResults(): Promise<Map<number, boolean>> {
  const db = await getUserDb();
  const rows = await db.getAllAsync<{ question_id: number; is_correct: number }>(
    `SELECT a.question_id, a.is_correct FROM attempts a
       JOIN (SELECT question_id, MAX(created_at) AS m FROM attempts GROUP BY question_id) l
         ON l.question_id = a.question_id AND l.m = a.created_at`,
  );
  return new Map(rows.map((r) => [r.question_id, r.is_correct === 1]));
}

/** Questions whose latest answer was wrong ("my mistakes"). */
export async function listMistakeQuestionIds(): Promise<number[]> {
  const latest = await getLatestResults();
  return Array.from(latest.entries())
    .filter(([, ok]) => !ok)
    .map(([id]) => id);
}

export interface TopicStat {
  answered: number;
  correct: number;
  attempts: number;
}

/** Per-topic stats over latest results (questionTopic maps question → topic). */
export async function getTopicStats(questionTopic: Map<number, number>): Promise<Map<number, TopicStat>> {
  const latest = await getLatestResults();
  const db = await getUserDb();
  const counts = await db.getAllAsync<{ question_id: number; n: number }>(
    "SELECT question_id, COUNT(*) AS n FROM attempts GROUP BY question_id",
  );
  const out = new Map<number, TopicStat>();
  for (const { question_id, n } of counts) {
    const topic = questionTopic.get(question_id);
    if (topic == null) continue;
    const s = out.get(topic) ?? { answered: 0, correct: 0, attempts: 0 };
    s.answered += 1;
    s.attempts += n;
    if (latest.get(question_id)) s.correct += 1;
    out.set(topic, s);
  }
  return out;
}

export interface ActivityStats {
  todayAnswered: number;
  streakDays: number;
  totalAnswered: number;
  lastAnsweredAt: number | null;
}

function localDayKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

/** Daily goal and streak from attempts (local calendar days). */
export async function getActivityStats(now = Date.now()): Promise<ActivityStats> {
  const db = await getUserDb();
  const since = now - 400 * 86400_000;
  const rows = await db.getAllAsync<{ created_at: number }>(
    "SELECT created_at FROM attempts WHERE created_at >= ? ORDER BY created_at DESC",
    since,
  );
  const total = await db.getFirstAsync<{ n: number }>("SELECT COUNT(*) AS n FROM attempts");
  const days = new Set(rows.map((r) => localDayKey(r.created_at)));
  const today = localDayKey(now);
  const todayAnswered = rows.filter((r) => localDayKey(r.created_at) === today).length;
  let streak = 0;
  const cursor = new Date(now);
  // A streak survives until the end of today even if today has no attempt yet.
  if (!days.has(today)) cursor.setDate(cursor.getDate() - 1);
  while (days.has(localDayKey(cursor.getTime()))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return {
    todayAnswered,
    streakDays: streak,
    totalAnswered: total?.n ?? 0,
    lastAnsweredAt: rows[0]?.created_at ?? null,
  };
}

// ── Flags ─────────────────────────────────────────────────────────────

export async function setFlag(questionId: number, flagged: boolean): Promise<void> {
  const db = await getUserDb();
  await db.runAsync(
    `INSERT INTO flags (question_id, flagged, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(question_id) DO UPDATE SET flagged = excluded.flagged, updated_at = excluded.updated_at`,
    questionId,
    flagged ? 1 : 0,
    Date.now(),
  );
  await enqueue("FLAG_SET", { questionId, flagged });
  notify("flags");
}

export async function listFlaggedIds(): Promise<number[]> {
  const db = await getUserDb();
  const rows = await db.getAllAsync<{ question_id: number }>(
    "SELECT question_id FROM flags WHERE flagged = 1 ORDER BY updated_at DESC",
  );
  return rows.map((r) => r.question_id);
}

export async function getFlaggedSet(ids?: number[]): Promise<Set<number>> {
  const db = await getUserDb();
  if (ids && ids.length === 0) return new Set();
  const rows = ids
    ? await db.getAllAsync<{ question_id: number }>(
        `SELECT question_id FROM flags WHERE flagged = 1 AND question_id IN (${placeholders(ids.length)})`,
        ...ids,
      )
    : await db.getAllAsync<{ question_id: number }>("SELECT question_id FROM flags WHERE flagged = 1");
  return new Set(rows.map((r) => r.question_id));
}

// ── Bookmarks ─────────────────────────────────────────────────────────

export async function setBookmark(sectionId: number, bookmarked: boolean): Promise<void> {
  const db = await getUserDb();
  await db.runAsync(
    `INSERT INTO bookmarks (section_id, bookmarked, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(section_id) DO UPDATE SET bookmarked = excluded.bookmarked, updated_at = excluded.updated_at`,
    sectionId,
    bookmarked ? 1 : 0,
    Date.now(),
  );
  await enqueue("BOOKMARK_SET", { sectionId, bookmarked });
  notify("bookmarks");
}

export async function listBookmarkedSectionIds(): Promise<number[]> {
  const db = await getUserDb();
  const rows = await db.getAllAsync<{ section_id: number }>(
    "SELECT section_id FROM bookmarks WHERE bookmarked = 1 ORDER BY updated_at DESC",
  );
  return rows.map((r) => r.section_id);
}

export async function isBookmarked(sectionId: number): Promise<boolean> {
  const db = await getUserDb();
  const r = await db.getFirstAsync<{ bookmarked: number }>("SELECT bookmarked FROM bookmarks WHERE section_id = ?", sectionId);
  return r?.bookmarked === 1;
}

// ── Reading progress ──────────────────────────────────────────────────

export interface ReadingProgressRow {
  sectionId: number;
  bookId: number | null;
  progress: number;
  completed: boolean;
  updatedAt: number;
}

/**
 * Save the scroll progress of a section. Progress never goes backwards. An
 * outbox event is queued only on meaningful change (≥ 0.25 or completion), so
 * scrolling does not flood the outbox.
 */
export async function saveReadingProgress(
  sectionId: number,
  bookId: number | null,
  progress: number,
  completed = progress >= 0.95,
): Promise<void> {
  const db = await getUserDb();
  const p = Math.max(0, Math.min(1, progress));
  const prev = await db.getFirstAsync<{ progress: number; completed: number }>(
    "SELECT progress, completed FROM reading_progress WHERE section_id = ?",
    sectionId,
  );
  const nextProgress = Math.max(prev?.progress ?? 0, p);
  const nextCompleted = (prev?.completed ?? 0) === 1 || completed;
  await db.runAsync(
    `INSERT INTO reading_progress (section_id, book_id, progress, completed, updated_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(section_id) DO UPDATE SET book_id = excluded.book_id, progress = excluded.progress,
       completed = excluded.completed, updated_at = excluded.updated_at`,
    sectionId,
    bookId,
    nextProgress,
    nextCompleted ? 1 : 0,
    Date.now(),
  );
  const changedEnough =
    !prev || nextProgress - (prev.progress ?? 0) >= 0.25 || (nextCompleted && prev.completed !== 1);
  if (changedEnough) {
    await enqueue("READING_PROGRESS", { sectionId, progress: Number(nextProgress.toFixed(3)), completed: nextCompleted });
  }
  notify("reading");
}

export async function getReadingProgressMap(): Promise<Map<number, ReadingProgressRow>> {
  const db = await getUserDb();
  const rows = await db.getAllAsync<any>("SELECT * FROM reading_progress");
  return new Map(
    rows.map((r) => [
      r.section_id,
      { sectionId: r.section_id, bookId: r.book_id ?? null, progress: r.progress, completed: r.completed === 1, updatedAt: r.updated_at },
    ]),
  );
}

/** The most recently read section (for "continue reading"). */
export async function getLastRead(): Promise<ReadingProgressRow | null> {
  const db = await getUserDb();
  const r = await db.getFirstAsync<any>("SELECT * FROM reading_progress ORDER BY updated_at DESC LIMIT 1");
  return r
    ? { sectionId: r.section_id, bookId: r.book_id ?? null, progress: r.progress, completed: r.completed === 1, updatedAt: r.updated_at }
    : null;
}

// ── Practice sessions ─────────────────────────────────────────────────

export type PracticeMode = "topic" | "mistakes" | "flagged" | "random" | "section";

export interface PracticeSession {
  id: string;
  mode: PracticeMode;
  topicId: number | null;
  title: string | null;
  questionIds: number[];
  /** questionId → displayed option ids */
  optionOrder: Record<string, number[]>;
  /** questionId → selected option id */
  answers: Record<string, number>;
  currentIndex: number;
  correctCount: number;
  answeredCount: number;
  status: "in_progress" | "completed" | "abandoned";
  startedAt: number;
  updatedAt: number;
  completedAt: number | null;
}

function mapPractice(r: any): PracticeSession {
  return {
    id: r.id,
    mode: r.mode,
    topicId: r.topic_id ?? null,
    // Sessions saved by older versions start with the internal section number ("§1.1.2 Title").
    title: r.title?.replace(/^§[\d.]+ /, "") ?? null,
    questionIds: parseJson<number[]>(r.question_ids, []),
    optionOrder: parseJson<Record<string, number[]>>(r.option_order, {}),
    answers: parseJson<Record<string, number>>(r.answers, {}),
    currentIndex: r.current_index,
    correctCount: r.correct_count,
    answeredCount: r.answered_count,
    status: r.status,
    startedAt: r.started_at,
    updatedAt: r.updated_at,
    completedAt: r.completed_at ?? null,
  };
}

export async function createPracticeSession(input: {
  mode: PracticeMode;
  topicId: number | null;
  title: string | null;
  questionIds: number[];
  optionOrder?: Record<string, number[]>;
}): Promise<PracticeSession> {
  const db = await getUserDb();
  const id = uuid();
  const now = Date.now();
  // Only one open practice session at a time keeps "continue practice" simple.
  await db.runAsync("UPDATE practice_sessions SET status = 'abandoned', updated_at = ? WHERE status = 'in_progress'", now);
  await db.runAsync(
    `INSERT INTO practice_sessions (id, mode, topic_id, title, question_ids, option_order, answers, current_index,
       correct_count, answered_count, status, started_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, '{}', 0, 0, 0, 'in_progress', ?, ?)`,
    id,
    input.mode,
    input.topicId,
    input.title,
    JSON.stringify(input.questionIds),
    JSON.stringify(input.optionOrder ?? {}),
    now,
    now,
  );
  notify("practice");
  return (await getPracticeSession(id))!;
}

export async function getPracticeSession(id: string): Promise<PracticeSession | null> {
  const db = await getUserDb();
  const r = await db.getFirstAsync<any>("SELECT * FROM practice_sessions WHERE id = ?", id);
  return r ? mapPractice(r) : null;
}

export async function getActivePracticeSession(): Promise<PracticeSession | null> {
  const db = await getUserDb();
  const r = await db.getFirstAsync<any>(
    "SELECT * FROM practice_sessions WHERE status = 'in_progress' ORDER BY updated_at DESC LIMIT 1",
  );
  return r ? mapPractice(r) : null;
}

export async function listPracticeSessions(limit = 30): Promise<PracticeSession[]> {
  const db = await getUserDb();
  const rows = await db.getAllAsync<any>(
    "SELECT * FROM practice_sessions WHERE answered_count > 0 ORDER BY updated_at DESC LIMIT ?",
    limit,
  );
  return rows.map(mapPractice);
}

/** Record an answer inside a practice session (the attempt itself goes through recordPracticeAttempt). */
export async function savePracticeAnswer(
  sessionId: string,
  questionId: number,
  optionId: number,
  isCorrect: boolean,
): Promise<void> {
  const s = await getPracticeSession(sessionId);
  if (!s) return;
  const already = s.answers[String(questionId)] != null;
  const answers = { ...s.answers, [String(questionId)]: optionId };
  const db = await getUserDb();
  await db.runAsync(
    `UPDATE practice_sessions SET answers = ?, answered_count = ?, correct_count = ?, updated_at = ? WHERE id = ?`,
    JSON.stringify(answers),
    already ? s.answeredCount : s.answeredCount + 1,
    already ? s.correctCount : s.correctCount + (isCorrect ? 1 : 0),
    Date.now(),
    sessionId,
  );
  notify("practice");
}

export async function updatePracticeSession(
  id: string,
  patch: Partial<Pick<PracticeSession, "currentIndex" | "status" | "optionOrder">>,
): Promise<void> {
  const db = await getUserDb();
  const now = Date.now();
  if (patch.currentIndex != null) {
    await db.runAsync("UPDATE practice_sessions SET current_index = ?, updated_at = ? WHERE id = ?", patch.currentIndex, now, id);
  }
  if (patch.optionOrder) {
    await db.runAsync("UPDATE practice_sessions SET option_order = ?, updated_at = ? WHERE id = ?", JSON.stringify(patch.optionOrder), now, id);
  }
  if (patch.status) {
    await db.runAsync(
      "UPDATE practice_sessions SET status = ?, updated_at = ?, completed_at = ? WHERE id = ?",
      patch.status,
      now,
      patch.status === "completed" ? now : null,
      id,
    );
  }
  notify("practice");
}

// ── Mock sessions ─────────────────────────────────────────────────────

export interface MockSession {
  id: string;
  configId: number;
  licenceCategoryId: number;
  questionIds: number[];
  optionOrder: Record<string, number[]>;
  answers: Record<string, number>;
  marked: number[];
  currentIndex: number;
  durationSec: number;
  passMark: number;
  startedAt: number;
  deadlineAt: number;
  status: "in_progress" | "completed" | "abandoned";
  score: number | null;
  passed: boolean | null;
  total: number;
  completedAt: number | null;
  usedSec: number | null;
  freeUse: boolean;
  packVersion: number | null;
}

function mapMock(r: any): MockSession {
  return {
    id: r.id,
    configId: r.config_id,
    licenceCategoryId: r.licence_category_id,
    questionIds: parseJson<number[]>(r.question_ids, []),
    optionOrder: parseJson<Record<string, number[]>>(r.option_order, {}),
    answers: parseJson<Record<string, number>>(r.answers, {}),
    marked: parseJson<number[]>(r.marked, []),
    currentIndex: r.current_index,
    durationSec: r.duration_sec,
    passMark: r.pass_mark,
    startedAt: r.started_at,
    deadlineAt: r.deadline_at,
    status: r.status,
    score: r.score ?? null,
    passed: r.passed == null ? null : r.passed === 1,
    total: r.total,
    completedAt: r.completed_at ?? null,
    usedSec: r.used_sec ?? null,
    freeUse: r.free_use === 1,
    packVersion: r.pack_version ?? null,
  };
}

export async function createMockSession(input: {
  configId: number;
  licenceCategoryId: number;
  questionIds: number[];
  optionOrder: Record<string, number[]>;
  durationSec: number;
  passMark: number;
  freeUse: boolean;
  packVersion: number | null;
}): Promise<MockSession> {
  const db = await getUserDb();
  const id = uuid();
  const now = Date.now();
  await db.runAsync("UPDATE mock_sessions SET status = 'abandoned' WHERE status = 'in_progress'");
  await db.runAsync(
    `INSERT INTO mock_sessions (id, config_id, licence_category_id, question_ids, option_order, answers, marked,
       current_index, duration_sec, pass_mark, started_at, deadline_at, status, total, free_use, pack_version)
     VALUES (?, ?, ?, ?, ?, '{}', '[]', 0, ?, ?, ?, ?, 'in_progress', ?, ?, ?)`,
    id,
    input.configId,
    input.licenceCategoryId,
    JSON.stringify(input.questionIds),
    JSON.stringify(input.optionOrder),
    input.durationSec,
    input.passMark,
    now,
    now + input.durationSec * 1000,
    input.questionIds.length,
    input.freeUse ? 1 : 0,
    input.packVersion,
  );
  notify("mock");
  return (await getMockSession(id))!;
}

export async function getMockSession(id: string): Promise<MockSession | null> {
  const db = await getUserDb();
  const r = await db.getFirstAsync<any>("SELECT * FROM mock_sessions WHERE id = ?", id);
  return r ? mapMock(r) : null;
}

export async function getActiveMockSession(): Promise<MockSession | null> {
  const db = await getUserDb();
  const r = await db.getFirstAsync<any>(
    "SELECT * FROM mock_sessions WHERE status = 'in_progress' ORDER BY started_at DESC LIMIT 1",
  );
  return r ? mapMock(r) : null;
}

export async function listMockSessions(limit = 50): Promise<MockSession[]> {
  const db = await getUserDb();
  const rows = await db.getAllAsync<any>(
    "SELECT * FROM mock_sessions WHERE status = 'completed' ORDER BY completed_at DESC LIMIT ?",
    limit,
  );
  return rows.map(mapMock);
}

export async function saveMockState(
  id: string,
  patch: { answers?: Record<string, number>; marked?: number[]; currentIndex?: number },
): Promise<void> {
  const db = await getUserDb();
  if (patch.answers) await db.runAsync("UPDATE mock_sessions SET answers = ? WHERE id = ?", JSON.stringify(patch.answers), id);
  if (patch.marked) await db.runAsync("UPDATE mock_sessions SET marked = ? WHERE id = ?", JSON.stringify(patch.marked), id);
  if (patch.currentIndex != null) await db.runAsync("UPDATE mock_sessions SET current_index = ? WHERE id = ?", patch.currentIndex, id);
  notify("mock");
}

/**
 * Grade and close a mock session (CONTRACT §5: score = correct answers,
 * unanswered = wrong, passed = score ≥ passMark), store the answers as
 * attempts (source 'mock', no outbox event: the server re-grades from
 * MOCK_TEST_COMPLETED) and queue MOCK_TEST_COMPLETED, all in one transaction:
 * a result is never stored without the event that sends it to the server.
 */
export async function completeMockSession(
  id: string,
  correctOptionByQuestion: Map<number, number>,
  topicByQuestion: Map<number, number>,
): Promise<MockSession | null> {
  const s = await getMockSession(id);
  if (!s || s.status === "completed") return s;
  const now = Date.now();
  let score = 0;
  for (const qid of s.questionIds) {
    const sel = s.answers[String(qid)];
    if (sel != null && correctOptionByQuestion.get(qid) === sel) score++;
  }
  const passed = score >= s.passMark;
  const usedSec = Math.min(s.durationSec, Math.max(0, Math.round((now - s.startedAt) / 1000)));
  const db = await getUserDb();
  await inTransaction(db, async () => {
    await db.runAsync(
      "UPDATE mock_sessions SET status = 'completed', score = ?, passed = ?, completed_at = ?, used_sec = ? WHERE id = ?",
      score,
      passed ? 1 : 0,
      now,
      usedSec,
      id,
    );
    for (const qid of s.questionIds) {
      const sel = s.answers[String(qid)];
      if (sel == null) continue;
      await db.runAsync(
        `INSERT INTO attempts (id, question_id, topic_id, selected_option_id, is_correct, time_ms, session_id, source, created_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, 'mock', ?)`,
        uuid(),
        qid,
        topicByQuestion.get(qid) ?? null,
        sel,
        correctOptionByQuestion.get(qid) === sel ? 1 : 0,
        id,
        now,
      );
    }
    await insertOutboxRow(db, "MOCK_TEST_COMPLETED", {
      sessionId: s.id,
      licenceCategoryId: s.licenceCategoryId,
      configId: s.configId,
      startedAt: new Date(s.startedAt).toISOString(),
      durationSec: usedSec,
      questionIds: s.questionIds,
      answers: s.questionIds.map((q) => ({ questionId: q, selectedOptionId: s.answers[String(q)] ?? null })),
    });
  });
  outboxChanged();
  notify("mock", "attempts");
  return getMockSession(id);
}

/** Question ids from the last `n` completed mock tests (CONTRACT §5 recentIds). */
export async function recentMockQuestionIds(n: number): Promise<number[]> {
  if (n <= 0) return [];
  const db = await getUserDb();
  const rows = await db.getAllAsync<{ question_ids: string }>(
    "SELECT question_ids FROM mock_sessions WHERE status = 'completed' ORDER BY completed_at DESC LIMIT ?",
    n,
  );
  const ids = new Set<number>();
  for (const r of rows) for (const id of parseJson<number[]>(r.question_ids, [])) ids.add(id);
  return Array.from(ids);
}

/** Free mock tests consumed on this device (a started free test counts). */
export async function countFreeMocksUsed(): Promise<number> {
  const db = await getUserDb();
  const r = await db.getFirstAsync<{ n: number }>("SELECT COUNT(*) AS n FROM mock_sessions WHERE free_use = 1");
  return r?.n ?? 0;
}

// ── Pull merge (last-write-wins by updatedAt) ─────────────────────────

export interface RemoteFlag {
  questionId: number;
  flagged: boolean;
  updatedAt: string;
}
export interface RemoteBookmark {
  sectionId: number;
  bookmarked: boolean;
  updatedAt: string;
}
export interface RemoteReadingProgress {
  sectionId: number;
  progress: number;
  completed: boolean;
  updatedAt: string;
}

export async function mergeRemoteState(input: {
  flags?: RemoteFlag[];
  bookmarks?: RemoteBookmark[];
  readingProgress?: RemoteReadingProgress[];
}): Promise<number> {
  const db = await getUserDb();
  let changed = 0;
  await inTransaction(db, async () => {
    for (const f of input.flags ?? []) {
      const ts = Date.parse(f.updatedAt);
      if (!Number.isFinite(ts)) continue;
      const r = await db.runAsync(
        `INSERT INTO flags (question_id, flagged, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(question_id) DO UPDATE SET flagged = excluded.flagged, updated_at = excluded.updated_at
         WHERE excluded.updated_at > flags.updated_at`,
        f.questionId,
        f.flagged ? 1 : 0,
        ts,
      );
      changed += r.changes;
    }
    for (const b of input.bookmarks ?? []) {
      const ts = Date.parse(b.updatedAt);
      if (!Number.isFinite(ts)) continue;
      const r = await db.runAsync(
        `INSERT INTO bookmarks (section_id, bookmarked, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(section_id) DO UPDATE SET bookmarked = excluded.bookmarked, updated_at = excluded.updated_at
         WHERE excluded.updated_at > bookmarks.updated_at`,
        b.sectionId,
        b.bookmarked ? 1 : 0,
        ts,
      );
      changed += r.changes;
    }
    for (const p of input.readingProgress ?? []) {
      const ts = Date.parse(p.updatedAt);
      if (!Number.isFinite(ts)) continue;
      const r = await db.runAsync(
        `INSERT INTO reading_progress (section_id, progress, completed, updated_at) VALUES (?, ?, ?, ?)
         ON CONFLICT(section_id) DO UPDATE SET progress = excluded.progress, completed = excluded.completed,
           updated_at = excluded.updated_at
         WHERE excluded.updated_at > reading_progress.updated_at`,
        p.sectionId,
        Math.max(0, Math.min(1, p.progress)),
        p.completed ? 1 : 0,
        ts,
      );
      changed += r.changes;
    }
  });
  if (changed > 0) notify("flags", "bookmarks", "reading");
  return changed;
}

/** Wipe learner data (sign-out of a different account, "reset app data"). Keeps meta.deviceId. */
export async function clearUserData(): Promise<void> {
  const db = await getUserDb();
  await db.execAsync(`
    DELETE FROM attempts; DELETE FROM practice_sessions; DELETE FROM mock_sessions;
    DELETE FROM reading_progress; DELETE FROM bookmarks; DELETE FROM flags; DELETE FROM outbox; DELETE FROM lease;
  `);
  notify("attempts", "practice", "mock", "reading", "bookmarks", "flags", "outbox", "lease");
}
