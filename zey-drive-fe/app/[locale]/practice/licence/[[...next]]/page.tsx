"use client"

import { useCallback, useEffect } from 'react'
import { useParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { ArrowLeft } from 'lucide-react'
import { LicenceGrid } from '@/components/layout/licence-grid'
import { Skeleton } from '@/components/ui/skeleton'
import { Link, useRouter } from '@/i18n/routing'
import { useLicenceCategories } from '@/lib/hooks/use-licence-categories'
import { licencePage } from '@/lib/licence-first'

/**
 * Phones and tablets: the app's licence grid, shown each time the learner opens the handbook, practice or mock
 * tests (`next`), with the current choice ticked. Without `next` (the Home card) it only changes the choice.
 */
export default function ChooseLicencePage() {
  const t = useTranslations('nav')
  const router = useRouter()
  const target = licencePage(useParams<{ next?: string[] }>().next?.[0])
  const { categories, selectedId, setSelectedId, isLoading } = useLicenceCategories()

  // Replaces the grid in the history, so Back from the next page does not land here again.
  const leave = useCallback(() => router.replace(target), [router, target])

  // Nothing to choose from: never keep the learner out of the next page.
  const empty = !isLoading && categories.length === 0
  useEffect(() => {
    if (empty) leave()
  }, [empty, leave])

  return (
    <div className="space-y-5">
      <Link href="/practice" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        {t('home')}
      </Link>
      <header>
        <h1 className="text-2xl font-bold sm:text-3xl">{t('licenceSheetTitle')}</h1>
        <p className="mt-1 text-muted-foreground">{t('licenceSheetSubtitle')}</p>
      </header>
      {categories.length > 0 ? (
        <LicenceGrid categories={categories} selectedId={selectedId} onSelect={(id) => { setSelectedId(id); leave() }} />
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4" aria-busy="true">
          <Skeleton className="col-span-full h-[76px] rounded-2xl" />
          {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
        </div>
      )}
    </div>
  )
}
