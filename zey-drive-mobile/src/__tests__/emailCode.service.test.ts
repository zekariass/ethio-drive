/**
 * Email code auth service tests
 *
 * Tests requestEmailCode and verifyEmailCode API calls.
 */

import { apiClient } from "@/api/client";
import { requestEmailCode, verifyEmailCode } from "@/services/auth/authService";

// ── Mocks ────────────────────────────────────────────────────────────

jest.mock("@/api/client");

const mockedPost = apiClient.post as jest.MockedFunction<typeof apiClient.post>;

// ── Tests ────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
});

describe("requestEmailCode", () => {
  it("calls POST /v1/auth/email/request-code with email", async () => {
    mockedPost.mockResolvedValueOnce({
      data: {
        data: {
          method: "code",
          message: "Code sent",
          resendCooldownSeconds: 60,
        },
      },
    });

    const result = await requestEmailCode({ email: "user@example.com" });

    expect(mockedPost).toHaveBeenCalledWith("/v1/auth/email/request-code", {
      email: "user@example.com",
    });
    expect(result.method).toBe("code");
    expect(result.resendCooldownSeconds).toBe(60);
  });

  it("returns method password for a review account", async () => {
    mockedPost.mockResolvedValueOnce({
      data: {
        data: {
          method: "password",
          message: "Sign in with your password",
          resendCooldownSeconds: 0,
        },
      },
    });

    const result = await requestEmailCode({ email: "review@example.com" });

    expect(result.method).toBe("password");
  });

  it("throws when response data is empty", async () => {
    mockedPost.mockResolvedValueOnce({ data: {} });

    await expect(requestEmailCode({ email: "user@example.com" })).rejects.toThrow(
      "Request email code returned empty data",
    );
  });
});

describe("verifyEmailCode", () => {
  it("calls POST /v1/auth/email/verify-code with email, code and jurisdictionId", async () => {
    const mockAuthResponse = {
      userId: "user-1",
      email: "user@example.com",
      fullName: null,
      role: "user",
      authProvider: "email",
      guest: false,
      emailVerified: true,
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

    const result = await verifyEmailCode({ email: "user@example.com", code: "123456", jurisdictionId: 1 });

    expect(mockedPost).toHaveBeenCalledWith("/v1/auth/email/verify-code", {
      email: "user@example.com",
      code: "123456",
      jurisdictionId: 1,
    });
    expect(result.userId).toBe("user-1");
    expect(result.accessToken).toBe("access-token");
    expect(result.refreshToken).toBe("refresh-token");
  });

  it("throws when response data is empty", async () => {
    mockedPost.mockResolvedValueOnce({ data: {} });

    await expect(
      verifyEmailCode({ email: "user@example.com", code: "123456" }),
    ).rejects.toThrow("Verify email code returned empty data");
  });
});
