"use client"

import { useLocale, useTranslations } from 'next-intl'
import { Check, Sparkles } from 'lucide-react'
import type { BillingPackage } from '@/lib/billing/types'
import { formatBirr } from '@/lib/billing/money'
import { Badge } from '@/components/ui/badge'
import { MarkdownView } from '@/components/content/markdown-view'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface PackageCardProps {
  pkg: BillingPackage
  featured?: boolean
  onSelect?: (pkg: BillingPackage) => void
  ctaLabel?: string
  compact?: boolean
}

export function PackageCard({ pkg, featured, onSelect, ctaLabel, compact }: PackageCardProps) {
  const t = useTranslations('pricing')
  const locale = useLocale()
  // payableMinor is what the server charges (sale applied); strike the list price when it is lower.
  const price = pkg.payableMinor ?? pkg.salePriceMinor ?? pkg.amountMinor
  const onSale = price < pkg.amountMinor
  const badgeLabel = pkg.badge === 'popular' ? t('badgePopular') : pkg.badge === 'best_value' ? t('badgeBestValue') : pkg.badge
  const perMonth = !pkg.isLifetime && pkg.durationMonths && pkg.durationMonths > 1
    ? Math.round(price / pkg.durationMonths)
    : null

  const periodLabel = pkg.isLifetime
    ? t('periodLifetime')
    : pkg.durationDays
      ? t('periodDays', { count: pkg.durationDays })
      : pkg.durationMonths
        ? t('periodMonths', { count: pkg.durationMonths })
        : pkg.period

  const features = [
    t('featureAllTopics'),
    t('featureQuestionBank'),
    t('featureMockTests'),
    t('featureLanguages'),
    pkg.maxDevices ? t('featureDevices', { count: pkg.maxDevices }) : t('featureOffline'),
    ...(pkg.isLifetime ? [t('featureLifetime')] : []),
  ]

  return (
    <div
      className={cn(
        'relative flex h-full flex-col rounded-2xl border bg-card p-6 shadow-card transition-shadow hover:shadow-raised',
        featured ? 'border-primary ring-2 ring-primary/20' : 'border-border'
      )}
    >
      <div className="flex min-h-7 items-start justify-between gap-2">
        <h3 className="text-lg font-bold">{pkg.name}</h3>
        {badgeLabel ? (
          <Badge variant="highlight"><Sparkles />{badgeLabel}</Badge>
        ) : onSale ? (
          <Badge variant="highlight-soft">{t('sale')}</Badge>
        ) : null}
      </div>
      {pkg.description && !compact && <p className="mt-1 text-sm text-muted-foreground">{pkg.description}</p>}

      <div className="mt-5">
        {onSale && (
          <p className="text-sm font-semibold text-subtle-foreground line-through">{formatBirr(pkg.amountMinor, locale)}</p>
        )}
        <p className="flex items-baseline gap-2">
          <span className="text-3xl font-bold tracking-tight">{formatBirr(price, locale)}</span>
        </p>
        <p className="mt-1 text-sm text-muted-foreground">{periodLabel}</p>
        {perMonth != null && (
          <p className="mt-1 text-xs font-semibold text-primary">{t('perMonth', { price: formatBirr(perMonth, locale) })}</p>
        )}
        {onSale && pkg.saleEndsAt && (
          <p className="mt-1 text-xs font-semibold text-highlight-soft-foreground">
            {t('saleEnds', { date: new Date(pkg.saleEndsAt).toLocaleDateString(locale) })}
          </p>
        )}
      </div>

      {!compact && pkg.featuresMd && (
        <MarkdownView source={pkg.featuresMd} size="sm" className="mt-6" />
      )}

      {!compact && !pkg.featuresMd && (
        <ul className="mt-6 space-y-3 text-sm">
          {features.map((f) => (
            <li key={f} className="flex gap-2.5">
              <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                <Check className="size-3.5" />
              </span>
              <span>{f}</span>
            </li>
          ))}
        </ul>
      )}

      {onSelect && (
        <Button className="mt-6 w-full" size="lg" variant={featured ? 'default' : 'outline'} onClick={() => onSelect(pkg)}>
          {ctaLabel ?? t('choose')}
        </Button>
      )}
    </div>
  )
}
