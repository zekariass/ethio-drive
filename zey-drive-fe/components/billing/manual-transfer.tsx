"use client"

import { useEffect, useMemo, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import DOMPurify from 'dompurify'
import { ArrowLeft, Check, CheckCircle2, Copy, Info, Loader2 } from 'lucide-react'
import type { BillingPackage, ManualPaymentMethod, ReceivingAccount, VerificationParam } from '@/lib/billing/types'
import { formatBirr } from '@/lib/billing/money'
import { billingErrorCode, fetchManualMethods, submitManualVerification } from '@/lib/api/billing'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { cn } from '@/lib/utils'

interface ManualTransferProps {
  pkg: BillingPackage
  /** What the buyer pays now (sale applied), in santim. */
  price: number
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
      className="text-sm text-muted-foreground [&_a]:text-primary [&_a]:underline [&_h2]:mb-2 [&_h2]:font-bold [&_h2]:text-foreground [&_h3]:mb-1 [&_h3]:font-bold [&_h3]:text-foreground [&_li]:mb-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-2 [&_strong]:text-foreground [&_ul]:list-disc [&_ul]:pl-5"
      dangerouslySetInnerHTML={{ __html: clean }}
    />
  )
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      aria-label={label}
      className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      onClick={() => {
        navigator.clipboard?.writeText(value).then(() => {
          setCopied(true)
          setTimeout(() => setCopied(false), 1500)
        }).catch(() => {})
      }}
    >
      {copied ? <Check className="size-4 text-success" /> : <Copy className="size-4" />}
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
            {r.copy && <CopyButton value={r.value} label={t('verify.copy')} />}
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

export function ManualTransfer({ pkg, price, onBack, onSubmitted, onBusyChange }: ManualTransferProps) {
  const t = useTranslations('checkout')
  const locale = useLocale()
  const [methods, setMethods] = useState<ManualPaymentMethod[] | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [method, setMethod] = useState<ManualPaymentMethod | null>(null)
  const [values, setValues] = useState<Record<string, string>>({})
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => { onBusyChange?.(submitting) }, [submitting, onBusyChange])

  useEffect(() => {
    let cancelled = false
    fetchManualMethods()
      .then((list) => !cancelled && setMethods(list))
      .catch(() => !cancelled && setLoadFailed(true))
    return () => { cancelled = true }
  }, [])

  const amount = formatBirr(price, locale)

  const validate = (params: VerificationParam[]) => {
    const errors: Record<string, string> = {}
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

  const submit = async () => {
    if (!method) return
    const params = method.verificationParams
    if (params.length === 0) { setError(t('validation.noParams')); return }
    const errors = validate(params)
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
    try {
      const result = await submitManualVerification({
        subscriptionPackageId: pkg.id,
        paymentMethodId: method.id,
        referenceNumber,
        ...(Object.keys(verificationData).length > 0 ? { verificationData } : {}),
      })
      const status = (result.status ?? '').toLowerCase()
      if (status === 'failed' || status === 'expired' || status === 'rejected') {
        setError(
          status === 'expired'
            ? t('errorExpired')
            : reasonText(result.failureReason) ?? reasonText(result.message) ?? t('verificationFailed'),
        )
        setSubmitting(false)
        return
      }
      // Paid, waiting for the bank, or sent to a person to review: the status page shows which.
      onSubmitted(result.paymentReference)
    } catch (e) {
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

  // ── Step 2: receipt details for the chosen method ──
  if (method) {
    const params = method.verificationParams
    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-border p-4">
          <p className="text-xs text-muted-foreground">{t('verify.paidTo')}</p>
          <p className="mb-2 font-bold">{method.displayName}</p>
          <div className="space-y-2">
            {method.receivingAccounts.map((a) => <AccountDetails key={a.id} account={a} />)}
          </div>
        </div>

        <div className="flex gap-2.5 rounded-2xl bg-primary-soft/60 p-4 text-sm text-primary">
          <Info className="mt-0.5 size-4 shrink-0" />
          <p>{t('verify.formHint')}</p>
        </div>

        {params.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('verify.noParams')}</p>
        ) : (
          <form
            className="space-y-4"
            onSubmit={(e) => { e.preventDefault(); void submit() }}
            noValidate
          >
            {params.map((p, i) => {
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
                    placeholder={p.example ?? ''}
                    maxLength={p.maxLength}
                    inputMode={p.type === 'number' ? 'numeric' : p.type === 'phone' ? 'tel' : undefined}
                    autoComplete="off"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    autoFocus={i === 0}
                    aria-invalid={!!fieldError}
                    disabled={submitting}
                  />
                  {fieldError
                    ? <p className="text-xs text-destructive">{fieldError}</p>
                    : fieldHint && <p className="text-xs text-muted-foreground">{fieldHint}</p>}
                </div>
              )
            })}

            {error && <Alert variant="destructive" aria-live="polite"><AlertDescription>{error}</AlertDescription></Alert>}

            <Button type="submit" size="lg" className="w-full" disabled={submitting}>
              {submitting ? <Loader2 className="animate-spin" /> : <CheckCircle2 />}
              {t('verify.submit')}
            </Button>
          </form>
        )}

        {params.length === 0 && error && (
          <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>
        )}

        <Button
          variant="ghost"
          className="w-full"
          disabled={submitting}
          onClick={() => { setMethod(null); setError(null); setFieldErrors({}) }}
        >
          <ArrowLeft />{t('verify.back')}
        </Button>
      </div>
    )
  }

  // ── Step 1: where to send the money ──
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{t('verify.intro', { amount })}</p>

      {methods.length === 0 ? (
        <Alert><AlertDescription>{t('verify.none')}</AlertDescription></Alert>
      ) : (
        <div className="space-y-3">
          {methods.map((m) => (
            <div key={m.id} className="rounded-2xl border border-border p-4">
              <p className="mb-2 font-bold">{m.displayName}</p>
              {m.paymentInstructions && <div className="mb-2"><Instructions html={m.paymentInstructions} /></div>}
              <div className="space-y-2">
                {m.receivingAccounts.map((a) => <AccountDetails key={a.id} account={a} />)}
              </div>
              <Button
                variant="secondary"
                className="mt-3 w-full"
                onClick={() => { setMethod(m); setValues({}); setFieldErrors({}); setError(null) }}
                aria-label={`${t('verify.button')} ${m.displayName}`}
              >
                <CheckCircle2 />{t('verify.button')}
              </Button>
            </div>
          ))}
        </div>
      )}

      {onBack && (
        <Button variant="ghost" className="w-full" onClick={onBack}><ArrowLeft />{t('verify.back')}</Button>
      )}
    </div>
  )
}
