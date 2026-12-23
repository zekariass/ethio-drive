import { pickPaymentBanner, pickWeakTopics } from "@/components/home/homeCards";
import type { PaymentDetail } from "@/types/billing";

const NOW = Date.parse("2026-12-23T12:00:00Z");
const DAY = 24 * 60 * 60 * 1000;

function payment(over: Partial<PaymentDetail>): PaymentDetail {
  return {
    id: 1,
    paymentReference: "PAY-1",
    status: "review_required",
    paymentChannel: "MANUAL_TRANSFER",
    paymentMethodCode: "TELEBIRR",
    paymentMethodDisplayName: "Telebirr",
    amountMinor: 15000,
    currency: "ETB",
    createdAt: new Date(NOW - DAY).toISOString(),
    ...over,
  } as PaymentDetail;
}

const opts = { now: NOW, premium: false, dismissed: [] as string[] };

describe("pickPaymentBanner", () => {
  it("shows a payment under review", () => {
    expect(pickPaymentBanner([payment({})], opts)?.kind).toBe("review");
    expect(pickPaymentBanner([payment({ status: "verification_pending" as never })], opts)?.kind).toBe("review");
  });

  it("uses only the newest manual payment", () => {
    const old = payment({ paymentReference: "OLD", status: "review_required", createdAt: new Date(NOW - 3 * DAY).toISOString() });
    const newer = payment({ paymentReference: "NEW", status: "failed" as never, createdAt: new Date(NOW - DAY).toISOString() });
    const banner = pickPaymentBanner([old, newer], opts);
    expect(banner?.kind).toBe("failed");
    expect(banner?.payment.paymentReference).toBe("NEW");
  });

  it("ignores online payments", () => {
    expect(pickPaymentBanner([payment({ paymentChannel: "ONLINE_PAYMENT" })], opts)).toBeNull();
  });

  it("hides a dismissed or old failure", () => {
    const failed = payment({ status: "failed" as never });
    expect(pickPaymentBanner([failed], { ...opts, dismissed: ["PAY-1"] })).toBeNull();
    expect(pickPaymentBanner([payment({ status: "failed" as never, createdAt: new Date(NOW - 8 * DAY).toISOString() })], opts)).toBeNull();
  });

  it("stops the review banner after 14 days and for premium learners", () => {
    expect(pickPaymentBanner([payment({ createdAt: new Date(NOW - 15 * DAY).toISOString() })], opts)).toBeNull();
    expect(pickPaymentBanner([payment({})], { ...opts, premium: true })).toBeNull();
  });

  it("flags an approval this phone has not picked up yet", () => {
    expect(pickPaymentBanner([payment({ status: "succeeded" as never })], opts)?.kind).toBe("approved");
    expect(pickPaymentBanner([payment({ status: "succeeded" as never })], { ...opts, premium: true })).toBeNull();
  });

  it("handles no data", () => {
    expect(pickPaymentBanner(null, opts)).toBeNull();
    expect(pickPaymentBanner([], opts)).toBeNull();
  });
});

describe("pickWeakTopics", () => {
  const topic = (id: number, correct: number, questionCount = 10, extra: object = {}) => ({
    id,
    name: `T${id}`,
    sort: id,
    parentId: null,
    questionCount,
    correct,
    ...extra,
  });

  it("returns the lowest three main topics, weakest first", () => {
    const got = pickWeakTopics([topic(1, 7), topic(2, 2), topic(3, 5), topic(4, 0), topic(5, 6)]);
    expect(got.map((t) => t.id)).toEqual([4, 2, 3]);
    expect(got[0].score).toBe(0);
  });

  it("leaves out strong topics, sub-topics and empty topics", () => {
    const got = pickWeakTopics([topic(1, 8), topic(2, 3, 10, { parentId: 1 }), topic(3, 0, 0), topic(4, 4)]);
    expect(got.map((t) => t.id)).toEqual([4]);
  });

  it("breaks ties by topic order", () => {
    expect(pickWeakTopics([topic(9, 1, 10, { sort: 2 }), topic(8, 1, 10, { sort: 1 })]).map((t) => t.id)).toEqual([8, 9]);
  });
});
