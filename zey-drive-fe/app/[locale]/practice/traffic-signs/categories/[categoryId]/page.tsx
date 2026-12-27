"use client"

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { ArrowLeft, OctagonAlert } from 'lucide-react'
import { Link } from '@/i18n/routing'
import { useContentLanguageStore } from '@/lib/store'
import { usePremium } from '@/lib/hooks/use-premium'
import { loadTrafficSigns } from '@/lib/api/traffic-signs'
import { apiErrorText, type SignCategory } from '@/lib/api/learn'
import { LanguageSwitcher as ContentLanguageChips } from '@/components/flags/language-switcher'
import { EmptyState, ErrorState } from '@/components/common/state-views'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { SignCard } from '@/components/traffic-signs/sign-card'
import { SignDetailDialog } from '@/components/traffic-signs/sign-detail-dialog'

export default function TrafficSignCategoryPage() {
  const params = useParams()
  const categoryId = Number(params.categoryId)
  const t = useTranslations('trafficSignsCategoryPage')
  const tp = useTranslations('trafficSignsPage')
  const tc = useTranslations('common')
  const language = useContentLanguageStore((s) => s.language)
  const { isPremium } = usePremium()

  const [category, setCategory] = useState<SignCategory | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const [openIndex, setOpenIndex] = useState<number | null>(null)

  const load = useCallback((force = false) => {
    loadTrafficSigns(language, force, isPremium)
      .then((list) => { setError(null); setCategory(list.find((c) => c.id === categoryId) ?? null) })
      .catch((e) => setError(apiErrorText(e) ?? ''))
  }, [language, categoryId, isPremium])
  const retry = () => { setError(null); setCategory(undefined); load(true) }

  useEffect(() => { load() }, [load])

  const signs = category?.signs ?? []
  const current = openIndex !== null ? signs[openIndex] ?? null : null

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between animate-fade-up">
        <div className="min-w-0">
          <Link
            href="/practice/traffic-signs"
            className="mb-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg text-sm font-semibold text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="size-4" />{t('backToCategories')}
          </Link>
          <h1 className="text-2xl font-bold sm:text-3xl">{category?.name ?? tp('title')}</h1>
          <p className="mt-1 text-muted-foreground">{category?.description || t('subtitle')}</p>
          {signs.length > 0 && <Badge variant="soft" className="mt-3">{t('signsCount', { count: signs.length })}</Badge>}
        </div>
        <ContentLanguageChips />
      </header>

      {error !== null ? (
        <ErrorState title={t('loadError')} description={error || undefined} onRetry={retry} retryLabel={tc('retry')} />
      ) : category === undefined ? (
        <div className="grid grid-cols-2 gap-3 min-[380px]:grid-cols-3 sm:grid-cols-4 lg:gap-4" aria-busy="true" aria-label={tc('loading')}>
          {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="aspect-[4/5] rounded-2xl" />)}
        </div>
      ) : signs.length === 0 ? (
        <EmptyState icon={OctagonAlert} title={t('emptyTitle')} />
      ) : (
        <div className="grid grid-cols-2 gap-3 min-[380px]:grid-cols-3 sm:grid-cols-4 lg:gap-4">
          {signs.map((sign, index) => <SignCard key={sign.id} sign={sign} index={index} onOpen={setOpenIndex} />)}
        </div>
      )}

      <SignDetailDialog
        open={current !== null}
        onOpenChange={(open) => { if (!open) setOpenIndex(null) }}
        sign={current}
        index={openIndex ?? 0}
        total={signs.length}
        onPrevious={() => setOpenIndex((i) => (i !== null && i > 0 ? i - 1 : i))}
        onNext={() => setOpenIndex((i) => (i !== null && i < signs.length - 1 ? i + 1 : i))}
      />
    </div>
  )
}
