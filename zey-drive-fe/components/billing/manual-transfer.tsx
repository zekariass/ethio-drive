"use client"

import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import DOMPurify from 'dompurify'
import { ArrowLeft, Check, CheckCircle2, CircleHelp, Copy, Loader2, MessageSquareText, ReceiptText } from 'lucide-react'
import type { BillingPackage, ManualPaymentMethod, ReceivingAccount, VerificationParam } from '@/lib/billing/types'
import { copyableNumber, formatBirr, plainAmount } from '@/lib/billing/money'
import { billingErrorCode, fetchManualOptions, submitManualVerification } from '@/lib/api/billing'
import { ACCOUNT_DIGITS_FIELD, needsAccountDigits, receiptInputLimit, receiptProblem, receiptRefusal, type ReceiptProblem } from '@/lib/billing/receipt-reference'
import { HelpVideo } from '@/components/billing/help-video'
import { Callout, ReceiptGuide } from '@/components/billing/receipt-guide'
import { AskReview } from '@/components/billing/ask-review'
import { referralRefusalReason, type ReferralReason } from '@/lib/api/referrals'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { cn } from '@/lib/utils'

interface ManualTransferProps {
  pkg: BillingPackage
  /** What the buyer pays now (sale or referral discount applied), in santim. */
  price: number
  /** A referral code the server accepted for this package; sent with the receipt. */
  referralCode?: string | null
  /** The server refused the referral code when the receipt was sent. */
  onReferralRefused?: (reason: ReferralReason) => void
  /** Shown above the steps (the referral code box). */
  header?: ReactNode
  /** Back to the "how would you like to pay" choice. Omitted when this is the only way to pay. */
  onBack?: () => void
  /** The payment was created: go and watch its status. */
  onSubmitted: (paymentReference: string) => void
  /** True while a receipt is being checked (the dialog must not close). */
  onBusyChange?: (busy: boolean) => void
}

/** Admin-written instructions: keep simple formatting, drop everything else (scripts, styles, event handlers). */
const ALLOWED_TAGS = ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 'ul', 'ol', 'li', 'h2', 'h3', 'h4', 'a', 'span', 'div']

function Instructions({ html }: { html: string }) {
  const clean = useMemo(
    () => DOMPurify.sanitize(html, { ALLOWED_TAGS, ALLOWED_ATTR: ['href', 'target', 'rel'] }),
    [html],
  )
  return (
    <div
      className="font-semibold text-foreground [&_a]:text-primary [&_a]:underline [&_h2]:mb-2 [&_h2]:font-bold [&_h2]:text-foreground [&_h3]:mb-1 [&_h3]:font-bold [&_h3]:text-foreground [&_li]:mb-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-2 [&_p:last-child]:mb-0 [&_strong]:text-foreground [&_ul]:list-disc [&_ul]:pl-5"
      dangerouslySetInnerHTML={{ __html: clean }}
    />
  )
}

/** What the buyer typed, kept for the status page summary (this tab only). */
export const LAST_MANUAL_SUBMIT_KEY = 'zd:lastManualSubmit'
export interface ManualSubmission { ref: string; transaction: string; submittedAt: string }

const noSubscribe = () => () => {}
const clipboardAvailable = () => !!navigator.clipboard?.writeText

/** Copies one value (account number, phone, amount). Hidden where the browser has no clipboard (plain http). */
function CopyButton({ value, what }: { value: string; what: string }) {
  const t = useTranslations('checkout')
  const [copied, setCopied] = useState(false)
  const supported = useSyncExternalStore(noSubscribe, clipboardAvailable, () => false)
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(timer)
  }, [copied])
  if (!supported) return null
  return (
    <button
      type="button"
      aria-label={t('verify.copyWhat', { what })}
      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 text-xs font-semibold text-foreground transition-colors hover:bg-accent"
      onClick={() => {
        navigator.clipboard.writeText(value).then(() => setCopied(true)).catch(() => {})
      }}
    >
      {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
      <span aria-live="polite">{copied ? t('verify.copied') : t('verify.copy')}</span>
    </button>
  )
}

/** One account to pay into, with only the fields the admin chose to show. */
function AccountDetails({ account }: { account: ReceivingAccount }) {
  const t = useTranslations('checkout')
  const rows: Array<{ key: string; label: string; value: string; copy: boolean }> = []
  if (account.bankName) rows.push({ key: 'bank', label: t('verify.bank'), value: account.bankName, copy: false })
  if (account.accountNumber) rows.push({ key: 'account', label: t('verify.accountNumber'), value: account.accountNumber, copy: true })
  if (account.phoneNumber) rows.push({ key: 'phone', label: t('verify.phone'), value: account.phoneNumber, copy: true })
  if (account.accountHolderName) rows.push({ key: 'name', label: t('verify.accountName'), value: account.accountHolderName, copy: false })
  if (rows.length === 0 && !account.note) return null
  return (
    <div className="rounded-xl bg-muted/60 p-3">
      {account.label && <p className="mb-1.5 text-xs font-semibold text-muted-foreground">{account.label}</p>}
      {rows.map((r) => (
        <div key={r.key} className="flex items-center justify-between gap-3 py-0.5 text-sm">
          <span className="text-muted-foreground">{r.label}</span>
          <span className={cn('flex min-w-0 items-center gap-1 text-right', r.copy && 'font-semibold')}>
            <span className="select-all break-all">{r.value}</span>
            {r.copy && <CopyButton value={copyableNumber(r.value)} what={r.label} />}
          </span>
        </div>
      ))}
      {account.note && <p className="mt-1 text-xs text-muted-foreground">{account.note}</p>}
    </div>
  )
}

function compilePattern(pattern: string): RegExp | null {
  try { return new RegExp(pattern) } catch {
    try { return new RegExp(pattern.replace(/\^|\$/g, '')) } catch { return null }
  }
}

export function ManualTransfer({ pkg, price, referralCode, onReferralRefused, header, onBack, onSubmitted, onBusyChange }: ManualTransferProps) {
  const t = useTranslations('checkout')
  const locale = useLocale()
  const [methods, setMethods] = useState<ManualPaymentMethod[] | null>(null)
  const [helpVideoId, setHelpVideoId] = useState<string | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [methodId, setMethodId] = useState<number | null>(null)
  const [values, setValues] = useState<Record<string, string>>({})
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  /** The refused transfer the buyer may send for a manual check. */
  const [reviewable, setReviewable] = useState<ManualSubmission | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => { onBusyChange?.(submitting) }, [submitting, onBusyChange])

  useEffect(() => {
    let cancelled = false
    fetchManualOptions()
      .then((options) => {
        if (cancelled) return
        setMethods(options.methods)
        setHelpVideoId(options.helpVideoId)
      })
      .catch(() => !cancelled && setLoadFailed(true))
    return () => { cancelled = true }
  }, [])

  const amount = formatBirr(price, locale)
  // The list comes in display order; the first method is shown until the buyer picks another.
  const method = methods?.find((m) => m.id === methodId) ?? methods?.[0] ?? null

  // CBE: the account digits appear only while an FT number is typed, and are then required.
  const isCbe = method?.verificationRail === 'CBE'
  const allParams = method?.verificationParams ?? []
  const params = !isCbe || allParams.length === 0
    ? allParams
    : needsAccountDigits('CBE', values[allParams[0].name])
      ? allParams.map((p) => (p.name === ACCOUNT_DIGITS_FIELD ? { ...p, required: true } : p))
      : allParams.filter((p) => p.name !== ACCOUNT_DIGITS_FIELD)

  /** The field a receipt problem belongs to, with its message. */
  const receiptError = (problem: ReceiptProblem): Record<string, string> => {
    const onDigits = problem === 'account_digits_required' && params.some((p) => p.name === ACCOUNT_DIGITS_FIELD)
    return { [onDigits ? ACCOUNT_DIGITS_FIELD : params[0].name]: t(`receiptCheck.${problem}`) }
  }

  const validate = () => {
    const errors: Record<string, string> = {}
    const typed = (values[params[0].name] ?? '').trim()
    const problem = typed ? receiptProblem(method?.verificationRail, typed, values[ACCOUNT_DIGITS_FIELD]) : null
    if (problem) return receiptError(problem)
    for (const p of params) {
      const value = (values[p.name] ?? '').trim()
      const field = p.label
      if (p.required && !value) { errors[p.name] = t('validation.required', { field }); continue }
      if (!value) continue
      if (p.minLength && value.length < p.minLength) errors[p.name] = t('validation.minLength', { field, min: p.minLength })
      else if (p.maxLength && value.length > p.maxLength) errors[p.name] = t('validation.maxLength', { field, max: p.maxLength })
      else if (p.pattern) {
        const regex = compilePattern(p.pattern)
        if (regex && !regex.test(value)) errors[p.name] = t('validation.invalid', { field })
      }
    }
    return errors
  }

  const hint = (p: VerificationParam) => {
    if (isCbe) return p.name === ACCOUNT_DIGITS_FIELD ? t('receiptCheck.digitsHint') : null
    if (p.minLength && p.maxLength) return t('fieldHint.range', { min: p.minLength, max: p.maxLength })
    if (p.minLength) return t('fieldHint.min', { min: p.minLength })
    if (p.maxLength) return t('fieldHint.max', { max: p.maxLength })
    return null
  }

  /** A friendly sentence for a server reason code (amount_mismatch…); other text is shown as it is. */
  const reasonText = (reason: string | null | undefined) => {
    if (!reason) return null
    if (/^[a-z_]+$/.test(reason)) return t.has(`reasons.${reason}`) ? t(`reasons.${reason}`) : null
    return reason
  }

  /** The status page cannot read the transaction number back from the server, so it is handed over here. */
  const showStatus = (submitted: ManualSubmission) => {
    try { sessionStorage.setItem(LAST_MANUAL_SUBMIT_KEY, JSON.stringify(submitted)) } catch { /* private mode: the summary just has fewer rows */ }
    onSubmitted(submitted.ref)
  }

  const submit = async () => {
    if (!method) return
    if (params.length === 0) { setError(t('validation.noParams')); return }
    const errors = validate()
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    // The first field is the receipt reference; the rest travel as extra data.
    const referenceNumber = (values[params[0].name] ?? '').trim()
    const verificationData: Record<string, string> = {}
    for (const p of params.slice(1)) {
      const v = (values[p.name] ?? '').trim()
      if (v) verificationData[p.name] = v
    }

    setSubmitting(true)
    setError(null)
    setReviewable(null)
    try {
      const result = await submitManualVerification({
        subscriptionPackageId: pkg.id,
        paymentMethodId: method.id,
        referenceNumber,
        ...(Object.keys(verificationData).length > 0 ? { verificationData } : {}),
        ...(referralCode ? { referralCode } : {}),
      })
      const status = (result.status ?? '').toLowerCase()
      const submitted: ManualSubmission = { ref: result.paymentReference, transaction: referenceNumber, submittedAt: new Date().toISOString() }
      if (status === 'failed' || status === 'expired' || status === 'rejected') {
        setError(
          status === 'expired'
            ? t('errorExpired')
            : reasonText(result.failureReason) ?? reasonText(result.message) ?? t('verificationFailed'),
        )
        if (result.canRequestReview) setReviewable(submitted)
        setSubmitting(false)
        return
      }
      // Paid, waiting for the bank, or sent to a person to review: the status page shows which.
      showStatus(submitted)
    } catch (e) {
      const receipt = receiptRefusal(e)
      if (receipt) {
        // Nothing was created: the message goes under the field.
        setFieldErrors(receiptError(receipt))
        setSubmitting(false)
        return
      }
      const refusal = referralRefusalReason(e)
      if (refusal) {
        // Nothing was created: the code stopped working. Show the full price before they transfer again.
        onReferralRefused?.(refusal)
        setError(t('referral.refusedAtPayment'))
        setSubmitting(false)
        return
      }
      const code = billingErrorCode(e)
      setError(code === 'NETWORK_ERROR' ? t('errorNetwork') : code === 'NOT_AUTHENTICATED' ? t('errorAuth') : t('verificationFailed'))
      setSubmitting(false)
    }
  }

  // ── Loading / nothing to show ──
  if (loadFailed) {
    return (
      <div className="space-y-4">
        <Alert variant="destructive"><AlertDescription>{t('errorGeneric')}</AlertDescription></Alert>
        {onBack && <Button variant="outline" className="w-full" onClick={onBack}><ArrowLeft />{t('verify.back')}</Button>}
      </div>
    )
  }
  if (!methods) {
    return <div className="flex justify-center py-10"><Loader2 className="size-6 animate-spin text-primary" /></div>
  }

  const backButton = onBack && (
    <Button variant="ghost" className="w-full" disabled={submitting} onClick={onBack}><ArrowLeft />{t('verify.back')}</Button>
  )

  if (!method) {
    return (
      <div className="space-y-4">
        <Alert><AlertDescription>{t('verify.none')}</AlertDescription></Alert>
        {backButton}
      </div>
    )
  }

  const choose = (m: ManualPaymentMethod) => {
    if (m.id === method.id || submitting) return
    setMethodId(m.id); setValues({}); setFieldErrors({}); setError(null); setReviewable(null)
  }

  // ── One screen, three steps: the amount, where to send it, what the receipt says ──
  return (
    <div className="space-y-3">
      {header}
      {helpVideoId && <HelpVideo videoId={helpVideoId} />}
      <Step n={1} title={t('verify.step1')}>
        <div className="flex items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary-soft/60 p-3">
          <p className="select-all text-2xl font-bold text-foreground">{amount}</p>
          <CopyButton value={plainAmount(price)} what={t('verify.amountLabel')} />
        </div>
      </Step>

      <Step n={2} title={t('verify.step2')}>
        {methods.length > 1 ? (
          <div role="radiogroup" aria-label={t('verify.methodLabel')} className="mb-3 flex flex-wrap gap-2">
            {methods.map((m) => {
              const active = m.id === method.id
              return (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  disabled={submitting}
                  onClick={() => choose(m)}
                  className={cn(
                    'rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background hover:border-primary hover:bg-primary-soft/40',
                  )}
                >
                  {m.displayName}
                </button>
              )
            })}
          </div>
        ) : (
          <p className="mb-2 font-bold">{method.displayName}</p>
        )}
        {method.paymentInstructions && <div className="mb-3"><Callout><Instructions html={method.paymentInstructions} /></Callout></div>}
        <div className="space-y-2">
          {method.receivingAccounts.map((a) => <AccountDetails key={a.id} account={a} />)}
        </div>
      </Step>

      <Step n={3} title={t('verify.step3')}>
        <div className="mb-4"><ReceiptGuide key={method.id} rail={method.verificationRail} /></div>
        {params.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('verify.noParams')}</p>
        ) : (
          <form
            className="space-y-4"
            onSubmit={(e) => { e.preventDefault(); void submit() }}
            noValidate
          >
            {params.map((p) => {
              const fieldError = fieldErrors[p.name]
              const fieldHint = hint(p)
              return (
                <div key={p.name} className="space-y-1.5">
                  <Label htmlFor={`zd-verify-${p.name}`}>
                    {p.label}{p.required && <span className="text-destructive"> *</span>}
                  </Label>
                  <Input
                    id={`zd-verify-${p.name}`}
                    value={values[p.name] ?? ''}
                    onChange={(e) => setValues((v) => ({ ...v, [p.name]: e.target.value }))}
                    placeholder={p.example ? t('verify.examplePlaceholder', { example: p.example }) : ''}
                    maxLength={p === params[0] ? receiptInputLimit(method.verificationRail, p.maxLength) : p.maxLength}
                    inputMode={p.type === 'number' ? 'numeric' : p.type === 'phone' ? 'tel' : undefined}
                    autoComplete="off"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    aria-invalid={!!fieldError}
                    disabled={submitting}
                  />
                  {fieldError
                    ? <p className="text-xs text-destructive">{fieldError}</p>
                    : fieldHint && <p className="text-xs text-muted-foreground">{fieldHint}</p>}
                </div>
              )
            })}

            <ReceiptHelp amountText={(price / 100).toFixed(2)} />

            {error && <Alert variant="destructive" aria-live="polite"><AlertDescription>{error}</AlertDescription></Alert>}

            {reviewable && <AskReview key={reviewable.ref} reference={reviewable.ref} onRequested={() => showStatus(reviewable)} />}

            <Button type="submit" size="lg" className="w-full" disabled={submitting}>
              {submitting ? <Loader2 className="animate-spin" /> : <CheckCircle2 />}
              {t('verify.submit')}
            </Button>
          </form>
        )}
      </Step>

      {backButton}
    </div>
  )
}

/** A numbered step: a circle with the number, a heading, then its content. */
function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-border p-4" aria-label={`${n}. ${title}`}>
      <h3 className="mb-3 flex items-center gap-2.5 font-bold">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm text-primary-foreground" aria-hidden>{n}</span>
        {title}
      </h3>
      {children}
    </section>
  )
}

/**
 * "Where is the transaction number?": one Telebirr SMS and one bank receipt with the number to type marked.
 * The samples are illustrations (made-up numbers, shortened wording); the note says real messages differ.
 */
function ReceiptHelp({ amountText }: { amountText: string }) {
  const t = useTranslations('checkout')
  const [open, setOpen] = useState(false)
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls="zd-receipt-help"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <CircleHelp className="size-4" />{t('receiptHelp.link')}
      </button>
      {open && (
        <div id="zd-receipt-help" className="mt-3 space-y-3 rounded-xl border border-border p-3">
          <p className="text-sm text-muted-foreground">{t('receiptHelp.intro')}</p>
          <Sample
            icon={<MessageSquareText className="size-4" />}
            title={t('receiptHelp.telebirr')}
            before={`… you have transferred ETB ${amountText} to ZEY DRIVE on 23/12/2026. Your transaction number is`}
            number="DLN4XK2Q7P"
          />
          <Sample
            icon={<ReceiptText className="size-4" />}
            title={t('receiptHelp.bank')}
            before={`Amount: ${amountText} ETB · Transaction Reference:`}
            number="FT25357ABC12"
          />
          <p className="text-xs text-muted-foreground">{t('receiptHelp.note')}</p>
          <Button type="button" variant="outline" size="sm" className="w-full" onClick={() => setOpen(false)}>{t('receiptHelp.ok')}</Button>
        </div>
      )}
    </div>
  )
}

function Sample({ icon, title, before, number }: { icon: ReactNode; title: string; before: string; number: string }) {
  const t = useTranslations('checkout')
  return (
    <div className="space-y-2 rounded-xl bg-muted/60 p-3">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">{icon}{title} · {t('receiptHelp.example')}</p>
      <p className="text-sm" lang="en">{before}</p>
      <p className="inline-block rounded-md border-2 border-highlight bg-highlight-soft px-2 py-0.5 font-mono text-sm font-bold text-foreground">
        <span className="sr-only">{t('receiptHelp.marked', { number })}</span>
        <span aria-hidden>{number}</span>
      </p>
    </div>
  )
}
