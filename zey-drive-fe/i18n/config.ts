export const locales = ['am', 'om', 'ti', 'en'] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = 'am';

/** Language names in their own script. Never use flags for languages. */
export const localeNames: Record<Locale, string> = {
  am: 'አማርኛ',
  om: 'Afaan Oromoo',
  ti: 'ትግርኛ',
  en: 'English',
};

/** Short labels for compact switchers. */
export const localeShortNames: Record<Locale, string> = {
  am: 'አማ',
  om: 'Oro',
  ti: 'ትግ',
  en: 'EN',
};

export function isLocale(value: string | undefined | null): value is Locale {
  return !!value && (locales as readonly string[]).includes(value);
}
