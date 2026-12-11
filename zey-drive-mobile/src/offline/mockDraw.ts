/**
 * Mock-test random draw (CONTRACT §5). Pure: the random source is injected so
 * the algorithm is unit-testable; production passes `secureRandomInt`
 * (crypto.getRandomValues via expo-crypto).
 *
 * Clarifications recorded in CONTRACT §5 ("Draw details"):
 *  - Topic order = level-1 topic `sort` ascending, then id ascending.
 *  - `topicWeights` keys are level-1 topic ids. With a non-empty map, topics not in
 *    it (or with weight ≤ 0) get weight 0: quota 0, used only as a last resort
 *    for shortfall, after every weighted topic is full.
 *  - Remainder: one extra question each, by largest fractional part, ties by topic order.
 *  - Shortfall: handed out one question at a time, round-robin over topics with spare
 *    questions, in the same order as the remainder (fraction desc, then topic order).
 *  - If the bank is smaller than `totalQuestions`, the test is shorter.
 */

export interface DrawQuestion {
  id: number;
  /** level-1 topic: the question's own topic, or that topic's parent */
  level1TopicId: number;
  type: "SINGLE_CHOICE" | "TRUE_FALSE" | string;
  shuffleOptions: boolean;
  /** option ids in authoring (position) order */
  optionIds: number[];
}

export interface DrawTopic {
  id: number;
  sort: number;
}

export interface DrawConfig {
  totalQuestions: number;
  topicWeights: Record<string, number> | null | undefined;
}

export interface DrawInput {
  config: DrawConfig;
  bank: DrawQuestion[];
  /** level-1 topics (for ordering); topics missing here sort last by id */
  topics: DrawTopic[];
  /** question ids from the user's last `avoidRecentSessions` mock tests */
  recentIds: number[];
}

export interface DrawResult {
  questionIds: number[];
  optionOrder: Record<string, number[]>;
  /** final per-topic counts, for diagnostics and tests */
  quotas: Record<string, number>;
}

/** Returns a uniform integer in [0, max). */
export type RandomInt = (max: number) => number;

export function fisherYates<T>(items: readonly T[], rng: RandomInt): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = rng(i + 1);
    const t = a[i];
    a[i] = a[j];
    a[j] = t;
  }
  return a;
}

interface TopicSlot {
  id: number;
  order: number; // index in topic order
  weight: number;
  available: number;
  exact: number;
  quota: number;
}

/** Step 1 + 2: weights and quotas per level-1 topic. Exported for tests. */
export function computeQuotas(
  total: number,
  bank: DrawQuestion[],
  topics: DrawTopic[],
  topicWeights: Record<string, number> | null | undefined,
): Map<number, number> {
  const available = new Map<number, number>();
  for (const q of bank) available.set(q.level1TopicId, (available.get(q.level1TopicId) ?? 0) + 1);

  const known = new Map(topics.map((t) => [t.id, t]));
  const ids = new Set<number>([...topics.map((t) => t.id), ...available.keys()]);
  const ordered = Array.from(ids).sort((a, b) => {
    const ta = known.get(a);
    const tb = known.get(b);
    if (ta && tb) return ta.sort - tb.sort || a - b;
    if (ta) return -1;
    if (tb) return 1;
    return a - b;
  });

  const explicit = topicWeights && Object.keys(topicWeights).length > 0;
  const slots: TopicSlot[] = ordered.map((id, order) => {
    const raw = explicit ? Number(topicWeights![String(id)] ?? 0) : available.get(id) ?? 0;
    return {
      id,
      order,
      weight: Number.isFinite(raw) && raw > 0 ? raw : 0,
      available: available.get(id) ?? 0,
      exact: 0,
      quota: 0,
    };
  });

  const bankSize = bank.length;
  const target = Math.max(0, Math.min(Math.floor(total), bankSize));
  const sumW = slots.reduce((s, t) => s + t.weight, 0);

  if (sumW > 0) {
    for (const s of slots) {
      s.exact = (target * s.weight) / sumW;
      s.quota = Math.floor(s.exact);
    }
    // Remainder by largest fractional part, ties by topic order.
    const byFraction = slots
      .filter((s) => s.weight > 0)
      .sort((a, b) => b.exact - Math.floor(b.exact) - (a.exact - Math.floor(a.exact)) || a.order - b.order);
    let remainder = target - slots.reduce((s, t) => s + t.quota, 0);
    for (let i = 0; remainder > 0 && byFraction.length > 0; i = (i + 1) % byFraction.length) {
      byFraction[i].quota += 1;
      remainder--;
    }
  }

  // Cap at availability and collect the shortfall.
  let shortfall = 0;
  for (const s of slots) {
    if (s.quota > s.available) {
      shortfall += s.quota - s.available;
      s.quota = s.available;
    }
  }
  if (sumW === 0) shortfall = target;

  // Redistribute: weighted topics first (fraction desc, then order), then zero-weight topics by order.
  const fraction = (s: TopicSlot) => s.exact - Math.floor(s.exact);
  const order = [
    ...slots.filter((s) => s.weight > 0).sort((a, b) => fraction(b) - fraction(a) || a.order - b.order),
    ...slots.filter((s) => s.weight <= 0).sort((a, b) => a.order - b.order),
  ];
  const weightedFirst = [order.filter((s) => s.weight > 0), order.filter((s) => s.weight <= 0)];
  for (const group of weightedFirst) {
    while (shortfall > 0) {
      let gave = false;
      for (const s of group) {
        if (shortfall === 0) break;
        if (s.quota < s.available) {
          s.quota += 1;
          shortfall--;
          gave = true;
        }
      }
      if (!gave) break;
    }
  }

  return new Map(slots.map((s) => [s.id, s.quota]));
}

/** The full draw: steps 1–5 of CONTRACT §5. */
export function drawMockTest(input: DrawInput, rng: RandomInt): DrawResult {
  const { config, bank, topics, recentIds } = input;
  const quotas = computeQuotas(config.totalQuestions, bank, topics, config.topicWeights);
  const recent = new Set(recentIds);

  const byTopic = new Map<number, DrawQuestion[]>();
  for (const q of bank) {
    const list = byTopic.get(q.level1TopicId) ?? [];
    list.push(q);
    byTopic.set(q.level1TopicId, list);
  }

  const picked: DrawQuestion[] = [];
  // Iterate topics in a stable order so the RNG consumption is deterministic for tests.
  const topicIds = Array.from(quotas.keys()).sort((a, b) => a - b);
  for (const topicId of topicIds) {
    const quota = quotas.get(topicId) ?? 0;
    if (quota <= 0) continue;
    const shuffled = fisherYates(
      (byTopic.get(topicId) ?? []).slice().sort((a, b) => a.id - b.id),
      rng,
    );
    const fresh = shuffled.filter((q) => !recent.has(q.id));
    const seen = shuffled.filter((q) => recent.has(q.id));
    picked.push(...[...fresh, ...seen].slice(0, quota));
  }

  const finalList = fisherYates(picked, rng);
  const optionOrder: Record<string, number[]> = {};
  for (const q of finalList) {
    const keep = q.shuffleOptions === false || q.type === "TRUE_FALSE";
    optionOrder[String(q.id)] = keep ? q.optionIds.slice() : fisherYates(q.optionIds, rng);
  }

  return {
    questionIds: finalList.map((q) => q.id),
    optionOrder,
    quotas: Object.fromEntries(Array.from(quotas.entries()).map(([k, v]) => [String(k), v])),
  };
}

/** Grading (CONTRACT §5): score = correct answers; unanswered counts as wrong. */
export function gradeMock(
  questionIds: number[],
  answers: Record<string, number | null | undefined>,
  correctOptionByQuestion: Map<number, number>,
  passMark: number,
): { score: number; total: number; passed: boolean } {
  let score = 0;
  for (const id of questionIds) {
    const sel = answers[String(id)];
    if (sel != null && correctOptionByQuestion.get(id) === sel) score++;
  }
  return { score, total: questionIds.length, passed: score >= passMark };
}
