"use client"

import { Suspense, useEffect, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import { AlertTriangle, CalendarCheck, Crown, RefreshCw, ShieldCheck, Smartphone, WifiOff } from 'lucide-react'
import { useAuthStore } from '@/lib/store'
import { usePremium } from '@/lib/hooks/use-premium'
import { fetchPackages } from '@/lib/api/billing'
import type { BillingPackage } from '@/lib/billing/types'
import { PackageCard } from '@/components/billing/package-card'
import { CheckoutDialog } from '@/components/billing/checkout-dialog'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'

function PricingContent() {
  const t = useTranslations('pricing')
  const locale = useLocale()
  const searchParams = useSearchParams()
  const reason = searchParams.get('reason')
  const user = useAuthStore((s) => s.user)
  const { isPremium, expiresAt } = usePremium()
  const [packages, setPackages] = useState<BillingPackage[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [selected, setSelected] = useState<BillingPackage | null>(null)

  const [reloadKey, setReloadKey] = useState(0)
  const jurisdictionId = user?.activeJurisdictionId

  useEffect(() => {
    let cancelled = false
    fetchPackages(locale, jurisdictionId)
      .then((list) => {
        if (cancelled) return
        setPackages(list)
        setStatus('ready')
      })
      .catch((error) => {
        if (cancelled) return
        console.error('Failed to load packages', error)
        setStatus('error')
      })
    return () => { cancelled = true }
  }, [locale, jurisdictionId, reloadKey])

  const load = () => {
    setStatus('loading')
    setReloadKey((n) => n + 1)
  }

  const featuredId = (packages.find((p) => p.badge) ?? packages[Math.min(1, packages.length - 1)])?.id

  return (
    <div className="mx-auto max-w-6xl px-0 py-2 sm:py-6">
      <div className="mx-auto max-w-2xl text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-xs font-bold text-primary-soft-foreground">
          <Crown className="size-3.5" /> {t('eyebrow')}
        </span>
        <h1 className="mt-4 text-3xl font-bold sm:text-[2.5rem] sm:leading-tight">{t('title')}</h1>
        <p className="mt-3 text-base text-muted-foreground sm:text-lg">{t('subtitle')}</p>
      </div>

      <div className="mx-auto mt-8 max-w-3xl space-y-3">
        {reason && !isPremium && (
          <Alert variant="warning">
            <AlertTriangle />
            <div>
              <AlertTitle>{reason === 'free_usage_exceeded' ? t('reasonFreeUsedTitle') : t('reasonPremiumTitle')}</AlertTitle>
              <AlertDescription>{reason === 'free_usage_exceeded' ? t('reasonFreeUsedBody') : t('reasonPremiumBody')}</AlertDescription>
            </div>
          </Alert>
        )}
        {isPremium && (
          <Alert variant="success">
            <CalendarCheck />
            <div>
              <AlertTitle>{t('activeTitle')}</AlertTitle>
              <AlertDescription>
                {expiresAt ? t('activeUntil', { date: new Date(expiresAt).toLocaleDateString(locale) }) : t('activeLifetime')}
                {' '}{t('extendHint')}
              </AlertDescription>
            </div>
          </Alert>
        )}
      </div>

      <div className="mt-10">
        {status === 'loading' && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[420px] rounded-2xl" />)}
          </div>
        )}
        {status === 'error' && (
          <div className="mx-auto flex max-w-md flex-col items-center rounded-2xl border border-border bg-card p-8 text-center shadow-card">
            <WifiOff className="size-8 text-muted-foreground" />
            <p className="mt-3 font-bold">{t('loadErrorTitle')}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t('loadErrorBody')}</p>
            <Button className="mt-5" variant="outline" onClick={() => void load()}><RefreshCw />{t('retry')}</Button>
          </div>
        )}
        {status === 'ready' && packages.length === 0 && (
          <div className="mx-auto max-w-md rounded-2xl border border-dashed border-border p-8 text-center">
            <p className="font-bold">{t('emptyTitle')}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t('emptyBody')}</p>
          </div>
        )}
        {status === 'ready' && packages.length > 0 && (
          <div className={`grid gap-5 sm:grid-cols-2 ${packages.length >= 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
            {packages.map((pkg) => (
              <PackageCard
                key={pkg.id}
                pkg={pkg}
                featured={pkg.id === featuredId}
                onSelect={setSelected}
                ctaLabel={isPremium ? t('extend') : t('choose')}
              />
            ))}
          </div>
        )}
      </div>

      <div className="mx-auto mt-10 grid max-w-4xl gap-4 sm:grid-cols-3">
        {[
          { icon: ShieldCheck, title: t('trustSecureTitle'), body: t('trustSecureBody') },
          { icon: Smartphone, title: t('trustTelebirrTitle'), body: t('trustTelebirrBody') },
          { icon: CalendarCheck, title: t('trustNoRenewTitle'), body: t('trustNoRenewBody') },
        ].map(({ icon: Icon, title, body }) => (
          <div key={title} className="flex gap-3 rounded-2xl border border-border bg-card p-4">
            <Icon className="mt-0.5 size-5 shrink-0 text-primary" />
            <div>
              <p className="text-sm font-bold">{title}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">{body}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="mx-auto mt-14 max-w-3xl">
        <h2 className="text-xl font-bold">{t('faqTitle')}</h2>
        <Accordion type="single" collapsible className="mt-4 rounded-2xl border border-border bg-card px-5">
          {(['renew', 'devices', 'languages', 'refund'] as const).map((key) => (
            <AccordionItem key={key} value={key}>
              <AccordionTrigger>{t(`faq.${key}.q`)}</AccordionTrigger>
              <AccordionContent>{t(`faq.${key}.a`)}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>

      <CheckoutDialog pkg={selected} onOpenChange={(open) => !open && setSelected(null)} />
    </div>
  )
}

export default function PricingPage() {
  return (
    <div>
      <Suspense>
        <PricingContent />
      </Suspense>
    </div>
  )
}
