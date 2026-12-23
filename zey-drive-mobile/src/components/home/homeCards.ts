// Pure rules behind two Home cards: the pay-and-verify banner and the weakest topics.
// No React Native imports, so plain Jest tests can use it.
import type { PaymentDetail } from "@/types/billing";

const DAY_MS = 24 * 60 * 60 * 1000;
/** A payment under review keeps its banner this long (an admin may take a while). */
export const REVIEW_BANNER_DAYS = 14;
/** A rejected or failed verification is shown this long, until dismissed. */
export const FAILED_BANNER_DAYS = 7;

export type PaymentBanner =
  | { kind: "review"; payment: PaymentDetail }
  | { kind: "failed"; payment: PaymentDetail }
  /** Approved on the server but this phone is not premium yet: refresh the lease. */
  | { kind: "approved"; payment: PaymentDetail };

function outcome(status: string | null | undefined): "review" | "failed" | "success" | "other" {
  const s = String(status ?? "").toLowerCase();
  if (s === "review_required" || s === "verification_pending") return "review";
  if (s === "failed" || s === "rejected" || s === "cancelled" || s === "canceled" || s === "expired") return "failed";
  if (s === "succeeded" || s === "success" || s === "completed" || s === "paid") return "success";
  return "other";
}

/**
 * What Home should say about the learner's latest pay-and-verify payment, or null.
 * Only the newest manual payment counts: an older one under review is superseded by a newer try.
 */
export function pickPaymentBanner(
  payments: PaymentDetail[] | null | undefined,
  opts: { now: number; premium: boolean; dismissed: string[] },
): PaymentBanner | null {
  const manual = (payments ?? [])
    .filter((p) => p.paymentChannel === "MANUAL_TRANSFER" && !!p.createdAt)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const latest = manual[0];
  if (!latest) return null;
  const ageMs = opts.now - Date.parse(latest.createdAt);
  if (!Number.isFinite(ageMs)) return null;

  switch (outcome(latest.status)) {
    case "review":
      return !opts.premium && ageMs < REVIEW_BANNER_DAYS * DAY_MS ? { kind: "review", payment: latest } : null;
    case "failed":
      return !opts.premium && ageMs < FAILED_BANNER_DAYS * DAY_MS && !opts.dismissed.includes(latest.paymentReference)
        ? { kind: "failed", payment: latest }
        : null;
    case "success":
      return !opts.premium && ageMs < REVIEW_BANNER_DAYS * DAY_MS ? { kind: "approved", payment: latest } : null;
    default:
      return null;
  }
}

export interface TopicScoreInput {
  id: number;
  name: string;
  sort: number;
  parentId: number | null;
  questionCount: number;
  /** distinct questions whose latest answer is correct */
  correct: number;
}

export interface WeakTopic {
  id: number;
  name: string;
  /** 0–1, same measure as the readiness ring: correct / all questions of the topic */
  score: number;
}

/** A topic at or above this share counts as strong and is not suggested. */
export const STRONG_TOPIC = 0.8;

/**
 * The main topics that pull readiness down most: lowest correct-share first (unanswered questions
 * count as not yet correct, as in the ring), strong topics left out, at most `limit`.
 */
export function pickWeakTopics(topics: TopicScoreInput[], limit = 3): WeakTopic[] {
  return topics
    .filter((t) => t.parentId == null && t.questionCount > 0)
    .map((t) => ({ id: t.id, name: t.name, sort: t.sort, score: Math.min(1, t.correct / t.questionCount) }))
    .filter((t) => t.score < STRONG_TOPIC)
    .sort((a, b) => a.score - b.score || a.sort - b.sort || a.id - b.id)
    .slice(0, limit)
    .map(({ id, name, score }) => ({ id, name, score }));
}
