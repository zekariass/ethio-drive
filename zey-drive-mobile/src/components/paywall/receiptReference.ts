/**
 * Recognises what was typed as the receipt number, so an obvious mistake is caught before anything is sent.
 * Same rules as the server (ReceiptReference.java), which checks again; keep the two equal.
 * CBE: only the old FT number needs the last 8 digits of the payer's account. Receipt links and the newer
 * reference codes do not.
 */

export type ReceiptProblem = "not_a_receipt_number" | "receipt_is_cbe" | "receipt_is_telebirr" | "account_digits_required";

const CBE_FT = /^FT[A-Z0-9]{10}$/i;
const CBE_OLD_LINK = /^(https?:\/\/)?apps\.cbe\.com\.et(:100)?\/?\?id=FT[A-Z0-9]{10}\d{8}$/i;
const CBE_NEW_LINK = /^(https?:\/\/)?mbreciept\.cbe\.com\.et\/[A-Z0-9-]+\/?$/i;
const CBE_NEW_CODE = /^(?!FT)[A-Z0-9-]{15,40}$/i;
const CBE_HOST = /\bcbe\.com\.et\b/i;
/** Telebirr numbers are 10 characters today; a little room is left in case that changes. */
const TELEBIRR = /^[A-Z0-9]{8,20}$/i;
const TELEBIRR_USUAL = /^(?!FT)[A-Z0-9]{10}$/i;

/** The form field that holds the last digits of the payer's account. */
export const ACCOUNT_DIGITS_FIELD = "account_suffix";

/** Shown in the "what to enter" guide. Each one has a shape that the rules below accept. */
export const RECEIPT_EXAMPLES = {
  cbeLink: "https://mbreciept.cbe.com.et/v2-hfHCxOZd0QH5buv1k84C",
  cbeCode: "v2-hfHCxOZd0QH5buv1k84C",
  cbeFt: "FT25357ABC12",
  /** A CBE account; the last 8 digits are the part to type. */
  account: "1000123456789",
  telebirr: "DLQ666J37U",
} as const;

/** Room for a pasted receipt link, so that a CBE link under Telebirr is recognised instead of being cut off. */
export function receiptInputLimit(rail: string | null | undefined, configured?: number): number | undefined {
  return rail === "TELEBIRR" || rail === "CBE" ? 150 : configured;
}

const clean = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, "");

/** Whether the form should ask for the 8 account digits: only once an FT number is being typed. */
export function needsAccountDigits(rail: string | null | undefined, reference: string | null | undefined): boolean {
  return rail !== "CBE" || /^FT/i.test(clean(reference));
}

/** Null when the details can be sent. Only Telebirr and CBE have known shapes; other methods are not judged. */
export function receiptProblem(
  rail: string | null | undefined,
  reference: string,
  accountDigits?: string | null,
): ReceiptProblem | null {
  const r = clean(reference);
  if (rail === "TELEBIRR") {
    if (CBE_FT.test(r) || CBE_HOST.test(r)) return "receipt_is_cbe";
    return TELEBIRR.test(r) ? null : "not_a_receipt_number";
  }
  if (rail === "CBE") {
    if (CBE_FT.test(r)) return /^\d{8}$/.test((accountDigits ?? "").replace(/[\s-]+/g, "")) ? null : "account_digits_required";
    if (CBE_OLD_LINK.test(r) || CBE_NEW_LINK.test(r) || CBE_NEW_CODE.test(r)) return null;
    return TELEBIRR_USUAL.test(r) ? "receipt_is_telebirr" : "not_a_receipt_number";
  }
  return null;
}

/** The server's refusal of the receipt details (400 RECEIPT_DETAILS_INVALID), or null for any other error. */
export function receiptRefusal(error: unknown): ReceiptProblem | null {
  const e = (error as { response?: { data?: { error?: { code?: string; details?: unknown } } } })?.response?.data?.error;
  if (e?.code !== "RECEIPT_DETAILS_INVALID") return null;
  return typeof e.details === "string" ? (e.details as ReceiptProblem) : "not_a_receipt_number";
}
