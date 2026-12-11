export interface CountryInfo {
  id: number;
  code: string;
  name: string;
}

export interface LanguageInfo {
  id: number;
  code: string;
  name: string;
  displayName: string;
  shortDisplayName: string;
  flagUrl: string;
  direction: "ltr" | "rtl";
  isPrimary: boolean;
  isActive: boolean;
}

export interface JurisdictionResponse {
  id: number;
  code: string;
  name: string;
  country: CountryInfo;
  regionCode: string;
  translations: Record<string, unknown>;
  active: boolean;
  categoryCount: number;
  questionCount: number;
  languages: LanguageInfo[];
  createdAt: string;
  updatedAt: string;
}

/** Lightweight jurisdiction stored locally after selection */
export interface StoredJurisdiction {
  id: number;
  code: string;
  name: string;
  countryCode: string;
  /** M-2: true for the built-in default used before the server list was reachable. */
  provisional?: boolean;
}
