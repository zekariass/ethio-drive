import { defaultLocale, isLocale, type Locale } from '@/i18n/config';

/** The locale of the current browser URL (first path segment), or the default locale. */
export function currentLocale(): Locale {
  if (typeof window === 'undefined') return defaultLocale;
  const segment = window.location.pathname.split('/')[1];
  return isLocale(segment) ? segment : defaultLocale;
}

/**
 * Prefixes an app path with the locale, for the few places that must use
 * window.location (outside React, e.g. the axios interceptor).
 */
export function localizedPath(path: string, locale: Locale = currentLocale()): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `/${locale}${normalized === '/' ? '' : normalized}`;
}
