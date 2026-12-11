"use client"

import { Suspense, useTransition } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import { Check, Languages } from 'lucide-react'
import { usePathname, useRouter } from '@/i18n/routing'
import { locales, localeNames, localeShortNames, type Locale } from '@/i18n/config'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'

interface LanguageSwitcherProps {
  /** "compact" shows a short label, "full" the full native name. */
  variant?: 'compact' | 'full'
  className?: string
  align?: 'start' | 'end'
}

/** UI language switcher. Shows language names in their own script, never flags. */
export function LanguageSwitcher(props: LanguageSwitcherProps) {
  // useSearchParams needs a Suspense boundary on statically rendered pages
  return (
    <Suspense fallback={<span className={cn('inline-flex h-10 w-16 rounded-xl border border-border bg-card', props.className)} />}>
      <LanguageSwitcherInner {...props} />
    </Suspense>
  )
}

function LanguageSwitcherInner({ variant = 'compact', className, align = 'end' }: LanguageSwitcherProps) {
  const t = useTranslations('common')
  const locale = useLocale() as Locale
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()

  const changeLocale = (next: Locale) => {
    if (next === locale) return
    startTransition(() => {
      const params = searchParams.toString()
      router.replace(params ? `${pathname}?${params}` : pathname, { locale: next })
    })
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          disabled={isPending}
          aria-label={t('changeLanguage')}
          className={cn(
            'inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-3 text-sm font-semibold text-foreground',
            'transition-colors hover:bg-accent disabled:opacity-60',
            className
          )}
        >
          <Languages className="size-4 text-muted-foreground" />
          <span>{variant === 'full' ? localeNames[locale] : localeShortNames[locale]}</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="min-w-44">
        {locales.map((loc) => (
          <DropdownMenuItem
            key={loc}
            lang={loc}
            onSelect={() => changeLocale(loc)}
            className={cn('justify-between', loc === locale && 'text-primary')}
          >
            <span className="font-semibold">{localeNames[loc]}</span>
            {loc === locale && <Check className="text-primary" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
