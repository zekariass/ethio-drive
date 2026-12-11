/**
 * Phone OTP auth service tests
 *
 * Tests requestPhoneOtp and verifyPhoneOtp API calls.
 */

import { apiClient } from "@/api/client";
import { requestPhoneOtp, verifyPhoneOtp } from "@/services/auth/authService";

// ── Mocks ────────────────────────────────────────────────────────────

jest.mock("@/api/client");

const mockedPost = apiClient.post as jest.MockedFunction<typeof apiClient.post>;

// ── Tests ────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
});

describe("requestPhoneOtp", () => {
  it("calls POST /v1/auth/phone/request-otp with phoneNumber", async () => {
    mockedPost.mockResolvedValueOnce({
      data: {
        data: {
          message: "OTP sent successfully",
          resendCooldownSeconds: 60,
        },
      },
    });

    const result = await requestPhoneOtp({ phoneNumber: "0912345678" });

    expect(mockedPost).toHaveBeenCalledWith("/v1/auth/phone/request-otp", {
      phoneNumber: "0912345678",
    });
    expect(result.message).toBe("OTP sent successfully");
    expect(result.resendCooldownSeconds).toBe(60);
  });

  it("throws when response data is empty", async () => {
    mockedPost.mockResolvedValueOnce({ data: {} });

    await expect(requestPhoneOtp({ phoneNumber: "0912345678" })).rejects.toThrow(
      "Request OTP returned empty data",
    );
  });
});

describe("verifyPhoneOtp", () => {
  it("calls POST /v1/auth/phone/verify-otp with phoneNumber and otp", async () => {
    const mockAuthResponse = {
      userId: "user-1",
      email: "",
      fullName: null,
      role: "user",
      authProvider: "phone",
      guest: false,
      emailVerified: false,
      activeJurisdictionId: 1,
      activeJurisdiction: null,
      userLanguages: [],
      accessToken: "access-token",
      refreshToken: "refresh-token",
      message: "Success",
    };

    mockedPost.mockResolvedValueOnce({
      data: { data: mockAuthResponse },
    });

    const result = await verifyPhoneOtp({ phoneNumber: "0912345678", otp: "123456" });

    expect(mockedPost).toHaveBeenCalledWith("/v1/auth/phone/verify-otp", {
      phoneNumber: "0912345678",
      otp: "123456",
    });
    expect(result.userId).toBe("user-1");
    expect(result.accessToken).toBe("access-token");
    expect(result.refreshToken).toBe("refresh-token");
  });

  it("throws when response data is empty", async () => {
    mockedPost.mockResolvedValueOnce({ data: {} });

    await expect(
      verifyPhoneOtp({ phoneNumber: "0912345678", otp: "123456" }),
    ).rejects.toThrow("Verify OTP returned empty data");
  });
});
