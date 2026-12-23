import { useMemo } from "react";
import { LEASE_WARNING_DAYS } from "@/config/license";
import { getContentDb } from "./db";
import { getPackSettings, type SearchHit } from "./repos/contentRepo";
import { countFreeMocksUsed } from "./repos/userRepo";
import type { LeaseStatus } from "./lease";
import { useOfflineStore } from "./store";
import { useLocalQuery } from "./useLocalQuery";

export interface Entitlement {
  premium: boolean;
  /** epoch ms, or null without a lease */
  leaseUntil: number | null;
  /** whole days until the lease ends (0 = today), null without a lease */
  daysLeft: number | null;
  /** true when premium and the lease ends within LEASE_WARNING_DAYS */
  leaseEndingSoon: boolean;
  freeTopicIds: number[];
  freeBookIds: number[];
  freeMockTests: number;
  freeMockTestsLeft: number;
  status: LeaseStatus;
  deviceRevoked: boolean;
  loading: boolean;
}

interface FreeTier {
  topicIds: number[];
  bookIds: number[];
  freeMockTests: number;
  usedLocal: number;
}

async function loadFreeTier(): Promise<FreeTier> {
  const db = await getContentDb();
  const topics = await db.getAllAsync<{ id: number }>(
    `SELECT t.id FROM topics t LEFT JOIN topics p ON p.id = t.parent_id WHERE t.is_free = 1 OR p.is_free = 1`,
  );
  const books = await db.getAllAsync<{ id: number }>("SELECT id FROM books WHERE is_free = 1");
  const settings = await getPackSettings();
  return {
    topicIds: topics.map((t) => t.id),
    bookIds: books.map((b) => b.id),
    freeMockTests: settings.freeMockTests,
    usedLocal: await countFreeMocksUsed(),
  };
}

/**
 * What the learner may open right now. Premium comes only from a valid signed
 * lease; everyone else (guests included) gets the free tier from the pack,
 * extended by the lease's `free` block when there is one.
 */
export function useEntitlement(): Entitlement {
  const lease = useOfflineStore((s) => s.lease);
  const { data: free, loading } = useLocalQuery(loadFreeTier, [], ["content", "mock", "lease"]);

  return useMemo(() => {
    const claims = lease.status === "ok" ? lease.claims : null;
    const premium = !!claims?.premium;
    const now = Date.now();
    const daysLeft = lease.leaseUntil != null ? Math.max(0, Math.floor((lease.leaseUntil - now) / 86400_000)) : null;
    const freeTopicIds = Array.from(new Set([...(free?.topicIds ?? []), ...(claims?.free?.topicIds ?? [])]));
    const freeBookIds = Array.from(new Set([...(free?.bookIds ?? []), ...(claims?.free?.bookIds ?? [])]));
    const freeMockTests = claims?.free?.mockTests ?? free?.freeMockTests ?? 1;
    const used = Math.max(free?.usedLocal ?? 0, claims?.free?.mockTestsUsed ?? 0);
    return {
      premium,
      leaseUntil: lease.leaseUntil,
      daysLeft,
      leaseEndingSoon: premium && daysLeft != null && daysLeft < LEASE_WARNING_DAYS,
      freeTopicIds,
      freeBookIds,
      freeMockTests,
      freeMockTestsLeft: premium ? freeMockTests : Math.max(0, freeMockTests - used),
      status: lease.status,
      deviceRevoked: lease.deviceRevoked,
      loading,
    };
  }, [lease, free, loading]);
}

/** Lock rules (CONTRACT §3 free rules), shared by every screen. */
export function isTopicLocked(ent: Pick<Entitlement, "premium" | "freeTopicIds">, topicId: number): boolean {
  return !ent.premium && !ent.freeTopicIds.includes(topicId);
}

export function isSectionLocked(
  ent: Pick<Entitlement, "premium" | "freeBookIds">,
  section: { isFree: boolean; bookId: number },
): boolean {
  return !ent.premium && !section.isFree && !ent.freeBookIds.includes(section.bookId);
}

/** A sign is Premium when its handbook section is (CONTRACT free rules: sections decide). */
export function isSignLocked(ent: Pick<Entitlement, "premium">, sign: { isFree: boolean }): boolean {
  return !ent.premium && !sign.isFree;
}

export function isBookLocked(ent: Pick<Entitlement, "premium" | "freeBookIds">, book: { id: number; isFree: boolean }): boolean {
  return !ent.premium && !book.isFree && !ent.freeBookIds.includes(book.id);
}

/**
 * Whether a search result is locked for the learner, by the same rules as the screen it opens: a section by
 * its own lock, a sign by its handbook section, a question when both its topic and its level-1 topic are
 * locked (as in the section reader).
 */
export function isSearchHitLocked(
  ent: Pick<Entitlement, "premium" | "freeBookIds" | "freeTopicIds">,
  hit: Pick<SearchHit, "kind" | "access">,
): boolean {
  if (ent.premium) return false;
  const a = hit.access;
  if (hit.kind === "section") return a.bookId == null ? !a.isFree : isSectionLocked(ent, { isFree: a.isFree, bookId: a.bookId });
  if (hit.kind === "sign") return isSignLocked(ent, { isFree: a.isFree });
  if (a.topicId == null) return true;
  return isTopicLocked(ent, a.topicId) && isTopicLocked(ent, a.level1TopicId ?? a.topicId);
}

/** True when a mock test can be started (premium, or free tests left). */
export function canStartMock(ent: Pick<Entitlement, "premium" | "freeMockTestsLeft">): boolean {
  return ent.premium || ent.freeMockTestsLeft > 0;
}
