import { fetchReferralQuote, normaliseReferralCode, referralRefusalReason } from "@/api/referrals";
import { apiClient } from "@/api/client";

jest.mock("@/api/client", () => ({ apiClient: { get: jest.fn() } }));

// Referral codes on the pay-by-transfer screen: what is sent, and how a refusal at payment time is read.
describe("referral codes", () => {
  it("codes are capitals and digits only", () => {
    expect(normaliseReferralCode(" selam-e2e ")).toBe("SELAME2E");
    expect(normaliseReferralCode("አበበ")).toBe("");
  });

  it("quote sends the cleaned code and the package", async () => {
    (apiClient.get as jest.Mock).mockResolvedValueOnce({
      data: { success: true, data: { code: "SELAM", valid: true, listMinor: 60000, payableMinor: 51000, discountMinor: 9000 } },
    });
    const q = await fetchReferralQuote("selam", 2);
    expect(apiClient.get).toHaveBeenCalledWith("/v1/referrals/quote", { params: { code: "SELAM", packageId: 2 } });
    expect(q.payableMinor).toBe(51000);
  });

  it("a refused code at payment time gives the reason; other errors give null", () => {
    const refused = { response: { data: { error: { code: "REFERRAL_CODE_INVALID", details: "NOT_APPROVED" } } } };
    expect(referralRefusalReason(refused)).toBe("NOT_APPROVED");
    expect(referralRefusalReason({ response: { data: { error: { code: "REFERRAL_CODE_INVALID" } } } })).toBe("NOT_FOUND");
    expect(referralRefusalReason({ response: { data: { error: { code: "VALIDATION_ERROR" } } } })).toBeNull();
    expect(referralRefusalReason(new Error("Network Error"))).toBeNull();
  });
});
