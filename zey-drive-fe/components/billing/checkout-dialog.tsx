"use client"

import { useEffect, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { ArrowLeft, CreditCard, Loader2, ReceiptText, ShieldCheck } from 'lucide-react'
import { Link, useRouter } from '@/i18n/routing'
import { useAuthStore } from '@/lib/store'
import type { BillingPackage } from '@/lib/billing/types'
import { formatBirr } from '@/lib/billing/money'
import type { PaymentChannels } from '@/lib/billing/types'
import { billingErrorCode, createPayment, fetchPaymentChannels } from '@/lib/api/billing'
import { ManualTransfer } from '@/components/billing/manual-transfer'
import { ReferralCode } from '@/components/billing/referral-code'
import { referralRefusalReason, type ReferralQuote, type ReferralReason } from '@/lib/api/referrals'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'

export const LAST_PAYMENT_KEY = 'zd:lastPaymentRef'

interface CheckoutDialogProps {
  pkg: BillingPackage | null
  onOpenChange: (open: boolean) => void
}

type PayMode = 'online' | 'verify'

/**
 * Two ways to pay, each shown only when the server offers it (GET /billing/channels):
 * - online: the ArifPay hosted checkout (Telebirr, CBE Birr, cards… are chosen on the ArifPay page);
 * - verify: pay our account directly, then enter the receipt details so Veritas can check them.
 * With only one on, the dialog opens straight into it; with both, the buyer chooses first.
 */
export function CheckoutDialog({ pkg, onOpenChange }: CheckoutDialogProps) {
  const t = useTranslations('checkout')
  const locale = useLocale()
  const router = useRouter()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [channels, setChannels] = useState<PaymentChannels | null>(null)
  const [chosen, setChosen] = useState<PayMode | null>(null)
  const [verifyBusy, setVerifyBusy] = useState(false)
  const [referral, setReferral] = useState<ReferralQuote | null>(null)
  const [refused, setRefused] = useState<ReferralReason | null>(null)

  // Reset when a different package is opened (adjust-state-during-render pattern).
  const [prevPkg, setPrevPkg] = useState<typeof pkg>(null)
  if (pkg !== prevPkg) {
    setPrevPkg(pkg)
    if (pkg) {
      setError(null)
      setSubmitting(false)
      setChosen(null)
      setVerifyBusy(false)
      setReferral(null)
      setRefused(null)
    }
  }

  // Say so up front instead of failing after the click. If the check itself fails, let the online payment try.
  const open = !!pkg
  useEffect(() => {
    if (!open || !isAuthenticated) return
    let cancelled = false
    fetchPaymentChannels()
      .then((c) => !cancelled && setChannels(c))
      .catch(() => !cancelled && setChannels({ online: true, manual: false }))
    return () => { cancelled = true }
  }, [open, isAuthenticated])

  const options: PayMode[] = []
  if (channels?.online) options.push('online')
  if (channels?.manual) options.push('verify')
  // One way to pay: go straight into it. Several: the buyer chooses.
  const mode: PayMode | null = chosen ?? (options.length === 1 ? options[0] : null)
  const canGoBack = options.length > 1
  const unavailable = channels !== null && options.length === 0

  const basePrice = pkg ? pkg.payableMinor ?? pkg.salePriceMinor ?? pkg.amountMinor : 0
  // With a working referral code the server's quote is the price (the lower of the sale and the code's discount).
  const price = referral?.valid ? referral.payableMinor : basePrice
  const referralCode = referral?.valid ? referral.code : null

  const errorMessage = (code: string) => {
    switch (code) {
      case 'NETWORK_ERROR': return t('errorNetwork')
      case 'NOT_AUTHENTICATED': return t('errorAuth')
      case 'INVALID_PHONE':
      case 'VALIDATION_ERROR': return t('errorPhone')
      case 'NO_ACTIVE_PAYMENT_METHOD':
      case 'PAYMENT_METHOD_UNAVAILABLE': return t('errorUnavailable')
      default: return t('errorGeneric')
    }
  }

  const submit = async () => {
    if (!pkg) return
    setSubmitting(true)
    setError(null)
    try {
      const origin = window.location.origin
      const result = await createPayment({
        subscriptionPackageId: pkg.id,
        method: 'ARIFPAY_CHECKOUT',
        idempotencyKey: crypto.randomUUID(),
        successUrl: `${origin}/${locale}/payment/return`,
        cancelUrl: `${origin}/${locale}/pricing`,
        ...(referralCode ? { referralCode } : {}),
      })
      sessionStorage.setItem(LAST_PAYMENT_KEY, result.paymentReference)

      if (result.checkoutUrl) {
        window.location.assign(result.checkoutUrl)
        return
      }
      // No checkout page came back: show the payment status instead.
      onOpenChange(false)
      router.push(`/payment/return?ref=${encodeURIComponent(result.paymentReference)}`)
    } catch (e) {
      const refusal = referralRefusalReason(e)
      if (refusal) {
        setRefused(refusal)
        setError(t('referral.refusedAtPayment'))
      } else {
        setError(errorMessage(billingErrorCode(e)))
      }
      setSubmitting(false)
    }
  }

  const onVerifySubmitted = (paymentReference: string) => {
    sessionStorage.setItem(LAST_PAYMENT_KEY, paymentReference)
    onOpenChange(false)
    router.push(`/payment/return?ref=${encodeURIComponent(paymentReference)}`)
  }

  const referralBox = pkg && (
    <ReferralCode
      key={pkg.id}
      pkg={pkg}
      value={referral}
      onChange={(q) => { setReferral(q); if (q) setRefused(null) }}
      disabled={submitting || verifyBusy}
      refused={refused}
    />
  )

  const backButton = canGoBack && (
    <Button variant="ghost" className="w-full" disabled={submitting} onClick={() => { setChosen(null); setError(null) }}>
      <ArrowLeft />{t('verify.back')}
    </Button>
  )

  return (
    <Dialog open={!!pkg} onOpenChange={(open) => !(submitting || verifyBusy) && onOpenChange(open)}>
      <DialogContent className={mode === 'verify' ? 'max-w-lg' : 'max-w-md'}>
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{pkg ? t('summary', { plan: pkg.name, price: formatBirr(price, locale) }) : null}</DialogDescription>
        </DialogHeader>

        {!isAuthenticated ? (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">{t('signInFirst')}</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button asChild className="flex-1"><Link href="/login?next=/pricing">{t('signIn')}</Link></Button>
              <Button asChild variant="outline" className="flex-1"><Link href="/register">{t('createAccount')}</Link></Button>
            </div>
          </div>
        ) : channels === null ? (
          <div className="flex justify-center py-10"><Loader2 className="size-6 animate-spin text-primary" /></div>
        ) : unavailable ? (
          <Alert variant="destructive"><AlertDescription>{t('errorUnavailable')}</AlertDescription></Alert>
        ) : mode === null ? (
          <div className="space-y-3">
            {referralBox}
            <p className="text-sm font-semibold">{t('methodLabel')}</p>
            <button
              type="button"
              onClick={() => setChosen('online')}
              className="flex w-full items-start gap-3 rounded-2xl border border-border p-4 text-left transition-colors hover:border-primary hover:bg-primary-soft/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground"><CreditCard className="size-5" /></span>
              <span className="min-w-0 flex-1">
                <span className="font-bold">{t('checkoutTitle')}</span>
                <span className="mt-0.5 block text-sm text-muted-foreground">{t('checkoutBody')}</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => setChosen('verify')}
              className="flex w-full items-start gap-3 rounded-2xl border border-border p-4 text-left transition-colors hover:border-primary hover:bg-primary-soft/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary"><ReceiptText className="size-5" /></span>
              <span className="min-w-0 flex-1">
                <span className="font-bold">{t('verify.optionTitle')}</span>
                <span className="mt-0.5 block text-sm text-muted-foreground">{t('verify.optionBody')}</span>
              </span>
            </button>
          </div>
        ) : mode === 'verify' && pkg ? (
          <ManualTransfer
            pkg={pkg}
            price={price}
            referralCode={referralCode}
            onReferralRefused={setRefused}
            header={referralBox}
            onBack={canGoBack ? () => setChosen(null) : undefined}
            onSubmitted={onVerifySubmitted}
            onBusyChange={setVerifyBusy}
          />
        ) : (
          <div className="space-y-5">
            {referralBox}
            <div className="flex items-start gap-3 rounded-2xl border border-primary bg-primary-soft/60 p-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <CreditCard className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="font-bold">{t('checkoutTitle')}</span>
                <span className="mt-0.5 block text-sm text-muted-foreground">{t('checkoutBody')}</span>
              </span>
            </div>

            {error && (
              <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>
            )}

            <Button size="lg" className="w-full" onClick={submit} disabled={submitting}>
              {submitting ? <Loader2 className="animate-spin" /> : null}
              {t('payCheckout', { price: formatBirr(price, locale) })}
            </Button>
            <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
              <ShieldCheck className="size-4 text-primary" /> {t('secure')}
            </p>
            {backButton}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
