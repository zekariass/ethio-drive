"use client"

import { useLocale, useTranslations } from 'next-intl'
import { CalendarClock, Crown, Sparkles } from 'lucide-react'
import { Link } from '@/i18n/routing'
import { usePremium } from '@/lib/hooks/use-premium'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

function daysUntil(iso: string): number {
  return Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000)
}

/** Plan summary for the profile. Plans are prepaid with no auto-renewal, so there is nothing to cancel. */
export function SubscriptionManagement() {
  const t = useTranslations('planCard')
  const locale = useLocale()
  const { isPremium, expiresAt } = usePremium()

  const daysLeft = expiresAt ? daysUntil(expiresAt) : null
  const expiringSoon = daysLeft != null && daysLeft <= 7

  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className={isPremium ? 'flex size-11 items-center justify-center rounded-xl bg-highlight text-highlight-foreground' : 'flex size-11 items-center justify-center rounded-xl bg-muted text-muted-foreground'}>
            <Crown className="size-5" />
          </span>
          <div>
            <p className="text-sm text-muted-foreground">{t('label')}</p>
            <p className="text-lg font-bold">{isPremium ? t('premium') : t('free')}</p>
          </div>
        </div>
        {isPremium && <Badge variant={expiringSoon ? 'highlight-soft' : 'success'}>{expiringSoon ? t('endingSoon') : t('active')}</Badge>}
      </div>

      <div className="mt-4 text-sm text-muted-foreground">
        {isPremium ? (
          <p className="flex items-center gap-2">
            <CalendarClock className="size-4" />
            {expiresAt
              ? t('until', { date: new Date(expiresAt).toLocaleDateString(locale), days: Math.max(daysLeft ?? 0, 0) })
              : t('lifetime')}
          </p>
        ) : (
          <p>{t('freeBody')}</p>
        )}
      </div>

      <Button asChild className="mt-5 w-full sm:w-auto" variant={isPremium ? 'outline' : 'default'}>
        <Link href="/pricing"><Sparkles />{isPremium ? t('extend') : t('upgrade')}</Link>
      </Button>
      {isPremium && <p className="mt-3 text-xs text-muted-foreground">{t('noRenew')}</p>}
    </div>
  )
}
