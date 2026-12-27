"use client"

import { useCallback, useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { OctagonAlert } from 'lucide-react'
import { useContentLanguageStore } from '@/lib/store'
import { usePremium } from '@/lib/hooks/use-premium'
import { loadTrafficSigns } from '@/lib/api/traffic-signs'
import { apiErrorText, type SignCategory } from '@/lib/api/learn'
import { LanguageSwitcher as ContentLanguageChips } from '@/components/flags/language-switcher'
import { EmptyState, ErrorState } from '@/components/common/state-views'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { CategoryCard } from '@/components/traffic-signs/category-card'

export default function TrafficSignsPage() {
  const t = useTranslations('trafficSignsPage')
  const tc = useTranslations('common')
  const language = useContentLanguageStore((s) => s.language)
  const { isPremium } = usePremium()
  const [categories, setCategories] = useState<SignCategory[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback((force = false) => {
    loadTrafficSigns(language, force, isPremium)
      .then((list) => { setError(null); setCategories(list) })
      .catch((e) => setError(apiErrorText(e) ?? ''))
  }, [language, isPremium])
  const retry = () => { setError(null); setCategories(null); load(true) }

  useEffect(() => { load() }, [load])

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between animate-fade-up">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold sm:text-3xl">{t('title')}</h1>
          <p className="mt-1 text-muted-foreground">{t('subtitle')}</p>
          {categories && categories.length > 0 && (
            <Badge variant="soft" className="mt-3">{t('categoriesCount', { count: categories.length })}</Badge>
          )}
        </div>
        <ContentLanguageChips />
      </header>

      {error !== null ? (
        <ErrorState title={t('loadError')} description={error || undefined} onRetry={retry} retryLabel={tc('retry')} />
      ) : !categories ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2 lg:gap-4 xl:grid-cols-3" aria-busy="true" aria-label={tc('loading')}>
          {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}
        </div>
      ) : categories.length === 0 ? (
        <EmptyState icon={OctagonAlert} title={t('emptyTitle')} description={t('emptyBody')} />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2 lg:gap-4 xl:grid-cols-3">
          {categories.map((category, index) => <CategoryCard key={category.id} category={category} index={index} />)}
        </div>
      )}
    </div>
  )
}
