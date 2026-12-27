"use client"

import { useCallback, useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { ChevronRight, Library, Lock, Signpost } from 'lucide-react'
import { Link } from '@/i18n/routing'
import { useAuthStore, useContentLanguageStore } from '@/lib/store'
import { usePremium } from '@/lib/hooks/use-premium'
import { learnApi, apiErrorText, type Book } from '@/lib/api/learn'
import { LanguageSwitcher as ContentLanguageChips } from '@/components/flags/language-switcher'
import { EmptyState, ErrorState } from '@/components/common/state-views'
import { SourcesNote } from '@/components/common/sources-note'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

/** The driving manual: chapter list (CONTRACT §2 books). */
export default function BookPage() {
  const t = useTranslations('book')
  const tc = useTranslations('common')
  const th = useTranslations('home')
  const { selectedLicenceCategoryId } = useAuthStore()
  const language = useContentLanguageStore((s) => s.language)
  const { isPremium } = usePremium()
  const [books, setBooks] = useState<Book[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    learnApi.books(selectedLicenceCategoryId)
      .then((list) => { setError(null); setBooks([...list].sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || a.id - b.id)) })
      .catch((e) => setError(apiErrorText(e) ?? ''))
  }, [selectedLicenceCategoryId])
  const retry = () => { setError(null); setBooks(null); load() }

  useEffect(() => { load() }, [load, language])

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between animate-fade-up">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">{t('title')}</h1>
          <p className="mt-1 text-muted-foreground">{t('subtitle')}</p>
        </div>
        <ContentLanguageChips />
      </header>

      {!isPremium && (
        <div className="flex items-center gap-3 rounded-2xl border border-tip-border bg-highlight-soft p-4 text-highlight-soft-foreground animate-fade-up delay-1">
          <Lock className="size-5 shrink-0" />
          <p className="flex-1 text-sm font-semibold">{t('freeNotice')}</p>
          <Link href="/pricing?reason=subscription_required" className="text-sm font-bold underline-offset-4 hover:underline">{tc('unlock')}</Link>
        </div>
      )}

      {/* The app opens the signs from Learn; the bottom tabs have no entry for them here either. */}
      <Link
        href="/practice/traffic-signs"
        className="flex items-center gap-4 rounded-2xl bg-[#6D28D9] p-4 text-white shadow-card active:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
      >
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-white/20"><Signpost className="size-6" /></span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold">{th('signsTitle')}</span>
          <span className="block text-sm opacity-90">{th('signsBody')}</span>
        </span>
        <ChevronRight className="size-5 shrink-0" />
      </Link>

      {error !== null ? (
        <ErrorState title={tc('somethingWrong')} description={error || undefined} onRetry={retry} retryLabel={tc('retry')} />
      ) : !books ? (
        <div className="space-y-3">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}</div>
      ) : books.length === 0 ? (
        <EmptyState icon={Library} title={t('emptyTitle')} description={t('emptyBody')} />
      ) : (
        <ol className="space-y-3 max-lg:grid max-lg:gap-3 max-lg:space-y-0 md:max-lg:grid-cols-2">
          {books.map((book, i) => {
            const locked = !book.isFree && !isPremium
            // A paid chapter with free sections opens normally; its locked sections show their own lock.
            const partlyFree = locked && (book.freeSectionCount ?? 0) > 0
            return (
              <li key={book.id} className={cn('animate-fade-up', `delay-${Math.min(i + 1, 5)}`)}>
                <Link
                  href={`/practice/book/${book.id}`}
                  className="group flex h-full items-center gap-4 rounded-2xl border border-border bg-card p-4 shadow-card transition-[box-shadow,border-color] hover:border-primary/30 hover:shadow-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-5"
                >
                  <span className={cn(
                    'flex size-12 shrink-0 items-center justify-center rounded-2xl text-lg font-bold tabular-nums',
                    locked && !partlyFree ? 'bg-muted text-muted-foreground' : 'bg-primary-soft text-primary',
                  )}>
                    {book.number}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs text-muted-foreground lg:hidden">{t('chapter', { number: book.number })}</span>
                    <span className="block font-bold leading-snug group-hover:text-primary">{book.title}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      {typeof book.sectionCount === 'number' && <span>{t('sectionsCount', { count: book.sectionCount })}</span>}
                      {book.isFree && !isPremium && <Badge variant="soft">{tc('free')}</Badge>}
                      {partlyFree && <Badge variant="soft">{t('partlyFree')}</Badge>}
                      {locked && !partlyFree && <Badge variant="highlight-soft"><Lock />{t('previewOnly')}</Badge>}
                    </span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-subtle-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                </Link>
              </li>
            )
          })}
        </ol>
      )}

      <SourcesNote className="border-t border-border pt-6" />
    </div>
  )
}
