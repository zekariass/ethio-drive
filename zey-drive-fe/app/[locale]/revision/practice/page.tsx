"use client"

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, Flag, Loader2, RotateCcw, Trophy, XCircle } from 'lucide-react'
import { Link, useRouter } from '@/i18n/routing'
import { useAuthStore } from '@/lib/store/auth-store'
import { learnApi, apiErrorText, flattenTopics, type AnswerResult, type LearnOption, type LearnQuestion } from '@/lib/api/learn'
import type { AnswerState } from '@/components/learning/answer-option'
import { QuestionBody } from '@/components/learning/question-body'
import { ExplanationCard } from '@/components/learning/explanation-card'
import { ImageLightbox } from '@/components/mock-test/image-lightbox'
import { ReportQuestionButton } from '@/components/report/report-question-button'
import { ProgressRing } from '@/components/common/progress-ring'
import { EmptyState, ErrorState } from '@/components/common/state-views'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { cn } from '@/lib/utils'

interface Answered { selectedOptionId: number; result: AnswerResult }

function optionState(option: LearnOption, answered: Answered | undefined, pending: number | null): AnswerState {
  if (!answered) return pending === option.id ? 'selected' : 'idle'
  const { selectedOptionId, result } = answered
  if (option.id === result.correctOptionId) return option.id === selectedOptionId ? 'correct' : 'missed'
  if (option.id === selectedOptionId) return 'incorrect'
  return 'dimmed'
}

function PracticeRunner() {
  const t = useTranslations('learn')
  const tc = useTranslations('common')
  const router = useRouter()
  const params = useSearchParams()
  const topicId = Number(params.get('topicId'))
  const { isAuthenticated, selectedLicenceCategoryId } = useAuthStore()

  const [questions, setQuestions] = useState<LearnQuestion[] | null>(null)
  const [topicName, setTopicName] = useState<string>('')
  const [error, setError] = useState<string | null>(null)
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<number, Answered>>({})
  const [pending, setPending] = useState<number | null>(null)
  const [answerError, setAnswerError] = useState<string | null>(null)
  const [flags, setFlags] = useState<Set<number>>(new Set())
  const [finished, setFinished] = useState(false)
  const [reviewMistakes, setReviewMistakes] = useState(false)
  const [zoom, setZoom] = useState<string | null>(null)
  const shownAt = useRef<number>(0)

  const load = useCallback(() => {
    if (!topicId) return
    Promise.all([
      learnApi.topicQuestions(topicId, selectedLicenceCategoryId, true),
      learnApi.topics(selectedLicenceCategoryId).catch(() => []),
      learnApi.flags(0, 500).catch(() => null),
    ])
      .then(([tq, tree, flagPage]) => {
        setError(null)
        setAnswers({})
        setIndex(0)
        setFinished(false)
        setReviewMistakes(false)
        setQuestions(tq.questions)
        setTopicName(flattenTopics(tree).find((x) => x.id === topicId)?.name ?? '')
        setFlags(new Set((flagPage?.content ?? []).map((f) => f.questionId)))
      })
      .catch((e) => setError(apiErrorText(e) ?? ''))
  }, [topicId, selectedLicenceCategoryId])

  useEffect(() => {
    if (!isAuthenticated) { router.push('/login'); return }
    load()
  }, [isAuthenticated, router, load])

  const list = useMemo(() => {
    if (!questions) return []
    if (!reviewMistakes) return questions
    return questions.filter((q) => answers[q.id] && !answers[q.id].result.isCorrect)
  }, [questions, reviewMistakes, answers])

  const question = list[index] ?? null
  const answered = question ? answers[question.id] : undefined

  useEffect(() => { shownAt.current = Date.now() }, [question?.id])

  const choose = useCallback(async (option: LearnOption) => {
    if (!question || answered || pending !== null) return
    setPending(option.id)
    setAnswerError(null)
    try {
      const result = await learnApi.answer(question.id, option.id, Date.now() - shownAt.current)
      setAnswers((a) => ({ ...a, [question.id]: { selectedOptionId: option.id, result } }))
    } catch (e) {
      setAnswerError(apiErrorText(e) ?? tc('somethingWrong'))
    } finally {
      setPending(null)
    }
  }, [question, answered, pending, tc])

  const next = useCallback(() => {
    if (index < list.length - 1) setIndex(index + 1)
    else setFinished(true)
  }, [index, list.length])

  const toggleFlag = async () => {
    if (!question) return
    const flagged = flags.has(question.id)
    const nextSet = new Set(flags)
    if (flagged) nextSet.delete(question.id); else nextSet.add(question.id)
    setFlags(nextSet)
    try {
      if (flagged) await learnApi.unflag(question.id); else await learnApi.flag(question.id)
    } catch {
      setFlags(flags)
    }
  }

  // Keyboard: 1–5 picks an option, Enter / → goes on, ← goes back.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!question || finished || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if ((e.target as HTMLElement | null)?.closest?.('[role="dialog"], [role="listbox"]')) return // the report form
      const n = Number(e.key)
      if (n >= 1 && n <= question.options.length && !answered) { void choose(question.options[n - 1]); return }
      if ((e.key === 'Enter' || e.key === 'ArrowRight') && answered) { e.preventDefault(); next() }
      if (e.key === 'ArrowLeft' && index > 0) setIndex(index - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [question, answered, finished, choose, next, index])

  if (!isAuthenticated) return null

  if (!topicId) {
    return <div className="mx-auto max-w-2xl"><EmptyState icon={BookOpen} title={t('noTopicChosen')} action={<Button asChild><Link href="/practice/revision">{t('backToTopics')}</Link></Button>} /></div>
  }
  if (error !== null) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <ErrorState title={tc('somethingWrong')} description={error || undefined} onRetry={() => { setError(null); setQuestions(null); load() }} retryLabel={tc('retry')} />
        <Button variant="outline" asChild><Link href="/practice/revision"><ArrowLeft />{t('backToTopics')}</Link></Button>
      </div>
    )
  }
  if (!questions) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3" role="status">
        <Loader2 className="size-7 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">{t('loadingQuestions')}</p>
      </div>
    )
  }
  if (questions.length === 0) {
    return <div className="mx-auto max-w-2xl"><EmptyState icon={BookOpen} title={t('noQuestionsTitle')} description={t('noQuestionsBody')} action={<Button asChild variant="outline"><Link href="/practice/revision">{t('backToTopics')}</Link></Button>} /></div>
  }

  const answeredList = Object.values(answers)
  const correctCount = answeredList.filter((a) => a.result.isCorrect).length
  const mistakes = answeredList.length - correctCount

  if (finished) {
    const pct = answeredList.length ? Math.round((correctCount / answeredList.length) * 100) : 0
    return (
      <div className="mx-auto max-w-xl space-y-5 py-4 animate-fade-up">
        <div className="rounded-3xl border border-border bg-card p-6 text-center shadow-card">
          <div className="flex justify-center"><ProgressRing value={pct} size={96} /></div>
          <h1 className="mt-4 flex items-center justify-center gap-2 text-2xl font-bold"><Trophy className="size-6 text-highlight" />{t('sessionDone')}</h1>
          <p className="mt-1 text-muted-foreground">{t('sessionScore', { correct: correctCount, total: answeredList.length })}</p>
          {topicName && <p className="mt-1 text-sm text-subtle-foreground">{topicName}</p>}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          {mistakes > 0 && (
            <Button variant="outline" onClick={() => { setReviewMistakes(true); setIndex(0); setFinished(false) }}>
              <XCircle />{t('reviewMistakes', { count: mistakes })}
            </Button>
          )}
          <Button variant="outline" onClick={load}><RotateCcw />{t('practiseAgain')}</Button>
          <Button asChild><Link href="/practice/revision">{t('backToTopics')}</Link></Button>
        </div>
      </div>
    )
  }

  if (!question) return null
  const isFlagged = flags.has(question.id)

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header className="space-y-3 animate-fade-up">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <Link href="/practice/revision" className="inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-foreground">
              <ArrowLeft className="size-4" />{topicName || t('topicsTitle')}
            </Link>
            <p className="text-lg font-bold tabular-nums">
              {reviewMistakes ? t('reviewingMistakes') + ' · ' : ''}{t('questionOf', { current: index + 1, total: list.length })}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3 text-sm font-semibold tabular-nums">
            <span className="flex items-center gap-1 text-success"><CheckCircle2 className="size-4" />{correctCount}</span>
            <span className="flex items-center gap-1 text-destructive"><XCircle className="size-4" />{mistakes}</span>
          </div>
        </div>
        <Progress value={((index + (answered ? 1 : 0)) / list.length) * 100} />
      </header>

      <article className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
        <QuestionBody
          key={question.id}
          text={question.text}
          mediaUrl={question.mediaUrl}
          options={question.options}
          stateOf={(o) => optionState(o, answered, pending)}
          onSelect={(o) => void choose(o)}
          disabled={!!answered || pending !== null}
          onZoom={setZoom}
          zoomLabel={t('enlargeImage')}
        />
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-border pt-4">
          <button
            type="button"
            onClick={() => void toggleFlag()}
            aria-pressed={isFlagged}
            className={cn(
              'inline-flex h-10 items-center gap-2 rounded-xl border px-3.5 text-sm font-semibold transition-colors',
              isFlagged ? 'border-transparent bg-highlight-soft text-highlight-soft-foreground' : 'border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground',
            )}
          >
            <Flag className={cn('size-4', isFlagged && 'fill-current')} />
            {isFlagged ? t('unflag') : t('flag')}
          </button>
          <ReportQuestionButton key={question.id} questionId={question.id} />
          {answered && (
            <span className={cn('ml-auto inline-flex items-center gap-1.5 text-sm font-bold', answered.result.isCorrect ? 'text-success' : 'text-destructive')}>
              {answered.result.isCorrect ? <CheckCircle2 className="size-4" /> : <XCircle className="size-4" />}
              {answered.result.isCorrect ? t('correct') : t('incorrect')}
            </span>
          )}
          {!answered && <span className="ml-auto text-xs text-subtle-foreground">{t('keyboardHint')}</span>}
        </div>
      </article>

      {answerError && <ErrorState title={answerError} />}

      {answered && <ExplanationCard explanation={answered.result.explanation} sections={answered.result.sections} />}

      <div className="flex items-center justify-between gap-3">
        <Button variant="outline" size="lg" onClick={() => setIndex(index - 1)} disabled={index === 0}>
          <ArrowLeft />{tc('previous')}
        </Button>
        <Button size="lg" onClick={next} disabled={!answered} className="min-w-32">
          {index < list.length - 1 ? tc('next') : tc('finish')}<ArrowRight />
        </Button>
      </div>

      <ImageLightbox src={zoom} title={t('enlargeImage')} closeLabel={tc('close')} onClose={() => setZoom(null)} />
    </div>
  )
}

export default function RevisionPracticePage() {
  return (
    <Suspense fallback={<div className="flex min-h-[50vh] items-center justify-center"><Loader2 className="size-6 animate-spin text-primary" /></div>}>
      <PracticeRunner />
    </Suspense>
  )
}
