/** Search results never show Premium text to a free learner (ContentSearchScreen). */
jest.mock("@/offline/db", () => ({ getContentDb: jest.fn() }));
jest.mock("@/offline/repos/contentRepo", () => ({ getPackSettings: jest.fn() }));
jest.mock("@/offline/repos/userRepo", () => ({ countFreeMocksUsed: jest.fn() }));
jest.mock("@/offline/useLocalQuery", () => ({ useLocalQuery: jest.fn() }));

import { isSearchHitLocked } from "@/offline/entitlement";

const free = { premium: false, freeBookIds: [1], freeTopicIds: [10] };
const premium = { premium: true, freeBookIds: [], freeTopicIds: [] };

describe("isSearchHitLocked", () => {
  it("opens everything for Premium", () => {
    expect(isSearchHitLocked(premium, { kind: "section", access: { isFree: false, bookId: 2 } })).toBe(false);
    expect(isSearchHitLocked(premium, { kind: "question", access: { isFree: false, topicId: 99, level1TopicId: 98 } })).toBe(false);
  });

  it("locks a paid section unless its book is free", () => {
    expect(isSearchHitLocked(free, { kind: "section", access: { isFree: false, bookId: 2 } })).toBe(true);
    expect(isSearchHitLocked(free, { kind: "section", access: { isFree: true, bookId: 2 } })).toBe(false);
    expect(isSearchHitLocked(free, { kind: "section", access: { isFree: false, bookId: 1 } })).toBe(false);
  });

  it("locks a sign by its section", () => {
    expect(isSearchHitLocked(free, { kind: "sign", access: { isFree: false } })).toBe(true);
    expect(isSearchHitLocked(free, { kind: "sign", access: { isFree: true } })).toBe(false);
  });

  it("opens a question when its topic or its level-1 topic is free", () => {
    expect(isSearchHitLocked(free, { kind: "question", access: { isFree: false, topicId: 11, level1TopicId: 10 } })).toBe(false);
    expect(isSearchHitLocked(free, { kind: "question", access: { isFree: false, topicId: 10, level1TopicId: 3 } })).toBe(false);
    expect(isSearchHitLocked(free, { kind: "question", access: { isFree: false, topicId: 11, level1TopicId: 3 } })).toBe(true);
  });

  it("treats a result with unknown access as locked", () => {
    expect(isSearchHitLocked(free, { kind: "question", access: { isFree: false } })).toBe(true);
    expect(isSearchHitLocked(free, { kind: "section", access: { isFree: false } })).toBe(true);
  });
});
