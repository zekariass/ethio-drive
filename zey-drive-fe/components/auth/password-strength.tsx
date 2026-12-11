"use client"

import { useTranslations } from 'next-intl'
import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

const RULES = [
  { key: 'reqLength', test: (p: string) => p.length >= 8 },
  { key: 'reqUppercase', test: (p: string) => /[A-Z]/.test(p) },
  { key: 'reqNumber', test: (p: string) => /[0-9]/.test(p) },
  { key: 'reqSymbol', test: (p: string) => /[^A-Za-z0-9]/.test(p) },
] as const

const LEVELS = [
  { label: 'strengthWeak', bar: 'bg-destructive', text: 'text-destructive' },
  { label: 'strengthFair', bar: 'bg-highlight', text: 'text-warning' },
  { label: 'strengthGood', bar: 'bg-primary', text: 'text-primary' },
  { label: 'strengthStrong', bar: 'bg-success', text: 'text-success' },
] as const

/** Strength meter, optionally with a checklist of password rules. */
export function PasswordStrength({ password, showRequirements = false }: { password: string; showRequirements?: boolean }) {
  const t = useTranslations('authCommon')
  const results = RULES.map((rule) => ({ key: rule.key, met: rule.test(password) }))
  const score = results.filter((r) => r.met).length
  const level = score > 0 ? LEVELS[score - 1] : null

  return (
    <div className="space-y-2 pt-1" aria-live="polite">
      <div className="flex gap-1.5" aria-hidden>
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className={cn('h-1.5 flex-1 rounded-full transition-colors duration-300', level && i <= score ? level.bar : 'bg-muted')} />
        ))}
      </div>
      {level && (
        <p className={cn('text-xs font-semibold', level.text)}>
          {t('strengthLabel', { level: t(level.label) })}
        </p>
      )}
      {showRequirements && (
        <ul className="grid grid-cols-1 gap-x-4 gap-y-1.5 pt-1 sm:grid-cols-2">
          {results.map((req) => (
            <li key={req.key} className={cn('flex items-center gap-2 text-xs', req.met ? 'font-medium text-success' : 'text-muted-foreground')}>
              <span className={cn('flex size-4 shrink-0 items-center justify-center rounded-full', req.met ? 'bg-success-soft' : 'bg-muted')}>
                {req.met ? <Check className="size-3" strokeWidth={3} aria-hidden /> : <span className="size-1 rounded-full bg-subtle-foreground" />}
              </span>
              {t(req.key)}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
