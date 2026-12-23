"use client"

import { useEffect, useRef, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { BadgePercent, Loader2, X } from 'lucide-react'
import type { BillingPackage } from '@/lib/billing/types'
import { formatBirr } from '@/lib/billing/money'
import {
  fetchReferralQuote, forgetReferralCode, normaliseCode, rememberReferralCode, storedReferralCode,
  type ReferralQuote, type ReferralReason,
} from '@/lib/api/referrals'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

interface ReferralCodeProps {
  pkg: BillingPackage
  /** The code already applied (the box moves between screens and starts again with it). */
  value?: ReferralQuote | null
  /** A code that works (or null): the dialog charges quote.payableMinor while it is set. */
  onChange: (quote: ReferralQuote | null) => void
  /** A payment is being sent: no changes now. */
  disabled?: boolean
  /** The server refused the code at payment time (e.g. the partner was paused meanwhile). */
  refused?: ReferralReason | null
}

/**
 * "Have a referral code?" in the checkout dialog. A code from a share link (/r/CODE) is filled in and checked
 * on open. The price shown in the dialog is the server's quote, so the amount to transfer is exact.
 */
export function ReferralCode({ pkg, value, onChange, disabled, refused }: ReferralCodeProps) {
  const t = useTranslations('checkout.referral')
  const locale = useLocale()
  const [open, setOpen] = useState(!!value)
  const [code, setCode] = useState(value?.code ?? '')
  const [checking, setChecking] = useState(false)
  const [applied, setApplied] = useState<ReferralQuote | null>(value ?? null)
  const [problem, setProblem] = useState<ReferralReason | 'ERROR' | null>(null)
  const onChangeRef = useRef(onChange)
  useEffect(() => { onChangeRef.current = onChange })

  const check = async (raw: string, fromLink: boolean) => {
    const c = normaliseCode(raw)
    if (!c) return
    setChecking(true)
    setProblem(null)
    try {
      const q = await fetchReferralQuote(c, pkg.id)
      if (q.valid) {
        setApplied(q)
        onChangeRef.current(q)
        rememberReferralCode(c)
      } else {
        setApplied(null)
        onChangeRef.current(null)
        setProblem(q.reason ?? 'NOT_FOUND')
        // A link code that can never work for this learner should not come back at every checkout.
        if (fromLink && (q.reason === 'NOT_FOUND' || q.reason === 'OWN_CODE' || q.reason === 'NOT_FIRST_PURCHASE')) forgetReferralCode()
      }
    } catch {
      setProblem('ERROR')
    } finally {
      setChecking(false)
    }
  }

  // A code from a share link: fill it in and check it once, when the dialog opens.
  useEffect(() => {
    if (value) return
    const stored = storedReferralCode()
    if (!stored) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of the stored link code
    setOpen(true)
    setCode(stored)
    void check(stored, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once per package (the dialog remounts per package)
  }, [pkg.id])

  // The server said no while paying: drop the discount so the shown price is right again.
  useEffect(() => {
    if (!refused) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reflect a refusal from the payment call
    setApplied(null)
    setProblem(refused)
    onChangeRef.current(null)
  }, [refused])

  const remove = () => {
    setApplied(null)
    setCode('')
    setProblem(null)
    onChange(null)
    forgetReferralCode()
  }

  const message = problem === 'ERROR' ? t('error') : problem ? t(`reasons.${problem}`) : null

  if (applied) {
    return (
      <div className="flex items-start gap-3 rounded-xl border border-success/40 bg-success-soft/60 p-3 text-sm">
        <BadgePercent className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            {t('applied', { name: applied.partnerName ?? applied.code ?? '', percent: Number(applied.discountPercent ?? 0) })}
          </p>
          <p className="text-muted-foreground">
            {applied.discountMinor > 0
              ? t('saving', { amount: formatBirr(applied.discountMinor, locale) })
              : t('noExtra')}
          </p>
        </div>
        <button
          type="button"
          onClick={remove}
          disabled={disabled}
          aria-label={t('remove')}
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-50"
        >
          <X className="size-4" />
        </button>
      </div>
    )
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={disabled}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <BadgePercent className="size-4" />{t('toggle')}
      </button>
    )
  }

  return (
    <form
      className="space-y-1.5"
      onSubmit={(e) => { e.preventDefault(); void check(code, false) }}
      noValidate
    >
      <label htmlFor="zd-referral-code" className="text-sm font-semibold">{t('label')}</label>
      <div className="flex gap-2">
        <Input
          id="zd-referral-code"
          value={code}
          onChange={(e) => { setCode(e.target.value.toUpperCase()); setProblem(null) }}
          placeholder={t('placeholder')}
          maxLength={24}
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={!!message}
          aria-describedby={message ? 'zd-referral-error' : undefined}
          disabled={disabled || checking}
        />
        <Button type="submit" variant="outline" disabled={disabled || checking || !normaliseCode(code)}>
          {checking && <Loader2 className="animate-spin" />}
          {t('apply')}
        </Button>
      </div>
      {message && <p id="zd-referral-error" className="text-xs text-destructive" aria-live="polite">{message}</p>}
    </form>
  )
}
