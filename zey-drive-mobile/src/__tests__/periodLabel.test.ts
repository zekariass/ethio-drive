jest.mock("lucide-react-native", () => ({ CreditCard: "CreditCard", ReceiptText: "ReceiptText" }));

import { periodLabel } from "../components/paywall/paywallUtils";

// Echoes the key and any count, so the test sees which text was picked.
const t = ((key: string, opts?: { count?: number }) =>
  opts?.count != null ? `${key}:${opts.count}` : key) as any;

const pkg = (period: string, extra: Record<string, unknown> = {}) =>
  ({ id: 1, code: period, name: "Name", description: "", amountMinor: 100, currency: "ETB", period, ...extra }) as any;

describe("periodLabel", () => {
  it("names day packages in days", () => {
    expect(periodLabel(pkg("1_DAY"), t)).toBe("paywall.period.oneDay");
    expect(periodLabel(pkg("7_DAY"), t)).toBe("paywall.period.days:7");
    expect(periodLabel(pkg("14_day"), t)).toBe("paywall.period.days:14");
  });

  it("keeps month, year and lifetime labels", () => {
    expect(periodLabel(pkg("1_MONTH"), t)).toBe("paywall.period.oneMonth");
    expect(periodLabel(pkg("1_YEAR"), t)).toBe("paywall.period.oneYear");
    expect(periodLabel(pkg("LIFETIME", { isLifetime: true }), t)).toBe("paywall.period.lifetime");
    expect(periodLabel(pkg("2_MONTH", { periodDisplay: "2 Months" }), t)).toBe("2 Months");
  });
});
