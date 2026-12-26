"use client"

import { Suspense, useEffect, useState, useSyncExternalStore } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import { CheckCircle2, Clock, ExternalLink, Loader2, ShieldAlert, Smartphone, XCircle } from 'lucide-react'
import { Link } from '@/i18n/routing'
import { useAuthStore } from '@/lib/store'
import { fetchPaymentStatus } from '@/lib/api/billing'
import { formatBirr } from '@/lib/billing/money'
import type { PaymentStatusResult } from '@/lib/billing/types'
import { LAST_PAYMENT_KEY } from '@/components/billing/checkout-dialog'
import { LAST_MANUAL_SUBMIT_KEY, type ManualSubmission } from '@/components/billing/manual-transfer'
import { AskReview } from '@/components/billing/ask-review'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { cn } from '@/lib/utils'

const POLL_INTERVAL_MS = 3000
const POLL_MAX_MS = 3 * 60 * 1000
const DEEP_LINK = (ref: string) => `zeydrive://payment/return?ref=${encodeURIComponent(ref)}`

type ViewState = 'pending' | 'succeeded' | 'failed' | 'review' | 'timeout' | 'signedOut' | 'missing'

function isMobileBrowser() {
  return typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
}

type PollPhase = 'pending' | 'succeeded' | 'failed' | 'review' | 'timeout'

interface InitialState {
  reference: string | null
  startedHere: boolean
  isMobile: boolean
  /** The receipt this tab just sent for this payment (pay by transfer), if any. */
  submission: ManualSubmission | null
}

function readSubmission(reference: string | null): ManualSubmission | null {
  if (!reference) return null
  try {
    const saved = JSON.parse(sessionStorage.getItem(LAST_MANUAL_SUBMIT_KEY) ?? 'null') as ManualSubmission | null
    return saved?.ref === reference ? saved : null
  } catch { return null }
}

/** dd/MM/yyyy HH:mm, as on Ethiopian receipts. */
function formatWhen(iso: string) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  const two = (n: number) => String(n).padStart(2, '0')
  return `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()} ${two(d.getHours())}:${two(d.getMinutes())}`
}

function readInitialState(searchParams: URLSearchParams): InitialState {
  if (typeof window === 'undefined') return { reference: null, startedHere: false, isMobile: false, submission: null }
  const stored = sessionStorage.getItem(LAST_PAYMENT_KEY)
  // ArifPay may append ?nonce= instead of our ?ref=; fall back to the payment this browser started.
  const reference = searchParams.get('ref') || searchParams.get('reference') || searchParams.get('nonce') || stored
  return { reference, startedHere: !!reference && reference === stored, isMobile: isMobileBrowser(), submission: readSubmission(reference) }
}

function PaymentReturnBody() {
  const t = useTranslations('paymentReturn')
  const locale = useLocale()
  const searchParams = useSearchParams()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const refreshUser = useAuthStore((s) => s.refreshUser)
  const isTelebirr = searchParams.get('method') === 'telebirr'

  const [{ reference, startedHere, isMobile, submission }] = useState(() => readInitialState(new URLSearchParams(searchParams.toString())))
  const [phase, setPhase] = useState<PollPhase>('pending')
  const [payment, setPayment] = useState<PaymentStatusResult | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [runId, setRunId] = useState(0)

  const view: ViewState = !reference ? 'missing' : !isAuthenticated ? 'signedOut' : phase

  // Payments started in the mobile app come back here: hand them to the app.
  useEffect(() => {
    if (!reference || startedHere || !isMobile) return
    const id = setTimeout(() => { window.location.href = DEEP_LINK(reference) }, 300)
    return () => clearTimeout(id)
  }, [reference, startedHere, isMobile])

  // Poll every 3 s for up to 3 minutes. runId restarts the loop ("check again").
  useEffect(() => {
    if (!reference || !isAuthenticated) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const startedAt = Date.now()

    const tick = async () => {
      try {
        const result = await fetchPaymentStatus(reference)
        if (cancelled) return
        setPayment(result)
        if (result.phase === 'succeeded') {
          setPhase('succeeded')
          sessionStorage.removeItem(LAST_PAYMENT_KEY)
          sessionStorage.removeItem(LAST_MANUAL_SUBMIT_KEY)
          // Web has no offline lease; refreshing /users/me picks up the new entitlement.
          refreshUser().catch((e) => console.error('Failed to refresh user after payment', e))
          return
        }
        if (result.phase === 'failed') { setPhase('failed'); return }
        if (result.phase === 'review') { setPhase('review'); return }
      } catch (error) {
        // Network blips are expected on mobile data; keep polling until the deadline.
        console.error('Payment status check failed', error)
      }
      if (cancelled) return
      const spent = Date.now() - startedAt
      setElapsed(spent)
      if (spent >= POLL_MAX_MS) { setPhase('timeout'); return }
      timer = setTimeout(tick, POLL_INTERVAL_MS)
    }

    void tick()
    return () => { cancelled = true; if (timer) clearTimeout(timer) }
  }, [reference, isAuthenticated, refreshUser, runId])

  const checkAgain = () => {
    setPhase('pending')
    setElapsed(0)
    setRunId((n) => n + 1)
  }

  const icon = {
    pending: <Loader2 className="size-9 animate-spin text-primary" />,
    succeeded: <CheckCircle2 className="size-10 text-success" />,
    failed: <XCircle className="size-10 text-destructive" />,
    review: <ShieldAlert className="size-10 text-highlight" />,
    timeout: <Clock className="size-10 text-highlight" />,
    signedOut: <Smartphone className="size-10 text-primary" />,
    missing: <ShieldAlert className="size-10 text-muted-foreground" />,
  }[view]

  const tone = {
    pending: 'bg-primary-soft', succeeded: 'bg-success-soft', failed: 'bg-destructive-soft',
    review: 'bg-highlight-soft', timeout: 'bg-highlight-soft', signedOut: 'bg-primary-soft', missing: 'bg-muted',
  }[view]

  const pendingBody = isTelebirr ? t('pendingTelebirr') : t('pendingBody')

  return (
    <div className="mx-auto flex max-w-lg flex-col items-center py-6 text-center sm:py-12" aria-live="polite">
      <div className={cn('flex size-20 items-center justify-center rounded-full', tone)}>{icon}</div>
      <h1 className="mt-6 text-2xl font-bold">{t(`${view}Title`)}</h1>
      <p className="mt-2 text-muted-foreground">
        {view === 'pending' ? pendingBody : view === 'succeeded' && payment?.entitlementExpiresAt
          ? t('succeededUntil', { date: new Date(payment.entitlementExpiresAt).toLocaleDateString(locale) })
          : t(`${view}Body`)}
      </p>

      {view === 'pending' && (
        <div className="mt-6 w-full max-w-xs">
          <Progress value={Math.min(100, (elapsed / POLL_MAX_MS) * 100)} />
          <p className="mt-2 text-xs text-muted-foreground">{t('autoCheck')}</p>
        </div>
      )}

      {payment && (
        <dl className="mt-6 w-full rounded-2xl border border-border bg-card p-4 text-left text-sm shadow-card">
          <div className="flex justify-between gap-4 py-1"><dt className="text-muted-foreground">{t('reference')}</dt><dd className="font-mono text-xs font-semibold">{payment.paymentReference}</dd></div>
          {payment.amountMinor != null && (
            <div className="flex justify-between gap-4 py-1"><dt className="text-muted-foreground">{t('amount')}</dt><dd className="font-semibold">{formatBirr(payment.amountMinor, locale)}</dd></div>
          )}
          {payment.paymentMethodDisplayName && (
            <div className="flex justify-between gap-4 py-1"><dt className="text-muted-foreground">{t('method')}</dt><dd className="font-semibold">{payment.paymentMethodDisplayName}</dd></div>
          )}
          {submission && (
            <div className="flex justify-between gap-4 py-1"><dt className="text-muted-foreground">{t('transaction')}</dt><dd className="break-all font-mono text-xs font-semibold">{submission.transaction}</dd></div>
          )}
          {submission && formatWhen(submission.submittedAt) && (
            <div className="flex justify-between gap-4 py-1"><dt className="text-muted-foreground">{t('submitted')}</dt><dd className="font-semibold">{formatWhen(submission.submittedAt)}</dd></div>
          )}
        </dl>
      )}

      {view === 'failed' && payment?.canRequestReview && (
        <div className="mt-6 w-full">
          <AskReview reference={payment.paymentReference} onRequested={() => setPhase('review')} />
        </div>
      )}

      <div className="mt-8 flex w-full flex-col gap-2 sm:flex-row sm:justify-center">
        {view === 'succeeded' && <Button asChild size="lg"><Link href="/practice">{t('startPractising')}</Link></Button>}
        {(view === 'failed' || view === 'missing') && <Button asChild size="lg"><Link href="/pricing">{t('tryAgain')}</Link></Button>}
        {(view === 'timeout' || view === 'review') && <Button size="lg" onClick={checkAgain}>{t('checkAgain')}</Button>}
        {view === 'signedOut' && <Button asChild size="lg" variant="outline"><Link href={`/login?next=${encodeURIComponent(`/payment/return?ref=${reference}`)}`}>{t('signInToCheck')}</Link></Button>}
        {reference && isMobile && (
          <Button asChild size="lg" variant={view === 'signedOut' ? 'default' : 'outline'}>
            <a href={DEEP_LINK(reference)}><ExternalLink />{t('openApp')}</a>
          </Button>
        )}
        {view !== 'succeeded' && view !== 'signedOut' && (
          <Button asChild size="lg" variant="ghost"><Link href="/contact">{t('needHelp')}</Link></Button>
        )}
      </div>
    </div>
  )
}

const noopSubscribe = () => () => {}

/** sessionStorage and the user agent only exist in the browser: render the body after mount. */
function PaymentReturnContent() {
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false)
  if (!mounted) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="size-8 animate-spin text-primary" />
      </div>
    )
  }
  return <PaymentReturnBody />
}

export default function PaymentReturnPage() {
  return (
    <div>
      <Suspense>
        <PaymentReturnContent />
      </Suspense>
    </div>
  )
}
