/**
 * Practice read models over the local databases (content.db + user.db).
 * Feature-local queries; the core repositories stay generic.
 */
import { contentRepo, userRepo, type TopicRow } from "@/offline";

export interface TopicProgress {
  questionCount: number;
  /** distinct questions answered at least once */
  answered: number;
  /** distinct questions whose latest answer is correct */
  correct: number;
  /** correct / answered, null before the first answer */
  accuracy: number | null;
  /** answered / questionCount */
  progress: number;
}

export interface PracticeOverview {
  topics: TopicRow[];
  byTopic: Map<number, TopicProgress>;
  totals: TopicProgress;
  mistakes: number;
  flagged: number;
}

function progressOf(questionCount: number, s?: userRepo.TopicStat): TopicProgress {
  const answered = s?.answered ?? 0;
  const correct = s?.correct ?? 0;
  return {
    questionCount,
    answered,
    correct,
    accuracy: answered > 0 ? correct / answered : null,
    progress: questionCount > 0 ? Math.min(1, answered / questionCount) : 0,
  };
}

/** Topics (both levels) with per-topic progress, totals and mode counts for a licence category. */
export async function loadPracticeOverview(lcId: number | null): Promise<PracticeOverview> {
  const [topics, bank] = await Promise.all([contentRepo.listAllTopics(lcId), contentRepo.getQuestionBank(lcId)]);
  const level1Map = new Map<number, number>();
  const ownMap = new Map<number, number>();
  for (const q of bank) {
    level1Map.set(q.id, q.level1TopicId);
    ownMap.set(q.id, q.topicId);
  }
  const [level1Stats, ownStats, mistakeIds, flaggedIds] = await Promise.all([
    userRepo.getTopicStats(level1Map),
    userRepo.getTopicStats(ownMap),
    userRepo.listMistakeQuestionIds(),
    userRepo.listFlaggedIds(),
  ]);

  const byTopic = new Map<number, TopicProgress>();
  for (const t of topics) {
    const stat = t.parentId == null ? level1Stats.get(t.id) : ownStats.get(t.id);
    byTopic.set(t.id, progressOf(t.questionCount, stat));
  }

  let answered = 0;
  let correct = 0;
  for (const s of level1Stats.values()) {
    answered += s.answered;
    correct += s.correct;
  }
  const inBank = new Set(bank.map((q) => q.id));
  return {
    topics,
    byTopic,
    totals: progressOf(bank.length, { answered, correct, attempts: 0 }),
    mistakes: mistakeIds.filter((id) => inBank.has(id)).length,
    flagged: flaggedIds.filter((id) => inBank.has(id)).length,
  };
}
