"use client"

import { useEffect, useState } from 'react'
import { useFormatter, useTranslations } from 'next-intl'
import { ArrowLeft, ArrowRight, CalendarDays, CheckCircle2, ChevronRight, Clock, History, Plus, XCircle } from 'lucide-react'
import { Link } from '@/i18n/routing'
import { learnApi, type MockSummary } from '@/lib/api/learn'
import { useLicenceCategories } from '@/lib/hooks/use-licence-categories'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/common/state-views'
import { ProgressRing } from '@/components/common/progress-ring'
import { formatDuration } from '@/components/mock-test/utils'

function durationSeconds(test: MockSummary): number | null {
  if (typeof test.durationSec === 'number') return test.durationSec
  if (!test.startedAt || !test.completedAt) return null
  const seconds = Math.floor((new Date(test.completedAt).getTime() - new Date(test.startedAt).getTime()) / 1000)
  return Number.isFinite(seconds) && seconds >= 0 ? seconds : null
}

export default function MockTestHistoryPage() {
  const t = useTranslations('mockTestHistoryPage')
  const format = useFormatter()
  const { categories } = useLicenceCategories()
  const [tests, setTests] = useState<MockSummary[]>([])
  const [page, setPage] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [loadedPage, setLoadedPage] = useState<number | null>(null)
  const isLoading = loadedPage !== page

  useEffect(() => {
    let cancelled = false
    learnApi
      .mockHistory(page, 10, 'completed')
      .then((data) => {
        if (cancelled) return
        setTests(data?.content ?? [])
        setTotalPages(data?.page?.totalPages ?? 0)
      })
      .catch(() => {
        if (cancelled) return
        setTests([])
        setTotalPages(0)
      })
      .finally(() => {
        if (!cancelled) setLoadedPage(page)
      })
    return () => { cancelled = true }
  }, [page])

  const renderTest = (test: MockSummary, index: number) => {
    const total = test.totalQuestions ?? 0
    const score = test.score ?? 0
    const pct = total > 0 ? (score / total) * 100 : 0
    const seconds = durationSeconds(test)
    const finished = test.completedAt ? new Date(test.completedAt) : null
    const licence = categories.find((c) => c.id === test.licenceCategoryId)

    return (
      <li key={test.sessionId} className={`animate-fade-up delay-${Math.min(index + 1, 5)}`}>
        <Link
          href={`/practice/mock-test/results?session=${test.sessionId}`}
          className="group flex items-center gap-4 rounded-2xl border border-border bg-card p-4 shadow-card transition-[box-shadow,border-color] hover:border-primary/30 hover:shadow-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-5"
          aria-label={`${t('details')}: ${test.passed ? t('passed') : t('failed')}, ${t('score')} ${score}/${total}`}
        >
          <ProgressRing value={pct} size={60} stroke={6} tone={test.passed ? 'text-success' : 'text-destructive'} />

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={test.passed ? 'success' : 'destructive'}>
                {test.passed ? <CheckCircle2 /> : <XCircle />}
                {test.passed ? t('passed') : t('failed')}
              </Badge>
              {licence && (
                <span className="truncate text-xs font-semibold text-muted-foreground">
                  {licence.name}
                </span>
              )}
            </div>
            <p className="text-base font-bold tabular-nums">
              {t('score')}: {score}/{total}
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              {finished && (
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="size-3.5" aria-hidden />
                  {format.dateTime(finished, { year: 'numeric', month: 'short', day: 'numeric' })}
                  {' · '}
                  {format.dateTime(finished, { hour: '2-digit', minute: '2-digit' })}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Clock className="size-3.5" aria-hidden />
                {t('time')}: {seconds != null ? formatDuration(seconds) : '—'}
              </span>
            </div>
          </div>

          <ChevronRight className="size-5 shrink-0 text-subtle-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden />
        </Link>
      </li>
    )
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="flex flex-col gap-4 animate-fade-up sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">{t('title')}</h1>
          <p className="mt-1 text-muted-foreground">{t('subtitle')}</p>
        </div>
        <Button asChild className="shrink-0">
          <Link href="/practice/mock-test/start"><Plus /> {t('newTest')}</Link>
        </Button>
      </header>

      {isLoading ? (
        <ul className="space-y-3" role="status" aria-label={t('loading')}>
          {[0, 1, 2, 3].map((i) => (
            <li key={i} className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
              <Skeleton className="size-[60px] shrink-0 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-5 w-24 rounded-full" />
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-4 w-48" />
              </div>
            </li>
          ))}
        </ul>
      ) : tests.length === 0 ? (
        <EmptyState
          icon={History}
          title={t('noHistoryYet')}
          description={t('noHistoryBody')}
          action={
            <Button asChild>
              <Link href="/practice/mock-test/start"><Plus /> {t('takeFirstTest')}</Link>
            </Button>
          }
        />
      ) : (
        <ul className="space-y-3">{tests.map(renderTest)}</ul>
      )}

      {totalPages > 1 && (
        <nav className="flex items-center justify-between gap-3 pt-2" aria-label={t('pagination')}>
          <Button variant="outline" onClick={() => setPage(page - 1)} disabled={page === 0 || isLoading}>
            <ArrowLeft /> {t('prev')}
          </Button>
          <span className="text-sm font-semibold tabular-nums text-muted-foreground">
            {t('pageOf', { page: page + 1, total: totalPages })}
          </span>
          <Button variant="outline" onClick={() => setPage(page + 1)} disabled={page >= totalPages - 1 || isLoading}>
            {t('next')} <ArrowRight />
          </Button>
        </nav>
      )}
    </div>
  )
}
