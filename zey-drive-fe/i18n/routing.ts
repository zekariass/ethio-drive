import { defineRouting } from 'next-intl/routing';
import { createNavigation } from 'next-intl/navigation';
import { locales, defaultLocale } from './config';

export const routing = defineRouting({
  locales: [...locales],
  defaultLocale,
  localePrefix: 'always',
});

/** Locale-aware navigation helpers. Always use these instead of next/navigation and next/link. */
export const { Link, redirect, usePathname, useRouter, getPathname } = createNavigation(routing);
