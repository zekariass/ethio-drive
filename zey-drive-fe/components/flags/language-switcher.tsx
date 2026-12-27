"use client"

import { useContentLanguageStore, useAuthStore } from '@/lib/store';
import { UserLanguageInfo } from '@/lib/types';
import { isLocale, localeNames } from '@/i18n/config';
import { cn } from '@/lib/utils';

/** Content language chips (question text language). Native names, never flags. */
export function LanguageSwitcher() {
  const { language, setLanguage } = useContentLanguageStore();
  const user = useAuthStore(state => state.user);
  const languages = user?.userLanguages || [];

  if (languages.length < 2) {
    return null;
  }

  return (
    <div className="flex flex-wrap gap-1.5 max-sm:-mx-5 max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:px-5 max-sm:[scrollbar-width:none]" role="radiogroup">
      {languages.map((info: UserLanguageInfo) => {
        const code = info.language.code;
        const isActive = language === code;
        const label = isLocale(code) ? localeNames[code] : info.language.displayName;

        return (
          <button
            key={code}
            type="button"
            role="radio"
            aria-checked={isActive}
            lang={code}
            onClick={() => {
              setLanguage(code);
            }}
            className={cn(
              'inline-flex h-9 shrink-0 items-center rounded-full border px-3.5 text-sm font-semibold transition-colors',
              isActive
                ? 'border-primary bg-primary-soft text-primary-soft-foreground'
                : 'border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground'
            )}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
