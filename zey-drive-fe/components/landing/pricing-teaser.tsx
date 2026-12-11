"use client"

import { useEffect, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { ArrowRight } from 'lucide-react'
import { Link } from '@/i18n/routing'
import { fetchPackages } from '@/lib/api/billing'
import type { BillingPackage } from '@/lib/billing/types'
import { PackageCard } from '@/components/billing/package-card'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'

export function PricingTeaser() {
  const t = useTranslations('landing')
  const locale = useLocale()
  const [packages, setPackages] = useState<BillingPackage[] | null>(null)

  useEffect(() => {
    fetchPackages(locale)
      .then(setPackages)
      .catch(() => setPackages([]))
  }, [locale])

  const featuredId = packages?.find((p) => p.badge)?.id ?? packages?.[1]?.id

  return (
    <div>
      {packages === null ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-48 rounded-2xl" />)}
        </div>
      ) : packages.length > 0 ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {packages.slice(0, 4).map((pkg) => (
            <Link key={pkg.id} href="/pricing" className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <PackageCard pkg={pkg} featured={pkg.id === featuredId} compact />
            </Link>
          ))}
        </div>
      ) : null}
      <div className="mt-8 flex justify-center">
        <Button asChild size="lg" variant="outline">
          <Link href="/pricing">{t('pricingCta')} <ArrowRight /></Link>
        </Button>
      </div>
    </div>
  )
}
