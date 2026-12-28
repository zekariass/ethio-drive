"use client"

import { Suspense, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { ArrowLeft, CheckCircle2, Clock, History, Home, Loader2, RotateCcw, Target, XCircle } from 'lucide-react'
import { Link } from '@/i18n/routing'
import { useAuthStore } from '@/lib/store'
import { useMockTestStore } from '@/lib/store/mock-test-store'
import { learnApi, apiErrorText, flattenTopics, type LearnOption, type MockResult, type MockResultItem, type Topic } from '@/lib/api/learn'
import type { AnswerState } from '@/components/learning/answer-option'
import { QuestionBody } from '@/components/learning/question-body'
import { ExplanationCard } from '@/components/learning/explanation-card'
import { ImageLightbox } from '@/components/mock-test/image-lightbox'
import { ReportQuestionButton } from '@/components/report/report-question-button'
import { formatDuration } from '@/components/mock-test/utils'
import { ProgressRing } from '@/components/common/progress-ring'
import { ErrorState } from '@/components/common/state-views'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

function tone(pct: number) {
  if (pct >= 80) return 'bg-success'
  if (pct >= 60) return 'bg-highlight'
  return 'bg-destructive'
}

function reviewState(option: LearnOption, item: MockResultItem): AnswerState {
  const correctId = item.correctOptionId ?? item.options.find((o) => o.isCorrect)?.id
  if (option.id === correctId) return option.id === item.selectedOptionId ? 'correct' : 'missed'
  if (option.id === item.selectedOptionId) return 'incorrect'
  return 'dimmed'
}

function MockTestResultsContent() {
  const t = useTranslations('mockTestResultsPage')
  const tl = useTranslations('learn')
  const tt = useTranslations('mockTestTestPage')
  const tc = useTranslations('common')
  const params = useSearchParams()
  const sessionId = Number(params.get('session') ?? params.get('testId'))
  const { selectedLicenceCategoryId } = useAuthStore()
  const lastResult = useMockTestStore((s) => s.lastResult)

  const [fetched, setFetched] = useState<MockResult | null>(null)
  const [topics, setTopics] = useState<Topic[]>([])
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<'all' | 'incorrect'>('all')
  const [zoom, setZoom] = useState<string | null>(null)

  const handed = lastResult?.sessionId === sessionId && lastResult.items ? lastResult : null
  const result = handed ?? fetched

  useEffect(() => {
    if (!sessionId) return
    let active = true
    if (!handed) {
      learnApi.mockResults(sessionId)
        .then((r) => { if (active) setFetched(r) })
        .catch((e) => { if (active) setError(apiErrorText(e) ?? t('failedToLoadResults')) })
    }
    learnApi.topics(selectedLicenceCategoryId).then((tree) => { if (active) setTopics(tree) }).catch(() => undefined)
    return () => { active = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, selectedLicenceCategoryId])

  // Topic breakdown by level-1 topic (a child topic counts towards its parent).
  const breakdown = useMemo(() => {
    if (!result?.items) return []
    const flat = flattenTopics(topics)
    const byId = new Map(flat.map((x) => [x.id, x]))
    const level1 = (id?: number) => {
      const topic = id ? byId.get(id) : undefined
      return topic?.parentId ? byId.get(topic.parentId) ?? topic : topic
    }
    const groups = new Map<string, { key: string; name: string; sort: number; correct: number; total: number }>()
    for (const item of result.items) {
      const top = level1(item.topicId)
      const key = top ? String(top.id) : 'other'
      const g = groups.get(key) ?? { key, name: top?.name ?? tl('otherTopic'), sort: top?.sort ?? 9999, correct: 0, total: 0 }
      g.total++
      if (item.isCorrect) g.correct++
      groups.set(key, g)
    }
    return [...groups.values()].sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name))
  }, [result, topics, tl])

  if (!sessionId || error) {
    return (
      <div className="mx-auto max-w-lg space-y-4 py-10 animate-fade-up">
        <ErrorState title={t('noResultsFound')} description={error ?? undefined} />
        <Button variant="outline" asChild><Link href="/practice/mock-test/history"><ArrowLeft /> {t('backToHistory')}</Link></Button>
      </div>
    )
  }

  if (!result) {
    return (
      <div className="mx-auto max-w-3xl space-y-6" role="status" aria-label={t('loadingResults')}>
        <Skeleton className="h-52 rounded-3xl" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}</div>
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    )
  }

  const total = result.totalQuestions
  const items = result.items ?? []
  const accuracy = total > 0 ? (result.score / total) * 100 : 0
  const incorrect = items.filter((i) => !i.isCorrect)
  const shown = filter === 'all' ? items : incorrect
  const passed = result.passed

  const stats = [
    { icon: CheckCircle2, label: t('correct'), value: String(result.score), tone: 'bg-success-soft text-success' },
    { icon: XCircle, label: t('incorrect'), value: String(total - result.score), tone: 'bg-destructive-soft text-destructive' },
    { icon: Clock, label: t('timeTaken'), value: formatDuration(result.durationSec ?? 0), tone: 'bg-primary-soft text-primary' },
    { icon: Target, label: t('passMark'), value: `${result.passMark}/${total}`, tone: 'bg-highlight-soft text-warning' },
  ]

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Button variant="ghost" size="sm" asChild className="-ml-2">
        <Link href="/practice/mock-test/history"><ArrowLeft /> {t('backToHistory')}</Link>
      </Button>

      <section
        className={cn(
          'flex flex-col items-center gap-6 rounded-3xl border p-6 text-center animate-fade-up sm:flex-row sm:p-8 sm:text-left',
          passed ? 'border-success/30 bg-success-soft text-success-soft-foreground' : 'border-destructive/30 bg-destructive-soft text-destructive-soft-foreground',
        )}
      >
        <ProgressRing value={accuracy} size={132} stroke={11} tone={passed ? 'text-success' : 'text-destructive'}>
          <span className="flex flex-col items-center">
            <span className="text-3xl font-bold text-foreground tabular-nums">{result.score}/{total}</span>
            <span className="text-xs font-semibold text-muted-foreground">{t('score')}</span>
          </span>
        </ProgressRing>
        <div className="space-y-2">
          <Badge variant={passed ? 'success' : 'destructive'} className="bg-card">
            {passed ? <CheckCircle2 /> : <XCircle />}
            {passed ? t('passedBadge') : t('failedBadge')}
          </Badge>
          <h1 className="text-2xl font-bold sm:text-3xl">{passed ? t('youPassed') : t('notPassed')}</h1>
          <p className="font-semibold">{t('scoreSummary', { correct: result.score, total })}</p>
          <p className="text-sm opacity-90">{tl('passMarkNeeded', { passMark: result.passMark, total })} {passed ? t('passedBody') : t('failedBody')}</p>
        </div>
      </section>

      <dl className="grid grid-cols-2 gap-3 animate-fade-up delay-1 sm:grid-cols-4">
        {stats.map(({ icon: Icon, label, value, tone: cls }) => (
          <div key={label} className="rounded-2xl border border-border bg-card p-4 shadow-card">
            <span className={cn('flex size-9 items-center justify-center rounded-xl', cls)}><Icon className="size-5" /></span>
            <dt className="mt-3 text-xs font-semibold text-muted-foreground">{label}</dt>
            <dd className="text-xl font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      {breakdown.length > 0 && (
        <section className="rounded-2xl border border-border bg-card p-5 shadow-card animate-fade-up delay-2 sm:p-6">
          <h2 className="text-lg font-bold">{tl('byTopic')}</h2>
          <p className="text-sm text-muted-foreground">{t('categoriesCount', { count: breakdown.length })}</p>
          <ul className="mt-4 space-y-4">
            {breakdown.map((g) => {
              const pct = g.total ? (g.correct / g.total) * 100 : 0
              return (
                <li key={g.key}>
                  <div className="mb-1.5 flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold">{g.name}</span>
                    <span className="shrink-0 text-xs font-semibold tabular-nums text-muted-foreground">{g.correct}/{g.total} · {Math.round(pct)}%</span>
                  </div>
                  <Progress value={pct} className="h-2" indicatorClassName={tone(pct)} aria-label={`${g.name} ${Math.round(pct)}%`} />
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <section className="space-y-4 animate-fade-up delay-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">{t('questionReview')}</h2>
          <div className="inline-flex rounded-xl bg-muted p-1" role="radiogroup" aria-label={t('questionReview')}>
            {(['all', 'incorrect'] as const).map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={filter === value}
                onClick={() => setFilter(value)}
                className={cn(
                  'h-9 rounded-lg px-3.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  filter === value ? 'bg-card text-foreground shadow-card' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {value === 'all' ? `${t('showAll')} (${items.length})` : `${t('incorrectOnly')} (${incorrect.length})`}
              </button>
            ))}
          </div>
        </div>

        {shown.length === 0 ? (
          <div className="flex flex-col items-center rounded-2xl border border-dashed border-border px-6 py-10 text-center">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-success-soft text-success"><CheckCircle2 className="size-6" /></span>
            <p className="mt-3 font-bold">{t('allCorrect')}</p>
          </div>
        ) : (
          <div className="space-y-4">
            {shown.map((item) => (
              <div key={item.questionId} className="space-y-3">
                <article className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-muted-foreground">{t('questionOf', { current: item.order, total })}</span>
                    {item.isCorrect ? (
                      <Badge variant="success"><CheckCircle2 /> {t('correct')}</Badge>
                    ) : (
                      <Badge variant="destructive"><XCircle /> {item.selectedOptionId ? t('incorrect') : t('notAnswered')}</Badge>
                    )}
                  </div>
                  <QuestionBody
                    text={item.text}
                    mediaUrl={item.mediaUrl}
                    options={item.options}
                    stateOf={(o) => reviewState(o, item)}
                    disabled
                    onZoom={setZoom}
                    zoomLabel={tt('enlargeImage')}
                    headingLevel="h3"
                  />
                  <div className="mt-3 flex justify-end border-t border-border pt-2">
                    <ReportQuestionButton questionId={item.questionId} />
                  </div>
                </article>
                {(item.explanation || (item.sections?.length ?? 0) > 0) && (
                  <ExplanationCard explanation={item.explanation} sections={item.sections} />
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button size="lg" asChild className="sm:flex-1"><Link href="/practice/mock-test/start"><RotateCcw /> {t('takeAnotherTest')}</Link></Button>
        <Button size="lg" variant="outline" asChild><Link href="/practice/mock-test/history"><History /> {t('viewHistory')}</Link></Button>
        <Button size="lg" variant="ghost" asChild><Link href="/practice"><Home /> {t('backToDashboard')}</Link></Button>
      </div>

      <ImageLightbox src={zoom} title={tt('imagePreview')} closeLabel={tc('close')} onClose={() => setZoom(null)} />
    </div>
  )
}

export default function MockTestResultsPage() {
  return (
    <Suspense fallback={<div className="flex min-h-[60vh] items-center justify-center"><Loader2 className="size-7 animate-spin text-primary" /></div>}>
      <MockTestResultsContent />
    </Suspense>
  )
}
