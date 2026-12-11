/**
 * Generic dynamic-content translation utility.
 *
 * Works with any backend object that carries a `translations` map keyed by
 * language code, where each value is a record of translated fields.
 *
 * Usage examples:
 *   getTranslatedText(category, "name", "am")       → Amharic category name
 *   getTranslatedText(question,  "text", "ti")       → Tigrinya question text
 *   getTranslatedText(tip,       "content", "so")    → Somali tip content
 */

/**
 * Shape of the `translations` map on any translatable backend object.
 *
 * ```json
 * {
 *   "am": { "name": "...", "description": "..." },
 *   "ti": { "name": "...", "description": "..." }
 * }
 * ```
 */
export type TranslationsMap = Record<
  string,
  Record<string, unknown> | undefined
>;

/**
 * Any backend object that may carry a `translations` map.
 * Categories, questions, explanations, tips, etc. can all satisfy this.
 */
export interface Translatable {
  translations?: TranslationsMap | null;
  [key: string]: unknown;
}

/**
 * Resolve a translated field value from a backend object.
 *
 * Priority:
 *  1. `obj.translations[activeLang][field]` — if a translation exists
 *  2. `obj[field]`                          — original / default value
 *
 * @param obj        The backend object (category, question, tip, …)
 * @param field      The field name to translate (e.g. "name", "description", "text")
 * @param activeLang The currently-selected language code (e.g. "am", "ti", "en")
 * @returns          The translated string, or the original value, or empty string.
 */
export function getTranslatedText<T extends Translatable>(
  obj: T,
  field: string,
  activeLang: string | null | undefined,
): string {
  // Original / fallback value
  const original = typeof obj[field] === "string" ? (obj[field] as string) : "";

  // No language selected, or it's English (source language) → original
  if (!activeLang || activeLang === "" || activeLang === "en") {
    return original;
  }

  // No translations map on this object
  if (!obj.translations) {
    return original;
  }

  // Look up the language entry
  const translation = obj.translations[activeLang];
  if (translation && typeof translation[field] === "string") {
    return translation[field] as string;
  }

  // Fallback to original
  return original;
}
