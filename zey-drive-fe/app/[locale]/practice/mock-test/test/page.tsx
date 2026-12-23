"use client"

import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, CircleDashed, Clock, Flag, LayoutGrid, ListChecks, Loader2, Send, X } from 'lucide-react'
import { Link, useRouter } from '@/i18n/routing'
import { useMockTestStore } from '@/lib/store/mock-test-store'
import { learnApi, apiErrorText, type LearnQuestion } from '@/lib/api/learn'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { ErrorState } from '@/components/common/state-views'
import { QuestionBody } from '@/components/learning/question-body'
import { ExamTimer } from '@/components/mock-test/exam-timer'
import { ImageLightbox } from '@/components/mock-test/image-lightbox'
import { QuestionNavigator, type NavigatorLabels } from '@/components/mock-test/question-navigator'
import { cn } from '@/lib/utils'

const START_PATH = '/practice/mock-test/start'

function secondsLeft(expiresAt: string | undefined): number {
  if (!expiresAt) return 0
  return Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000))
}

function MockTestRunner() {
  const t = useTranslations('mockTestTestPage')
  const tl = useTranslations('learn')
  const tc = useTranslations('common')
  const router = useRouter()
  const params = useSearchParams()
  const sessionId = Number(params.get('session'))

  const { session, answers, flags, index, begin, answer, toggleFlag, setIndex, finish } = useMockTestStore()
  const [loadError, setLoadError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [reviewing, setReviewing] = useState(false)
  const [navigatorOpen, setNavigatorOpen] = useState(false)
  const [timeUp, setTimeUp] = useState(false)
  const [remaining, setRemaining] = useState<number | null>(null)
  const [zoom, setZoom] = useState<string | null>(null)
  const submittedRef = useRef(false)

  const ready = session?.sessionId === sessionId && (session.questions?.length ?? 0) > 0

  // Load or resume the session from the server when this tab doesn't hold it.
  useEffect(() => {
    if (!sessionId) { router.replace(START_PATH); return }
    if (ready) return
    let active = true
    learnApi.mockSession(sessionId)
      .then((s) => {
        if (!active) return
        if (s.status !== 'in_progress' || !s.questions?.length) {
          router.replace(`/practice/mock-test/results?session=${sessionId}`)
          return
        }
        begin(s)
      })
      .catch((e) => { if (active) setLoadError(apiErrorText(e) ?? t('failedToLoadTest')) })
    return () => { active = false }
  }, [sessionId, ready, begin, router, t])

  const submit = useCallback(async () => {
    const current = useMockTestStore.getState()
    if (!current.session || submittedRef.current) return
    submittedRef.current = true
    setSubmitting(true)
    setSubmitError(null)
    try {
      const list = Object.entries(current.answers).map(([questionId, selectedOptionId]) => ({ questionId: Number(questionId), selectedOptionId }))
      const durationSec = Math.max(1, Math.round((Date.now() - new Date(current.session.startedAt).getTime()) / 1000))
      const result = await learnApi.mockSubmit(current.session.sessionId, list, durationSec)
      finish(result)
      router.replace(`/practice/mock-test/results?session=${result.sessionId}`)
    } catch (e) {
      submittedRef.current = false
      setSubmitting(false)
      setTimeUp(false)
      setSubmitError(apiErrorText(e) ?? t('failedToSubmitTest'))
    }
  }, [finish, router, t])

  // Countdown from the server's expiresAt; auto-submit once at zero. If that submit fails, the error
  // shows and the learner retries with the submit button (no retry every second).
  const expiresAt = ready ? session?.expiresAt : undefined
  const autoSubmittedRef = useRef(false)
  useEffect(() => {
    if (!expiresAt) return
    let id: ReturnType<typeof setInterval> | undefined
    const tick = () => {
      const left = secondsLeft(expiresAt)
      setRemaining(left)
      if (left <= 0) {
        if (id) clearInterval(id)
        if (!autoSubmittedRef.current && !submittedRef.current) {
          autoSubmittedRef.current = true
          setTimeUp(true)
          void submit()
        }
      }
    }
    tick()
    if (secondsLeft(expiresAt) > 0) id = setInterval(tick, 1000)
    return () => { if (id) clearInterval(id) }
  }, [expiresAt, submit])

  const questions: LearnQuestion[] = ready ? session!.questions! : []
  const total = questions.length
  const current = questions[Math.min(index, Math.max(0, total - 1))]

  // Keyboard: 1–5 answer, ← → move, F flags.
  useEffect(() => {
    if (!current || reviewing) return
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || submitting) return
      const n = Number(e.key)
      if (n >= 1 && n <= current.options.length) answer(current.id, current.options[n - 1].id)
      else if (e.key === 'ArrowRight' && index < total - 1) setIndex(index + 1)
      else if (e.key === 'ArrowLeft' && index > 0) setIndex(index - 1)
      else if (e.key.toLowerCase() === 'f') toggleFlag(current.id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [current, reviewing, submitting, answer, index, total, setIndex, toggleFlag])

  if (loadError) {
    return (
      <div className="mx-auto max-w-lg space-y-4 py-10 animate-fade-up">
        <ErrorState title={t('error')} description={loadError} />
        <Button variant="outline" asChild><Link href={START_PATH}><ArrowLeft /> {t('backToStart')}</Link></Button>
      </div>
    )
  }

  if (!ready || !current) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3" role="status">
        <Loader2 className="size-7 animate-spin text-primary" aria-hidden />
        <p className="text-sm font-medium text-muted-foreground">{t('loadingTest')}</p>
      </div>
    )
  }

  const answeredCount = questions.filter((q) => answers[q.id] !== undefined).length
  const flaggedCount = questions.filter((q) => flags[q.id]).length
  const unanswered = total - answeredCount
  const progress = total ? (answeredCount / total) * 100 : 0
  const isFlagged = !!flags[current.id]
  const selected = answers[current.id]

  const goTo = (i: number) => { setIndex(i); setNavigatorOpen(false); setReviewing(false) }

  const navigatorLabels: NavigatorLabels = {
    answered: t('answered'),
    notAnswered: t('notAnswered'),
    flagged: t('flagged'),
    current: t('current'),
    goTo: (number) => t('goToQuestion', { number }),
  }

  const renderNavigator = () => (
    <QuestionNavigator
      total={total}
      currentIndex={reviewing ? -1 : index}
      isAnswered={(i) => answers[questions[i].id] !== undefined}
      isFlagged={(i) => !!flags[questions[i].id]}
      onSelect={goTo}
      labels={navigatorLabels}
    />
  )

  const examBar = (
    <div className="sticky top-16 z-10 -mx-5 -mt-6 border-b border-border bg-background/90 px-5 py-3 backdrop-blur-md sm:-mx-6 sm:px-6 lg:-mx-8 lg:-mt-8 lg:px-8">
      <div className="flex items-center gap-2 sm:gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-muted-foreground">{t('mockTest')}</p>
          <p className="truncate text-base font-bold tabular-nums" aria-live="polite">
            {reviewing ? tl('reviewTitle') : t('questionCounter', { current: index + 1, total })}
          </p>
        </div>
        <ExamTimer seconds={remaining ?? secondsLeft(session?.expiresAt)} label={t('timeRemaining')} />
        <Button variant="outline" size="icon" className="lg:hidden" onClick={() => setNavigatorOpen(true)} aria-label={t('openNavigator')}>
          <LayoutGrid />
        </Button>
        {!reviewing && (
          <Button onClick={() => setReviewing(true)} disabled={submitting} className="max-sm:size-10 max-sm:px-0" aria-label={tl('reviewAndSubmit')}>
            <ListChecks />
            <span className="max-sm:sr-only">{tl('reviewAndSubmit')}</span>
          </Button>
        )}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <Progress value={progress} className="h-1.5 flex-1" />
        <span className="shrink-0 text-xs font-semibold tabular-nums text-muted-foreground">{t('answeredOf', { answered: answeredCount, total })}</span>
      </div>
    </div>
  )

  return (
    <>
      {examBar}

      {submitError && (
        <Alert variant="destructive" className="mt-4 animate-fade-in">
          <AlertTriangle />
          <div className="flex-1"><AlertTitle>{t('error')}</AlertTitle><AlertDescription>{submitError}</AlertDescription></div>
          <Button variant="ghost" size="icon-sm" onClick={() => setSubmitError(null)} aria-label={tc('close')}><X /></Button>
        </Alert>
      )}

      {reviewing ? (
        <section className="mx-auto mt-6 max-w-3xl space-y-5 animate-fade-in">
          <div className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
            <h1 className="text-xl font-bold">{tl('reviewTitle')}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{tl('reviewBody')}</p>
            <div className="mt-4 grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-primary-soft p-3 text-primary-soft-foreground"><p className="text-2xl font-bold tabular-nums">{answeredCount}</p><p className="text-xs font-semibold">{t('answered')}</p></div>
              <div className={cn('rounded-xl p-3', unanswered ? 'bg-destructive-soft text-destructive-soft-foreground' : 'bg-muted text-muted-foreground')}><p className="text-2xl font-bold tabular-nums">{unanswered}</p><p className="text-xs font-semibold">{t('notAnswered')}</p></div>
              <div className={cn('rounded-xl p-3', flaggedCount ? 'bg-highlight-soft text-highlight-soft-foreground' : 'bg-muted text-muted-foreground')}><p className="text-2xl font-bold tabular-nums">{flaggedCount}</p><p className="text-xs font-semibold">{t('flagged')}</p></div>
            </div>
          </div>

          <ol className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-card">
            {questions.map((q, i) => {
              const a = answers[q.id]
              const optIndex = a !== undefined ? q.options.findIndex((o) => o.id === a) : -1
              return (
                <li key={q.id}>
                  <button type="button" onClick={() => goTo(i)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <span className="w-8 shrink-0 text-sm font-bold tabular-nums text-muted-foreground">{i + 1}</span>
                    {a !== undefined ? <CheckCircle2 className="size-4 shrink-0 text-primary" /> : <CircleDashed className="size-4 shrink-0 text-destructive" />}
                    <span className="line-clamp-1 flex-1 text-sm">{q.text}</span>
                    {flags[q.id] && <Flag className="size-4 shrink-0 fill-current text-warning" />}
                    <span className="shrink-0 text-sm font-bold">{optIndex >= 0 ? ['ሀ', 'ለ', 'ሐ', 'መ', 'ሠ'][optIndex] : '—'}</span>
                  </button>
                </li>
              )
            })}
          </ol>

          {unanswered > 0 && (
            <Alert variant="warning"><AlertTriangle /><AlertDescription className="font-semibold">{t('questionsRemain', { count: unanswered })}</AlertDescription></Alert>
          )}

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
            <Button variant="outline" size="lg" onClick={() => setReviewing(false)} disabled={submitting}><ArrowLeft /> {t('continue')}</Button>
            <Button size="lg" onClick={() => void submit()} disabled={submitting}>
              {submitting ? <><Loader2 className="animate-spin" /> {t('submitting')}</> : <><Send /> {t('submitTest')}</>}
            </Button>
          </div>
        </section>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
          <div className="space-y-4">
            <article key={current.id} className="rounded-2xl border border-border bg-card p-5 shadow-card animate-fade-in sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <Badge variant="soft">{t('questionNumber', { number: index + 1 })}</Badge>
                <button
                  type="button"
                  onClick={() => toggleFlag(current.id)}
                  aria-pressed={isFlagged}
                  className={cn(
                    'inline-flex h-10 items-center gap-2 rounded-xl border px-3.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    isFlagged ? 'border-transparent bg-highlight-soft text-highlight-soft-foreground' : 'border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground',
                  )}
                >
                  <Flag className={cn('size-4', isFlagged && 'fill-current')} />
                  {isFlagged ? t('unflag') : t('flag')}
                </button>
              </div>
              <QuestionBody
                text={current.text}
                mediaUrl={current.mediaUrl}
                options={current.options}
                stateOf={(o) => (o.id === selected ? 'selected' : 'idle')}
                onSelect={(o) => answer(current.id, o.id)}
                disabled={submitting}
                onZoom={setZoom}
                zoomLabel={t('enlargeImage')}
              />
            </article>

            <div className="flex items-center justify-between gap-3">
              <Button variant="outline" size="lg" onClick={() => setIndex(index - 1)} disabled={index === 0}>
                <ArrowLeft /> {t('previous')}
              </Button>
              {index === total - 1 ? (
                <Button size="lg" onClick={() => setReviewing(true)} className="min-w-32"><ListChecks /> {tl('reviewAndSubmit')}</Button>
              ) : (
                <Button size="lg" onClick={() => setIndex(index + 1)} className="min-w-32">{t('next')} <ArrowRight /></Button>
              )}
            </div>
            <p className="hidden text-center text-xs text-subtle-foreground sm:block">{tl('mockKeyboardHint')}</p>
          </div>

          <aside className="hidden lg:sticky lg:top-44 lg:block">
            <div className="rounded-2xl border border-border bg-card p-5 shadow-card">
              <h2 className="font-bold">{t('navigator')}</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">{t('answeredOf', { answered: answeredCount, total })}</p>
              <div className="mt-4">{renderNavigator()}</div>
              <Button onClick={() => setReviewing(true)} disabled={submitting} className="mt-5 w-full"><ListChecks /> {tl('reviewAndSubmit')}</Button>
            </div>
          </aside>
        </div>
      )}

      <Sheet open={navigatorOpen} onOpenChange={setNavigatorOpen}>
        <SheetContent side="bottom" showCloseButton={false} className="gap-0">
          <SheetHeader className="pr-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <SheetTitle>{t('navigator')}</SheetTitle>
                <SheetDescription>{t('answeredOf', { answered: answeredCount, total })}</SheetDescription>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setNavigatorOpen(false)} aria-label={tc('close')}><X /></Button>
            </div>
          </SheetHeader>
          <div className="overflow-y-auto px-5">{renderNavigator()}</div>
          <SheetFooter>
            <Button size="lg" onClick={() => { setNavigatorOpen(false); setReviewing(true) }} disabled={submitting} className="w-full">
              <ListChecks /> {tl('reviewAndSubmit')}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <Dialog open={timeUp}>
        <DialogContent showCloseButton={false} className="max-w-sm text-center" onEscapeKeyDown={(e) => e.preventDefault()} onInteractOutside={(e) => e.preventDefault()}>
          <span className="mx-auto flex size-16 items-center justify-center rounded-2xl border border-tip-border bg-highlight-soft text-highlight-soft-foreground">
            <Clock className="size-8" />
          </span>
          <DialogHeader className="items-center pr-0 text-center">
            <DialogTitle>{t('timesUp')}</DialogTitle>
            <DialogDescription>{t('timesUpDesc')}</DialogDescription>
          </DialogHeader>
          <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground" role="status">
            <Loader2 className="size-4 animate-spin" aria-hidden /> {t('pleaseWait')}
          </p>
        </DialogContent>
      </Dialog>

      <ImageLightbox src={zoom} title={t('imagePreview')} closeLabel={tc('close')} onClose={() => setZoom(null)} />
    </>
  )
}

export default function MockTestPage() {
  return (
    <Suspense fallback={<div className="flex min-h-[60vh] items-center justify-center"><Loader2 className="size-7 animate-spin text-primary" /></div>}>
      <MockTestRunner />
    </Suspense>
  )
}
