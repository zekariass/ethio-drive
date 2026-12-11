/**
 * usePhoneOtp hook tests
 *
 * Tests request OTP, verify OTP, resend countdown, error handling,
 * and success routing logic.
 */

import { renderHook, act } from "@testing-library/react-hooks";
import { requestPhoneOtp, verifyPhoneOtp } from "@/services/auth/authService";
import { useAuthStore } from "@/store/auth";
import { clearUserDataOnSignIn } from "@/utils/dataClear";
import { usePhoneOtp } from "@/hooks/usePhoneOtp";

// ── Mocks ────────────────────────────────────────────────────────────

jest.mock("@/services/auth/authService");
jest.mock("@/store/auth");
jest.mock("@/utils/dataClear");

const mockedRequestPhoneOtp = requestPhoneOtp as jest.MockedFunction<typeof requestPhoneOtp>;
const mockedVerifyPhoneOtp = verifyPhoneOtp as jest.MockedFunction<typeof verifyPhoneOtp>;
const mockedUseAuthStore = useAuthStore as unknown as jest.Mock;
const mockedClearUserData = clearUserDataOnSignIn as jest.MockedFunction<typeof clearUserDataOnSignIn>;

// ── Helpers ──────────────────────────────────────────────────────────

function makeAxiosError(status: number, message: string, code?: string) {
  return {
    response: {
      status,
      data: {
        error: { message, code },
      },
    },
    message: "Request failed",
  };
}

function setupAuthStore(overrides: Record<string, unknown> = {}) {
  const defaults = {
    setAuthFromResponse: jest.fn().mockResolvedValue(undefined),
    isGuest: false,
  };
  mockedUseAuthStore.mockImplementation((selector: (s: Record<string, unknown>) => unknown) =>
    selector({ ...defaults, ...overrides }),
  );
}

// ── Tests ────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
  setupAuthStore();
});

afterEach(() => {
  jest.useRealTimers();
});

describe("usePhoneOtp", () => {
  // ── Request OTP ──────────────────────────────────────────────────

  describe("requestOtp", () => {
    it("returns true and starts countdown on success", async () => {
      mockedRequestPhoneOtp.mockResolvedValueOnce({
        message: "OTP sent",
        resendCooldownSeconds: 60,
      });

      const { result } = renderHook(() => usePhoneOtp());

      let success: boolean | undefined;
      await act(async () => {
        success = await result.current.requestOtp("0912345678");
      });

      expect(success).toBe(true);
      expect(result.current.requestError).toBeNull();
      expect(result.current.resendCountdown).toBe(60);
      expect(mockedRequestPhoneOtp).toHaveBeenCalledWith({ phoneNumber: "0912345678" });
    });

    it("sets error on 400 validation error", async () => {
      mockedRequestPhoneOtp.mockRejectedValueOnce(
        makeAxiosError(400, "Invalid phone number format"),
      );

      const { result } = renderHook(() => usePhoneOtp());

      let success: boolean | undefined;
      await act(async () => {
        success = await result.current.requestOtp("invalid");
      });

      expect(success).toBe(false);
      expect(result.current.requestError).toBe("Invalid phone number format");
    });

    it("sets rate-limit error on 429", async () => {
      mockedRequestPhoneOtp.mockRejectedValueOnce(
        makeAxiosError(429, "Too many requests. Wait 120 seconds."),
      );

      const { result } = renderHook(() => usePhoneOtp());

      let success: boolean | undefined;
      await act(async () => {
        success = await result.current.requestOtp("0912345678");
      });

      expect(success).toBe(false);
      expect(result.current.requestError).toContain("Too many requests");
    });

    it("sets generic error on network failure", async () => {
      mockedRequestPhoneOtp.mockRejectedValueOnce({
        message: "Network Error",
      });

      const { result } = renderHook(() => usePhoneOtp());

      let success: boolean | undefined;
      await act(async () => {
        success = await result.current.requestOtp("0912345678");
      });

      expect(success).toBe(false);
      expect(result.current.requestError).toBeTruthy();
    });
  });

  // ── Verify OTP ───────────────────────────────────────────────────

  describe("verifyOtp", () => {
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

    it("returns true and calls setAuthFromResponse on success", async () => {
      mockedVerifyPhoneOtp.mockResolvedValueOnce(mockAuthResponse);
      const setAuthFromResponse = jest.fn().mockResolvedValue(undefined);
      setupAuthStore({ setAuthFromResponse });

      const { result } = renderHook(() => usePhoneOtp());

      let success: boolean | undefined;
      await act(async () => {
        success = await result.current.verifyOtp("0912345678", "123456");
      });

      expect(success).toBe(true);
      expect(setAuthFromResponse).toHaveBeenCalledWith(mockAuthResponse);
    });

    it("clears guest data when upgrading from guest", async () => {
      mockedVerifyPhoneOtp.mockResolvedValueOnce(mockAuthResponse);
      setupAuthStore({ isGuest: true, setAuthFromResponse: jest.fn().mockResolvedValue(undefined) });

      const { result } = renderHook(() => usePhoneOtp());

      await act(async () => {
        await result.current.verifyOtp("0912345678", "123456");
      });

      expect(mockedClearUserData).toHaveBeenCalled();
    });

    it("sets invalid OTP error on 401", async () => {
      mockedVerifyPhoneOtp.mockRejectedValueOnce(
        makeAxiosError(401, "Invalid or expired OTP"),
      );

      const { result } = renderHook(() => usePhoneOtp());

      let success: boolean | undefined;
      await act(async () => {
        success = await result.current.verifyOtp("0912345678", "000000");
      });

      expect(success).toBe(false);
      expect(result.current.verifyError).toBe("Invalid or expired OTP");
    });

    it("sets too-many-attempts error and mustResend on 429 with TOO_MANY_REQUESTS code", async () => {
      mockedVerifyPhoneOtp.mockRejectedValueOnce(
        makeAxiosError(429, "Too many attempts", "TOO_MANY_REQUESTS"),
      );

      const { result } = renderHook(() => usePhoneOtp());

      let success: boolean | undefined;
      await act(async () => {
        success = await result.current.verifyOtp("0912345678", "000000");
      });

      expect(success).toBe(false);
      expect(result.current.verifyError).toBeTruthy();
      expect(result.current.mustResend).toBe(true);
    });

    it("sets validation error on 400", async () => {
      mockedVerifyPhoneOtp.mockRejectedValueOnce(
        makeAxiosError(400, "OTP must be 6 digits"),
      );

      const { result } = renderHook(() => usePhoneOtp());

      let success: boolean | undefined;
      await act(async () => {
        success = await result.current.verifyOtp("0912345678", "12");
      });

      expect(success).toBe(false);
      expect(result.current.verifyError).toBe("OTP must be 6 digits");
    });
  });

  // ── Resend countdown ─────────────────────────────────────────────

  describe("resend countdown", () => {
    it("counts down over time", async () => {
      mockedRequestPhoneOtp.mockResolvedValueOnce({
        message: "OTP sent",
        resendCooldownSeconds: 3,
      });

      const { result } = renderHook(() => usePhoneOtp());

      await act(async () => {
        await result.current.requestOtp("0912345678");
      });

      expect(result.current.resendCountdown).toBe(3);

      act(() => {
        jest.advanceTimersByTime(1000);
      });
      expect(result.current.resendCountdown).toBe(2);

      act(() => {
        jest.advanceTimersByTime(1000);
      });
      expect(result.current.resendCountdown).toBe(1);

      act(() => {
        jest.advanceTimersByTime(1000);
      });
      expect(result.current.resendCountdown).toBe(0);
    });
  });

  // ── Resend OTP ───────────────────────────────────────────────────

  describe("resendOtp", () => {
    it("clears verifyError and mustResend, then calls requestOtp", async () => {
      mockedRequestPhoneOtp.mockResolvedValueOnce({
        message: "OTP sent",
        resendCooldownSeconds: 60,
      });

      const { result } = renderHook(() => usePhoneOtp());

      await act(async () => {
        await result.current.resendOtp("0912345678");
      });

      expect(result.current.verifyError).toBeNull();
      expect(result.current.mustResend).toBe(false);
      expect(mockedRequestPhoneOtp).toHaveBeenCalledWith({ phoneNumber: "0912345678" });
    });
  });
});
