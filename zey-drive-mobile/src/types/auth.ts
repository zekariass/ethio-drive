import type { LanguageInfo } from "./jurisdiction";

// ── Nested objects in AuthResponse ────────────────────────────────────

export interface AuthJurisdictionInfo {
  id: number;
  code: string;
  name: string;
  country: AuthCountryInfo;
}

export interface AuthCountryInfo {
  id: number;
  code: string;
  name: string;
  flagUrl: string;
  mainLanguageCode: string;
}

export interface AuthLanguageInfo {
  id: number;
  code: string;
  name: string;
  displayName: string;
  shortDisplayName: string;
  flagUrl: string;
  direction: "ltr" | "rtl";
}

export interface AuthUserLanguageInfo {
  id: number;
  jurisdictionId: number;
  jurisdictionCode: string;
  language: AuthLanguageInfo;
}

// ── AuthResponse — returned by register, login, refresh, guest, social, upgrade ──

export interface AuthResponse {
  userId: string;
  email: string;
  fullName: string | null;
  role: string;
  authProvider: string;
  guest: boolean;
  emailVerified: boolean;
  activeJurisdictionId: number | null;
  activeJurisdiction: AuthJurisdictionInfo | null;
  userLanguages: AuthUserLanguageInfo[];
  accessToken: string;
  refreshToken: string;
  message: string | null;
}

// ── Request types ─────────────────────────────────────────────────────

export interface GuestAuthRequest {
  jurisdictionId: number;
  languageIds: number[];
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  fullName?: string;
  jurisdictionId: number;
  languageIds?: number[];
}

export interface LoginRequest {
  email: string;
  password: string;
}

export type GuestUpgradeProvider = "email" | "google" | "apple";

export interface GuestUpgradeRequest {
  provider: GuestUpgradeProvider;
  idToken?: string | null;
  email?: string | null;
  password?: string | null;
  fullName?: string | null;
  jurisdictionId?: number | null;
  languageIds?: number[];
}

export interface SocialAuthRequest {
  idToken: string;
  jurisdictionId?: number | null;
  languageIds?: number[];
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  newPassword: string;
}

export interface VerifyEmailRequest {
  token: string;
}

export interface ChangePasswordRequest {
  current_password: string;
  new_password: string;
}

// ── Phone OTP ────────────────────────────────────────────────────────

export interface RequestOtpRequest {
  phoneNumber: string;
}

export interface PhoneOtpResponse {
  message: string;
  resendCooldownSeconds: number;
}

export interface VerifyOtpRequest {
  phoneNumber: string;
  otp: string;
  /** For a new account (defaults to Ethiopia on the server). */
  jurisdictionId?: number | null;
  languageIds?: number[];
}

// ── Email code ───────────────────────────────────────────────────────

export interface RequestEmailCodeRequest {
  email: string;
}

/** "code": a 6-digit code was emailed. "password": store-review account, nothing sent; sign in with its password. */
export type EmailSignInMethod = "code" | "password";

export interface EmailCodeResponse {
  method: EmailSignInMethod;
  resendCooldownSeconds: number;
  message: string;
}

export interface VerifyEmailCodeRequest {
  email: string;
  code: string;
  /** For a new account (defaults to Ethiopia on the server). */
  jurisdictionId?: number | null;
  languageIds?: number[];
}

// ── Session metadata (persisted in AsyncStorage) ─────────────────────

export type UserType = "guest" | "user";

export interface SessionMetadata {
  userType: UserType;
  userId: string;
  email?: string | null;
  fullName?: string | null;
  guest?: boolean;
  authProvider?: string | null;
  activeJurisdictionId?: number | null;
}

// ── Auth status for store ────────────────────────────────────────────

export type AuthStatus =
  | "idle"
  | "loading"
  | "authenticated"
  | "signedOut"
  | "sessionExpired"
  | "error";
