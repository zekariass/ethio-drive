import { computeQuotas, drawMockTest, fisherYates, gradeMock, type DrawQuestion, type DrawTopic } from "@/offline/mockDraw";

/** Deterministic PRNG (mulberry32) so draws are reproducible in tests. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return (max: number) => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    const r = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    return Math.floor(r * max);
  };
}

let nextId = 1;
function makeBank(counts: Record<number, number>, opts: Partial<DrawQuestion> = {}): DrawQuestion[] {
  const out: DrawQuestion[] = [];
  for (const [topic, n] of Object.entries(counts)) {
    for (let i = 0; i < n; i++) {
      const id = nextId++;
      out.push({
        id,
        level1TopicId: Number(topic),
        type: "SINGLE_CHOICE",
        shuffleOptions: true,
        optionIds: [id * 10 + 1, id * 10 + 2, id * 10 + 3, id * 10 + 4],
        ...opts,
      });
    }
  }
  return out;
}

const topics: DrawTopic[] = [
  { id: 1, sort: 10 },
  { id: 2, sort: 20 },
  { id: 3, sort: 30 },
];

const sum = (m: Map<number, number>) => Array.from(m.values()).reduce((a, b) => a + b, 0);

beforeEach(() => {
  nextId = 1;
});

describe("computeQuotas", () => {
  it("uses explicit weights with floor quotas", () => {
    const bank = makeBank({ 1: 100, 2: 100, 3: 100 });
    const q = computeQuotas(50, bank, topics, { "1": 40, "2": 10 });
    expect(q.get(1)).toBe(40);
    expect(q.get(2)).toBe(10);
    expect(q.get(3)).toBe(0);
  });

  it("weights by eligible question count when topicWeights is empty", () => {
    const bank = makeBank({ 1: 30, 2: 10, 3: 10 });
    const q = computeQuotas(10, bank, topics, {});
    expect(q.get(1)).toBe(6);
    expect(q.get(2)).toBe(2);
    expect(q.get(3)).toBe(2);
    expect(sum(q)).toBe(10);
  });

  it("hands out the remainder by largest fractional part", () => {
    // 10 * (1/3, 1/3, 1/3) = 3.33 each → floors 3,3,3, remainder 1 → tie → topic order → topic 1
    const bank = makeBank({ 1: 20, 2: 20, 3: 20 });
    const q = computeQuotas(10, bank, topics, { "1": 1, "2": 1, "3": 1 });
    expect([q.get(1), q.get(2), q.get(3)]).toEqual([4, 3, 3]);

    // weights 1,2,4 of 7 → 10*1/7=1.43, 10*2/7=2.86, 10*4/7=5.71 → floors 1,2,5 (8), remainder 2 → .86 then .71
    const q2 = computeQuotas(10, bank, topics, { "1": 1, "2": 2, "3": 4 });
    expect([q2.get(1), q2.get(2), q2.get(3)]).toEqual([1, 3, 6]);
  });

  it("breaks fractional ties by topic sort order, not id", () => {
    const reordered: DrawTopic[] = [
      { id: 1, sort: 30 },
      { id: 2, sort: 10 },
      { id: 3, sort: 20 },
    ];
    const bank = makeBank({ 1: 20, 2: 20, 3: 20 });
    const q = computeQuotas(10, bank, reordered, {});
    expect([q.get(1), q.get(2), q.get(3)]).toEqual([3, 4, 3]);
  });

  it("caps at availability and redistributes the shortfall", () => {
    // weights 1:1:1 → 4,3,3 but topic 1 has only 1 question: shortfall 3
    const bank = makeBank({ 1: 1, 2: 20, 3: 20 });
    const q = computeQuotas(10, bank, topics, { "1": 1, "2": 1, "3": 1 });
    expect(q.get(1)).toBe(1);
    expect(sum(q)).toBe(10);
    // round-robin over topics 2,3 (equal fractions → topic order): +2, +1
    expect(q.get(2)).toBe(5);
    expect(q.get(3)).toBe(4);
  });

  it("uses zero-weight topics only after weighted topics are full", () => {
    const bank = makeBank({ 1: 3, 2: 2, 3: 50 });
    const q = computeQuotas(10, bank, topics, { "1": 1, "2": 1 });
    expect(q.get(1)).toBe(3);
    expect(q.get(2)).toBe(2);
    expect(q.get(3)).toBe(5);
  });

  it("shrinks the test when the bank is smaller than totalQuestions", () => {
    const bank = makeBank({ 1: 3, 2: 2 });
    const q = computeQuotas(50, bank, topics, {});
    expect(q.get(1)).toBe(3);
    expect(q.get(2)).toBe(2);
    expect(sum(q)).toBe(5);
  });

  it("returns nothing for an empty bank", () => {
    expect(sum(computeQuotas(10, [], topics, {}))).toBe(0);
  });
});

describe("drawMockTest", () => {
  it("draws exactly total distinct questions matching the quotas", () => {
    const bank = makeBank({ 1: 40, 2: 20, 3: 10 });
    const res = drawMockTest({ config: { totalQuestions: 20, topicWeights: { "1": 2, "2": 1, "3": 1 } }, bank, topics, recentIds: [] }, seeded(7));
    expect(res.questionIds).toHaveLength(20);
    expect(new Set(res.questionIds).size).toBe(20);
    const topicOf = new Map(bank.map((q) => [q.id, q.level1TopicId]));
    const counts: Record<number, number> = {};
    for (const id of res.questionIds) counts[topicOf.get(id)!] = (counts[topicOf.get(id)!] ?? 0) + 1;
    expect(counts).toEqual({ 1: 10, 2: 5, 3: 5 });
    expect(res.quotas).toEqual({ "1": 10, "2": 5, "3": 5 });
  });

  it("avoids recent questions when enough fresh ones exist", () => {
    const bank = makeBank({ 1: 10 });
    const recentIds = bank.slice(0, 6).map((q) => q.id);
    for (let seed = 1; seed < 20; seed++) {
      const res = drawMockTest({ config: { totalQuestions: 4, topicWeights: {} }, bank, topics, recentIds }, seeded(seed));
      expect(res.questionIds.some((id) => recentIds.includes(id))).toBe(false);
    }
  });

  it("falls back to recent questions only for the missing count", () => {
    const bank = makeBank({ 1: 10 });
    const recentIds = bank.slice(0, 8).map((q) => q.id);
    const res = drawMockTest({ config: { totalQuestions: 5, topicWeights: {} }, bank, topics, recentIds }, seeded(3));
    const fresh = res.questionIds.filter((id) => !recentIds.includes(id));
    expect(fresh).toHaveLength(2);
    expect(res.questionIds).toHaveLength(5);
  });

  it("shuffles options unless shuffleOptions is false or the type is TRUE_FALSE", () => {
    const shuffled = makeBank({ 1: 30 });
    const fixed = makeBank({ 2: 5 }, { shuffleOptions: false });
    const tf = makeBank({ 3: 5 }, { type: "TRUE_FALSE" }).map((q) => ({ ...q, optionIds: q.optionIds.slice(0, 2) }));
    const bank = [...shuffled, ...fixed, ...tf];
    const res = drawMockTest({ config: { totalQuestions: 40, topicWeights: {} }, bank, topics, recentIds: [] }, seeded(11));
    const byId = new Map(bank.map((q) => [q.id, q]));
    let anyShuffled = false;
    for (const id of res.questionIds) {
      const q = byId.get(id)!;
      const order = res.optionOrder[String(id)];
      expect([...order].sort((a, b) => a - b)).toEqual([...q.optionIds].sort((a, b) => a - b));
      if (!q.shuffleOptions || q.type === "TRUE_FALSE") {
        expect(order).toEqual(q.optionIds);
      } else if (order.join() !== q.optionIds.join()) {
        anyShuffled = true;
      }
    }
    expect(anyShuffled).toBe(true);
  });

  it("shuffles the combined list across topics", () => {
    const bank = makeBank({ 1: 20, 2: 20 });
    const res = drawMockTest({ config: { totalQuestions: 20, topicWeights: {} }, bank, topics, recentIds: [] }, seeded(5));
    const topicSeq = res.questionIds.map((id) => bank.find((q) => q.id === id)!.level1TopicId);
    const firstHalfAllSame = topicSeq.slice(0, 10).every((t) => t === topicSeq[0]);
    expect(firstHalfAllSame).toBe(false);
  });
});

describe("fisherYates", () => {
  it("is a permutation and does not mutate the input", () => {
    const input = [1, 2, 3, 4, 5, 6];
    const out = fisherYates(input, seeded(1));
    expect(input).toEqual([1, 2, 3, 4, 5, 6]);
    expect([...out].sort()).toEqual(input);
  });
});

describe("gradeMock", () => {
  it("counts unanswered as wrong and applies the pass mark", () => {
    const correct = new Map([
      [1, 11],
      [2, 21],
      [3, 31],
    ]);
    expect(gradeMock([1, 2, 3], { "1": 11, "2": 22 }, correct, 1)).toEqual({ score: 1, total: 3, passed: true });
    expect(gradeMock([1, 2, 3], { "1": 11 }, correct, 2)).toEqual({ score: 1, total: 3, passed: false });
  });
});
