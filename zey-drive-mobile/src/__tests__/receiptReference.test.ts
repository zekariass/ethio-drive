import { RECEIPT_EXAMPLES, needsAccountDigits, receiptProblem, receiptRefusal } from "@/components/paywall/receiptReference";

/** The same cases are in ReceiptReferenceTest.java of the server: keep them equal. */
const CASES: [rail: string | null, reference: string, digits: string, expected: string | null][] = [
  ["TELEBIRR", "DLN4XK2Q7P", "", null],
  ["TELEBIRR", " dln4xk 2q7p ", "", null],
  ["TELEBIRR", "someone@example.com", "", "not_a_receipt_number"],
  ["TELEBIRR", "1234", "", "not_a_receipt_number"],
  ["TELEBIRR", "FT24123ABCDE", "", "receipt_is_cbe"],
  ["TELEBIRR", "https://mbreciept.cbe.com.et/aB3dEf9Gh2", "", "receipt_is_cbe"],
  ["CBE", "FT24123ABCDE", "12345678", null],
  ["CBE", "ft24123abcde", "1234 5678", null],
  ["CBE", "FT24123ABCDE", "", "account_digits_required"],
  ["CBE", "FT24123ABCDE", "1234567", "account_digits_required"],
  ["CBE", "FT24123ABCDE", "FT241234", "account_digits_required"],
  ["CBE", "https://apps.cbe.com.et:100/?id=FT24123ABCDE12345678", "", null],
  ["CBE", "https://mbreciept.cbe.com.et/aB3dEf9Gh2", "", null],
  ["CBE", "mbreciept.cbe.com.et/aB3dEf9Gh2", "", null],
  ["CBE", "aB3dEf9Gh2Jk4Lm", "", null],
  ["CBE", "3f2a1b4c-5d6e-7f80-91a2-b3c4d5e6f708", "", null],
  ["CBE", "DLN4XK2Q7P", "", "receipt_is_telebirr"],
  ["CBE", "someone@example.com", "", "not_a_receipt_number"],
  ["CBE", "FT24123ABC", "12345678", "not_a_receipt_number"],
  ["CBE", "FT24123ABCDEF", "12345678", "not_a_receipt_number"],
  ["CBE", "https://example.com/aB3dEf9Gh2", "", "not_a_receipt_number"],
  ["CBE_BIRR", "anything", "", null],
  [null, "anything", "", null],
];

describe("receiptProblem", () => {
  it.each(CASES)("%s %s [%s] -> %s", (rail, reference, digits, expected) => {
    expect(receiptProblem(rail, reference, digits)).toBe(expected);
  });
});

describe("needsAccountDigits", () => {
  it("asks for the digits only while an FT number is typed under CBE", () => {
    expect(needsAccountDigits("CBE", "")).toBe(false);
    expect(needsAccountDigits("CBE", "ft2")).toBe(true);
    expect(needsAccountDigits("CBE", "https://mbreciept.cbe.com.et/aB3")).toBe(false);
  });
  it("leaves other methods, and servers that do not name the rail, as they are", () => {
    expect(needsAccountDigits("ABYSSINIA", "")).toBe(true);
    expect(needsAccountDigits(undefined, "")).toBe(true);
  });
});

describe("receiptRefusal", () => {
  const err = (code: string, details?: unknown) => ({ response: { data: { error: { code, details } } } });
  it("reads the server's reason", () => {
    expect(receiptRefusal(err("RECEIPT_DETAILS_INVALID", "receipt_is_cbe"))).toBe("receipt_is_cbe");
    expect(receiptRefusal(err("RECEIPT_DETAILS_INVALID"))).toBe("not_a_receipt_number");
    expect(receiptRefusal(err("BAD_REQUEST"))).toBeNull();
    expect(receiptRefusal(new Error("offline"))).toBeNull();
  });
});

describe("examples in the guide", () => {
  it("would be accepted by the form", () => {
    const { cbeLink, cbeCode, cbeFt, account, telebirr } = RECEIPT_EXAMPLES;
    expect(receiptProblem("CBE", cbeLink)).toBeNull();
    expect(receiptProblem("CBE", cbeCode)).toBeNull();
    expect(cbeLink.endsWith(cbeCode)).toBe(true);
    expect(receiptProblem("CBE", cbeFt, account.slice(-8))).toBeNull();
    expect(receiptProblem("TELEBIRR", telebirr)).toBeNull();
  });
});
