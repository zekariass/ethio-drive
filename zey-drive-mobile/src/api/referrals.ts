import { apiClient } from "./client";

/**
 * Referral codes (CONTRACT §8, Referrals). An approved partner's code gives a learner the partner's
 * discount on their first paid purchase; the server re-checks it and fixes the price on the payment.
 */

export type ReferralReason = "NOT_FOUND" | "NOT_APPROVED" | "OWN_CODE" | "NOT_FIRST_PURCHASE";

export interface ReferralQuote {
  code: string | null;
  valid: boolean;
  reason?: ReferralReason | null;
  partnerName?: string | null;
  discountPercent?: number | null;
  /** Today's price without the code (a sale included). */
  listMinor: number;
  /** What the learner pays with the code (equals listMinor when not valid). */
  payableMinor: number;
  discountMinor: number;
  currency?: string;
}

/** A code as the server stores it: capitals and digits only. */
export const normaliseReferralCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** The price this learner pays for a package with a code. */
export async function fetchReferralQuote(code: string, packageId: number): Promise<ReferralQuote> {
  const response = await apiClient.get<{ success?: boolean; data?: ReferralQuote }>("/v1/referrals/quote", {
    params: { code: normaliseReferralCode(code), packageId },
  });
  return response.data.data as ReferralQuote;
}

/** The reason a payment was refused with REFERRAL_CODE_INVALID (the code stopped working), else null. */
export function referralRefusalReason(error: unknown): ReferralReason | null {
  const e = (error as { response?: { data?: { error?: { code?: string; details?: unknown } } } })?.response?.data?.error;
  if (e?.code !== "REFERRAL_CODE_INVALID") return null;
  return typeof e.details === "string" ? (e.details as ReferralReason) : "NOT_FOUND";
}
