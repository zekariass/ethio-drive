/** Start-up screen when guest access is off: a guest account has to sign in. */
jest.mock("@/store/jurisdiction", () => ({ useJurisdictionStore: () => ({}) }));
jest.mock("@/store/auth", () => ({ useAuthStore: () => ({}) }));
jest.mock("@/store/authMethods", () => ({ useAuthMethodsStore: () => ({}) }));
jest.mock("@/services/auth/tokenService", () => ({ tokenService: {} }));
jest.mock("@/services/auth/sessionStorage", () => ({ sessionStorage: {} }));
jest.mock("@/services/auth/refreshService", () => ({ refreshTokens: jest.fn() }));
jest.mock("@/services/auth/guestMigrationService", () => ({ captureGuestForMigration: jest.fn() }));
jest.mock("@/services/auth/localGuest", () => ({}));
jest.mock("@/hooks/useJurisdictions", () => ({}));
jest.mock("@/hooks/useGuestAuth", () => ({}));
jest.mock("@/hooks/useNetworkStatus", () => ({}));
jest.mock("@/config", () => ({ ENV: { DEFAULT_JURISDICTION_ID: 1 } }));

import { deriveFlowState } from "@/hooks/useJurisdictionFlow";

type Session = { userType: "guest" | "user" | null; authed: boolean };
function screen({ userType, authed }: Session, guestEnabled: boolean, methodsLoaded = true, refreshing = false) {
  return deriveFlowState(true, true, authed, false, false, false, undefined, "idle", userType, "idle",
    refreshing, null, guestEnabled, methodsLoaded);
}

describe("deriveFlowState with guest access off", () => {
  it("sends a phone on a guest account to sign-in", () => {
    expect(screen({ userType: "guest", authed: true }, false)).toBe("signInRequired");
  });
  it("lets a guest refresh its token first, so signing in can upgrade it", () => {
    expect(screen({ userType: "guest", authed: false }, false, true, true)).toBe("authenticating");
    expect(screen({ userType: "guest", authed: false }, false)).toBe("authenticating");
  });
  it("requires sign-in when there is no session", () => {
    expect(screen({ userType: null, authed: false }, false)).toBe("signInRequired");
  });
  it("leaves a signed-in user in the app", () => {
    expect(screen({ userType: "user", authed: true }, false)).toBe("ready");
  });
  it("waits for the server's answer before deciding", () => {
    expect(screen({ userType: "guest", authed: true }, false, false)).toBe("ready");
    expect(screen({ userType: null, authed: false }, false, false)).toBe("loading");
  });
  it("keeps guests in the app while guest access is on", () => {
    expect(screen({ userType: "guest", authed: true }, true)).toBe("ready");
  });
});
