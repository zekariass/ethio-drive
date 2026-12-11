/** Language details nested in UserLanguageResponse (from language.md API docs) */
export interface LanguageResponse {
  id: number;
  code: string;
  name: string;
  displayName: string | null;
  shortDisplayName: string | null;
  flagUrl: string;
  direction: "ltr" | "rtl" | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** User language preference (from language.md API docs) */
export interface UserLanguageResponse {
  id: number;
  userId: string;
  jurisdictionId: number;
  jurisdictionCode: string;
  jurisdictionName: string;
  language: LanguageResponse;
  createdAt: string;
  updatedAt: string;
}
