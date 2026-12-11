// ── Profile types — from profile.md API spec ────────────────────────

export interface Country {
  id: number;
  name: string;
  code: string;
  flagEmoji: string;
  active: boolean;
}

export interface Jurisdiction {
  id: number;
  name: string;
  countryId: number;
  active: boolean;
}

export interface UserJurisdiction {
  id: number;
  jurisdictionId: number;
  jurisdiction: Jurisdiction;
  jurisdictionName: string;
  countryName: string;
  isActive: boolean;
  hasActiveEntitlement: boolean;
}

export interface JurisdictionLanguage {
  id: number;
  code: string;
  name: string;
  displayName: string;
  shortDisplayName: string;
  flagUrl: string;
  direction: string;
  isPrimary: boolean;
  isActive: boolean;
}

export interface UserLanguageInfo {
  id: number;
  jurisdictionId: number;
  jurisdictionCode: string;
  language: {
    id: number;
    code: string;
    name: string;
    displayName: string;
    shortDisplayName: string;
    flagUrl: string;
    direction: "ltr" | "rtl";
  };
}

export interface BackendSubscription {
  isActive: boolean;
  /** e.g. "arifpay", "manual_transfer" */
  provider?: string;
  type?: string;
  status?: string;
  expiresAt?: string;
  currentPeriodEnd?: string;
  autoRenew?: boolean;
}

export interface UserSetting {
  name: string;
  value: string;
}

export interface AddJurisdictionRequest {
  jurisdictionId: number;
}

export interface BulkAddLanguagesRequest {
  jurisdictionId: number;
  languageIds: number[];
}
