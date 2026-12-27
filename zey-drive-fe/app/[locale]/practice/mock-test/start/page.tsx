"use client"

import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import {
  AlertTriangle, ArrowRight, CheckCircle2, ClipboardList, Clock, Crown, FileText, History, Loader2, PlayCircle, ShieldCheck, Target,
} from 'lucide-react'
import { Link, useRouter } from '@/i18n/routing'
import api from '@/lib/api/client'
import { useAuthStore } from '@/lib/store'
import { useMockTestStore } from '@/lib/store/mock-test-store'
import { learnApi, apiErrorText, type MockEligibility, type MockSummary } from '@/lib/api/learn'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { EmptyState } from '@/components/common/state-views'

interface ConfigFacts { totalQuestions: number; durationMinutes: number; passMark: number }

export default function MockTestStartPage() {
  const router = useRouter()
  const t = useTranslations('mockTestStartPage')
  const tm = useTranslations('mockTest')
  const tl = useTranslations('learn')
  const { user, isAuthenticated, selectedLicenceCategoryId } = useAuthStore()
  const begin = useMockTestStore((s) => s.begin)
  const runningSession = useMockTestStore((s) => s.session)

  const [eligibility, setEligibility] = useState<MockEligibility | null>(null)
  const [config, setConfig] = useState<ConfigFacts | null>(null)
  const [inProgress, setInProgress] = useState<MockSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const jurisdictionId = user?.activeJurisdictionId

  useEffect(() => {
    if (!isAuthenticated) { router.push('/login'); return }
    let active = true
    const configCall = jurisdictionId && selectedLicenceCategoryId
      ? api.get(`/api/v1/mock-test-config/jurisdiction/${jurisdictionId}/licence-category/${selectedLicenceCategoryId}`)
          .then((r) => (r.data?.data ?? r.data) as ConfigFacts)
          .catch(() => null)
      : Promise.resolve(null)
    Promise.all([
      learnApi.mockEligibility().catch(() => null),
      configCall,
      learnApi.mockHistory(0, 1, 'in_progress').catch(() => null),
    ]).then(([elig, cfg, running]) => {
      if (!active) return
      setEligibility(elig)
      setConfig(cfg)
      const open = running?.content?.[0]
      setInProgress(open && (!open.expiresAt || new Date(open.expiresAt).getTime() > Date.now()) ? open : null)
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [isAuthenticated, router, jurisdictionId, selectedLicenceCategoryId])

  const start = async () => {
    setStarting(true)
    setError(null)
    try {
      const session = await learnApi.mockStart(selectedLicenceCategoryId)
      begin(session)
      router.push(`/practice/mock-test/test?session=${session.sessionId}`)
    } catch (e) {
      // 403 FREE_USAGE_EXCEEDED is redirected to /pricing by the API client.
      setError(apiErrorText(e) ?? tl('startFailed'))
      setStarting(false)
    }
  }

  const resumeId = runningSession?.sessionId ?? inProgress?.sessionId

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl space-y-6" role="status" aria-label={t('loadingConfig')}>
        <Skeleton className="h-72 rounded-3xl" />
        <Skeleton className="h-20 rounded-2xl" />
        <Skeleton className="h-56 rounded-2xl" />
      </div>
    )
  }

  if (!selectedLicenceCategoryId) {
    return (
      <div className="mx-auto max-w-lg py-6">
        <EmptyState icon={ClipboardList} title={t('licenceCategoryRequired')} description={t('licenceCategoryRequiredDesc')} />
      </div>
    )
  }

  const isPremium = eligibility?.premium === true
  const canStart = eligibility ? eligibility.canStart : true
  const passPct = config && config.totalQuestions > 0 ? Math.round((config.passMark / config.totalQuestions) * 100) : null

  const facts = config ? [
    { icon: FileText, label: t('totalQuestions'), value: String(config.totalQuestions), hint: null },
    { icon: Clock, label: t('duration'), value: t('minutesValue', { count: config.durationMinutes }), hint: null },
    { icon: Target, label: t('passMark'), value: t('passMarkValue', { passMark: config.passMark, total: config.totalQuestions }), hint: passPct !== null ? t('passPercentageValue', { percent: passPct }) : null },
  ] : []

  const rules = [tm('timed'), tm('canChangeAnswers'), tm('canReviewFlagged'), tm('noExplanations'), tm('cannotPause')]
  const instructions = [
    tl('mockInstructionDraw'),
    ...(config ? [t('instruction2', { minutes: config.durationMinutes }), t('instruction3', { passMark: config.passMark, passPercentage: passPct ?? 0 })] : []),
    t('instruction4'),
    tl('mockInstructionReview'),
    t('instruction6'),
  ]

  return (
    <div className="mx-auto max-w-3xl space-y-6 max-lg:flex max-lg:flex-col max-lg:gap-5 max-lg:space-y-0">
      {resumeId && (
        <div className="flex flex-col gap-3 rounded-2xl border border-primary/30 bg-primary-soft p-4 text-primary-soft-foreground animate-fade-up sm:flex-row sm:items-center">
          <PlayCircle className="size-6 shrink-0 text-primary" />
          <div className="flex-1">
            <p className="font-bold">{tl('resumeTitle')}</p>
            <p className="text-sm opacity-90">{tl('resumeBody')}</p>
          </div>
          <Button asChild><Link href={`/practice/mock-test/test?session=${resumeId}`}>{tl('resume')} <ArrowRight /></Link></Button>
        </div>
      )}

      {error && (
        <Alert variant="destructive"><AlertTriangle /><div className="flex-1"><AlertTitle>{tl('startFailed')}</AlertTitle><AlertDescription>{error}</AlertDescription></div></Alert>
      )}

      {/* Phones and tablets: the app's green card with the three facts side by side. */}
      <section className="rounded-3xl bg-primary p-5 text-primary-foreground shadow-card animate-fade-up sm:p-6 lg:hidden">
        <div className="flex items-center gap-3">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary-foreground/15"><ClipboardList className="size-6" /></span>
          <div className="min-w-0">
            <h1 className="text-xl font-bold">{t('mockTest')}</h1>
            <p className="text-sm opacity-90">{t('subtitle')}</p>
          </div>
        </div>
        {facts.length > 0 && (
          <dl className="mt-5 grid grid-cols-3 gap-2">
            {facts.map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex min-w-0 flex-col rounded-2xl bg-primary-foreground/10 p-2.5 sm:p-3">
                <Icon className="size-[18px]" aria-hidden />
                <dd className="mt-1 text-lg font-bold tabular-nums max-[399px]:text-[15px] sm:text-2xl">{value}</dd>
                <dt className="text-xs opacity-90">{label}</dt>
              </div>
            ))}
          </dl>
        )}
      </section>

      <section className="rounded-3xl border border-border bg-card p-6 shadow-card animate-fade-up sm:p-8 max-lg:hidden">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2">
            <Badge variant="soft"><ShieldCheck /> {t('practiceExam')}</Badge>
            <h1 className="text-2xl font-bold sm:text-3xl">{t('mockTest')}</h1>
            <p className="max-w-md text-muted-foreground">{t('subtitle')}</p>
          </div>
          <span className="hidden size-14 shrink-0 items-center justify-center rounded-2xl bg-highlight-soft text-highlight-soft-foreground sm:flex">
            <ClipboardList className="size-7" />
          </span>
        </div>

        {facts.length > 0 && (
          <dl className="mt-6 grid gap-3 sm:grid-cols-3">
            {facts.map(({ icon: Icon, label, value, hint }) => (
              <div key={label} className="flex items-center gap-3 rounded-2xl bg-muted/60 p-4 sm:flex-col sm:items-start">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary"><Icon className="size-5" /></span>
                <div>
                  <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
                  <dd className="text-xl font-bold tabular-nums">
                    {value}
                    {hint && <span className="ml-1.5 text-sm font-semibold text-muted-foreground">{hint}</span>}
                  </dd>
                </div>
              </div>
            ))}
          </dl>
        )}

        <div className="mt-6">
          <h2 className="text-sm font-bold">{tm('rules')}</h2>
          <ul className="mt-2 flex flex-wrap gap-2">
            {rules.map((rule) => (
              <li key={rule}><Badge variant="outline" className="py-1 text-[13px] text-foreground">{rule}</Badge></li>
            ))}
          </ul>
        </div>
      </section>

      {isPremium ? (
        <div className="flex items-center gap-3 rounded-2xl border border-explanation-border bg-primary-soft p-4 text-primary-soft-foreground animate-fade-up delay-1">
          <Crown className="size-5 shrink-0" />
          <div>
            <p className="font-bold">{t('premiumTitle')}</p>
            <p className="text-sm opacity-90">{t('premiumBody')}</p>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4 rounded-2xl border border-tip-border bg-highlight-soft p-5 text-highlight-soft-foreground animate-fade-up delay-1 sm:flex-row sm:items-center">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-highlight text-highlight-foreground"><Crown className="size-5" /></span>
          <div className="flex-1">
            <p className="font-bold">{canStart ? tl('freeMocksLeft', { count: eligibility?.freeMockTestsRemaining ?? 1 }) : tl('freeMocksUsed')}</p>
            <p className="mt-0.5 text-sm opacity-90">{t('freeBody')}</p>
          </div>
          <Button variant="highlight" asChild>
            <Link href={canStart ? '/pricing' : '/pricing?reason=free_usage_exceeded'}>{t('upgrade')} <ArrowRight /></Link>
          </Button>
        </div>
      )}

      <section className="rounded-2xl border border-border bg-card p-5 shadow-card animate-fade-up delay-2 sm:p-6 max-lg:order-2">
        <h2 className="text-lg font-bold">{t('beforeYouBegin')}</h2>
        <ul className="mt-4 space-y-3">
          {instructions.map((item) => (
            <li key={item} className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
              <span className="text-[15px] leading-relaxed text-foreground">{item}</span>
            </li>
          ))}
        </ul>
        <ul className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4 lg:hidden" aria-label={tm('rules')}>
          {rules.map((rule) => (
            <li key={rule}><Badge variant="outline" className="whitespace-normal py-1 text-[13px] text-foreground">{rule}</Badge></li>
          ))}
        </ul>
      </section>

      <div className="flex flex-col gap-3 animate-fade-up delay-3 sm:flex-row max-lg:order-1">
        {canStart ? (
          <Button size="xl" onClick={() => void start()} disabled={starting} className="w-full sm:flex-1">
            {starting ? <Loader2 className="animate-spin" /> : null}
            {resumeId ? tl('startNew') : t('startMockTest')} {!starting && <ArrowRight />}
          </Button>
        ) : (
          <Button size="xl" variant="highlight" asChild className="w-full sm:flex-1">
            <Link href="/pricing?reason=free_usage_exceeded"><Crown /> {t('upgrade')}</Link>
          </Button>
        )}
        <Button size="xl" variant="outline" asChild className="w-full sm:w-auto">
          <Link href="/practice/mock-test/history"><History /> {t('viewTestHistory')}</Link>
        </Button>
      </div>
    </div>
  )
}
