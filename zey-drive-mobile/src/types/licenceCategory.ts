/** Licence category (from license_category.md API docs) */
export interface LicenceCategoryResponse {
  id: number;
  code: string;
  name: string;
  description: string;
  translations: Record<string, unknown>;
  isDefault: boolean;
  localIconUrl: string;
  questionCount: number;
}
