/**
 * Feature services on top of the repositories: start a practice session,
 * answer a practice question, start / submit a mock test. Screens call these;
 * all grading happens on the device.
 */
import { fisherYates, drawMockTest, gradeMock } from "./mockDraw";
import { secureRandomInt } from "./ids";
import * as content from "./repos/contentRepo";
import * as user from "./repos/userRepo";
import { useOfflineStore } from "./store";
import { runSync } from "./sync";

export const PRACTICE_SESSION_SIZE = 20;

/** Display order of a question's options (shuffle rules of CONTRACT §5 step 4). */
export function optionOrderFor(q: Pick<content.QuestionRow, "type" | "shuffleOptions" | "options">): number[] {
  const ids = q.options.slice().sort((a, b) => a.position - b.position).map((o) => o.id);
  if (!q.shuffleOptions || q.type === "TRUE_FALSE") return ids;
  return fisherYates(ids, secureRandomInt);
}

export interface StartPracticeInput {
  mode: user.PracticeMode;
  lcId: number | null;
  topicId?: number | null;
  sectionId?: number | null;
  title?: string | null;
  /** max questions (default PRACTICE_SESSION_SIZE; 0 = all) */
  limit?: number;
  /** question ids the learner may open (free tier filter); undefined = all */
  allowedTopicIds?: number[] | null;
}

/**
 * Build and persist a practice session. Unanswered questions come first, then
 * previously wrong ones, then the rest; each group is shuffled.
 * Returns null when no question matches.
 */
export async function startPractice(input: StartPracticeInput): Promise<user.PracticeSession | null> {
  let ids: number[];
  switch (input.mode) {
    case "mistakes":
      ids = await content.listQuestionIds({ lcId: input.lcId, limitToIds: await user.listMistakeQuestionIds() });
      break;
    case "flagged":
      ids = await content.listQuestionIds({ lcId: input.lcId, limitToIds: await user.listFlaggedIds() });
      break;
    case "section":
      ids = input.sectionId != null ? await content.listQuestionIdsForSection(input.sectionId) : [];
      break;
    case "topic":
      ids = await content.listQuestionIds({ lcId: input.lcId, topicId: input.topicId ?? null });
      break;
    case "random":
    default:
      ids = await content.listQuestionIds({ lcId: input.lcId });
  }
  if (input.allowedTopicIds) {
    const allowed = new Set(input.allowedTopicIds);
    const qs = await content.getQuestions(ids);
    ids = qs.filter((q) => allowed.has(q.topicId) || allowed.has(q.level1TopicId)).map((q) => q.id);
  }
  if (ids.length === 0) return null;

  const latest = await user.getLatestResults();
  const unseen = fisherYates(ids.filter((id) => !latest.has(id)), secureRandomInt);
  const wrong = fisherYates(ids.filter((id) => latest.get(id) === false), secureRandomInt);
  const right = fisherYates(ids.filter((id) => latest.get(id) === true), secureRandomInt);
  let ordered =
    input.mode === "random" ? fisherYates(ids, secureRandomInt) : input.mode === "mistakes" ? wrong : [...unseen, ...wrong, ...right];
  const limit = input.limit ?? PRACTICE_SESSION_SIZE;
  if (limit > 0) ordered = ordered.slice(0, limit);

  const questions = await content.getQuestions(ordered);
  const optionOrder: Record<string, number[]> = {};
  for (const q of questions) optionOrder[String(q.id)] = optionOrderFor(q);

  return user.createPracticeSession({
    mode: input.mode,
    topicId: input.topicId ?? null,
    title: input.title ?? null,
    questionIds: questions.map((q) => q.id),
    optionOrder,
  });
}

export interface PracticeAnswerResult {
  isCorrect: boolean;
  correctOptionId: number | null;
}

/** Grade on the device, store the attempt + PRACTICE_ATTEMPT event, update the session. */
export async function answerPractice(input: {
  session: user.PracticeSession | null;
  question: content.QuestionRow;
  selectedOptionId: number;
  timeMs: number;
}): Promise<PracticeAnswerResult> {
  const correct = input.question.options.find((o) => o.isCorrect) ?? null;
  const isCorrect = correct?.id === input.selectedOptionId;
  await user.recordPracticeAttempt({
    questionId: input.question.id,
    topicId: input.question.topicId,
    selectedOptionId: input.selectedOptionId,
    isCorrect,
    timeMs: input.timeMs,
    sessionId: input.session?.id ?? null,
  });
  if (input.session) await user.savePracticeAnswer(input.session.id, input.question.id, input.selectedOptionId, isCorrect);
  return { isCorrect, correctOptionId: correct?.id ?? null };
}

export class MockUnavailableError extends Error {
  constructor(public readonly code: "noConfig" | "noQuestions" | "noFreeTests") {
    super(code);
  }
}

/**
 * Draw a mock test (CONTRACT §5) for a licence category and persist the
 * session. `premium` false consumes one free test.
 */
export async function startMock(input: {
  /** content filter; null = no filter (the "All" licence) */
  lcId: number | null;
  /** the selected category itself, recorded on the session ("All" has an id too) */
  categoryId?: number | null;
  premium: boolean;
  freeMockTestsLeft: number;
}): Promise<user.MockSession> {
  if (!input.premium && input.freeMockTestsLeft <= 0) throw new MockUnavailableError("noFreeTests");
  const config = await content.getMockConfig(input.lcId);
  if (!config) throw new MockUnavailableError("noConfig");
  // Filter by the selected licence; null ("All") draws from the whole bank.
  const bank = await content.getQuestionBank(input.lcId);
  if (bank.length === 0) throw new MockUnavailableError("noQuestions");
  const topics = (await content.listTopics(null, input.lcId)).map((t) => ({ id: t.id, sort: t.sort }));
  const recordedLc = input.categoryId ?? input.lcId ?? config.licenceCategoryId;
  const recentIds = await user.recentMockQuestionIds(config.avoidRecentSessions);
  const draw = drawMockTest(
    {
      config: { totalQuestions: config.totalQuestions, topicWeights: config.topicWeights },
      bank,
      topics,
      recentIds,
    },
    secureRandomInt,
  );
  // Never ask more than the pass mark allows: a shorter test keeps the same pass ratio.
  const passMark =
    draw.questionIds.length < config.totalQuestions
      ? Math.ceil((config.passMark * draw.questionIds.length) / Math.max(1, config.totalQuestions))
      : config.passMark;
  return user.createMockSession({
    configId: config.id,
    licenceCategoryId: recordedLc,
    questionIds: draw.questionIds,
    optionOrder: draw.optionOrder,
    durationSec: config.durationMinutes * 60,
    passMark,
    freeUse: !input.premium,
    packVersion: useOfflineStore.getState().packVersion,
  });
}

/** Grade, close the session, queue MOCK_TEST_COMPLETED and sync. */
export async function submitMock(sessionId: string): Promise<user.MockSession | null> {
  const s = await user.getMockSession(sessionId);
  if (!s) return null;
  const qs = await content.getQuestions(s.questionIds);
  const correct = new Map<number, number>();
  const topic = new Map<number, number>();
  for (const q of qs) {
    const c = q.options.find((o) => o.isCorrect);
    if (c) correct.set(q.id, c.id);
    topic.set(q.id, q.topicId);
  }
  const done = await user.completeMockSession(sessionId, correct, topic);
  runSync("mock").catch(() => {});
  return done;
}

/** Result breakdown for the results screen. */
export async function mockBreakdown(session: user.MockSession): Promise<{
  questions: content.QuestionRow[];
  byTopic: { topicId: number; name: string; correct: number; total: number; sectionId: number | null }[];
  grade: { score: number; total: number; passed: boolean };
}> {
  const questions = await content.getQuestions(session.questionIds);
  const correct = new Map<number, number>();
  for (const q of questions) {
    const c = q.options.find((o) => o.isCorrect);
    if (c) correct.set(q.id, c.id);
  }
  const grade = gradeMock(session.questionIds, session.answers, correct, session.passMark);
  const topics = await content.listAllTopics(null);
  const name = new Map(topics.map((t) => [t.id, t.name]));
  const agg = new Map<number, { correct: number; total: number; sectionId: number | null }>();
  for (const q of questions) {
    const key = q.level1TopicId;
    const a = agg.get(key) ?? { correct: 0, total: 0, sectionId: q.primarySection?.id ?? null };
    a.total += 1;
    if (session.answers[String(q.id)] === correct.get(q.id)) a.correct += 1;
    agg.set(key, a);
  }
  return {
    questions,
    grade,
    byTopic: Array.from(agg.entries()).map(([topicId, a]) => ({ topicId, name: name.get(topicId) ?? "", ...a })),
  };
}

/**
 * Exam readiness 0..1: Σ_t w_t·acc_t / Σ_t w_t over level-1 topics, where
 * w_t = questions in the topic and acc_t = share of the topic's questions whose
 * latest answer is correct (unseen = 0). Null before the first answer.
 */
export async function computeReadiness(lcId: number | null): Promise<number | null> {
  const ids = await content.listQuestionIds({ lcId });
  if (ids.length === 0) return null;
  const latest = await user.getLatestResults();
  if (latest.size === 0) return null;
  const bank = await content.getQuestionBank(lcId);
  const perTopic = new Map<number, { total: number; correct: number }>();
  for (const q of bank) {
    const t = perTopic.get(q.level1TopicId) ?? { total: 0, correct: 0 };
    t.total += 1;
    if (latest.get(q.id) === true) t.correct += 1;
    perTopic.set(q.level1TopicId, t);
  }
  let num = 0;
  let den = 0;
  for (const t of perTopic.values()) {
    num += t.correct; // w_t · (correct_t / total_t) with w_t = total_t
    den += t.total;
  }
  return den > 0 ? num / den : null;
}
