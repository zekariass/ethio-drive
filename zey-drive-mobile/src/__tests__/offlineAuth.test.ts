import { AxiosError, AxiosHeaders } from "axios";
import { isNetworkError, isTemporaryError } from "@/services/auth/offlineAuth";

function httpError(status: number): AxiosError {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError("Request failed", "ERR_BAD_RESPONSE", config, null, {
    status,
    statusText: String(status),
    headers: {},
    config,
    data: {},
  });
}

describe("refresh failures that must not sign the user out", () => {
  it("treats no response (offline, timeout) as temporary", () => {
    const offline = new AxiosError("Network Error", "ERR_NETWORK");
    expect(isNetworkError(offline)).toBe(true);
    expect(isTemporaryError(offline)).toBe(true);
  });

  it("treats a busy or briefly broken server (429, 5xx) as temporary", () => {
    for (const status of [429, 500, 502, 503, 504]) {
      expect(isTemporaryError(httpError(status))).toBe(true);
      expect(isNetworkError(httpError(status))).toBe(false);
    }
  });

  it("treats a refusal (400, 401, 403) as final", () => {
    for (const status of [400, 401, 403]) {
      expect(isTemporaryError(httpError(status))).toBe(false);
    }
  });

  it("treats a missing refresh token (plain error) as final", () => {
    expect(isTemporaryError(new Error("No refresh token"))).toBe(false);
  });
});
