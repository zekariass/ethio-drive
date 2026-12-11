import { getRequestConfig } from 'next-intl/server';
import { routing } from './routing';
import { isLocale } from './config';

type Messages = Record<string, unknown>;

/** Deep merge: values from `override` win, missing keys fall back to `base`. */
function withFallback(base: Messages, override: Messages): Messages {
  const out: Messages = { ...base };
  for (const [key, value] of Object.entries(override)) {
    const baseValue = base[key];
    out[key] =
      value && typeof value === 'object' && !Array.isArray(value) && baseValue && typeof baseValue === 'object'
        ? withFallback(baseValue as Messages, value as Messages)
        : value;
  }
  return out;
}

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = isLocale(requested) ? requested : routing.defaultLocale;

  // Amharic is the source language: any key missing in another locale falls back to it.
  const source = (await import('../messages/am.json')).default as Messages;
  const messages = locale === 'am'
    ? source
    : withFallback(source, (await import(`../messages/${locale}.json`)).default as Messages);

  return { locale, messages };
});
