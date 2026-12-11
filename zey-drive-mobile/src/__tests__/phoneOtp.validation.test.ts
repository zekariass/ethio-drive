/**
 * Phone OTP validation tests
 *
 * Tests the client-side Ethiopian phone number validation regex
 * used by PhoneInputScreen.
 */

// ── Extract the regex from PhoneInputScreen ──────────────────────────

const ETHIOPIAN_PHONE_RE =
  /^(\+251|251|0)?(9|7)\d{8}$|^(\+251\s?|251\s?)(9|7)[\d\s]{8,11}$/;

function isLikelyEthiopianPhone(raw: string): boolean {
  const stripped = raw.replace(/[\s\-()]/g, "");
  return ETHIOPIAN_PHONE_RE.test(stripped);
}

// ── Tests ────────────────────────────────────────────────────────────

describe("Ethiopian phone validation", () => {
  describe("valid formats", () => {
    const validCases = [
      "0912345678",
      "0712345678",
      "251912345678",
      "251712345678",
      "+251912345678",
      "+251712345678",
    ];

    validCases.forEach((phone) => {
      it(`accepts ${phone}`, () => {
        expect(isLikelyEthiopianPhone(phone)).toBe(true);
      });
    });
  });

  describe("invalid formats", () => {
    const invalidCases = [
      "",
      "abc",
      "12345",
      "0812345678",
      "0612345678",
      "+251812345678",
      "251812345678",
      "+1234567890",
      "091234567",
      "091234567890",
    ];

    invalidCases.forEach((phone) => {
      it(`rejects "${phone}"`, () => {
        expect(isLikelyEthiopianPhone(phone)).toBe(false);
      });
    });
  });

  describe("with whitespace and dashes", () => {
    it("accepts 0912-345-678", () => {
      expect(isLikelyEthiopianPhone("0912-345-678")).toBe(true);
    });

    it("accepts 0912 345 678", () => {
      expect(isLikelyEthiopianPhone("0912 345 678")).toBe(true);
    });

    it("accepts (091) 234-5678", () => {
      expect(isLikelyEthiopianPhone("(091) 234-5678")).toBe(true);
    });
  });
});
