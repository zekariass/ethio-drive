"use client"

import { useEffect, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { CreditCard, Loader2, ShieldCheck } from 'lucide-react'
import { Link, useRouter } from '@/i18n/routing'
import { useAuthStore } from '@/lib/store'
import type { BillingPackage } from '@/lib/billing/types'
import { formatBirr } from '@/lib/billing/money'
import { billingErrorCode, createPayment, isOnlinePaymentAvailable } from '@/lib/api/billing'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { cn } from '@/lib/utils'

export const LAST_PAYMENT_KEY = 'zd:lastPaymentRef'

interface CheckoutDialogProps {
  pkg: BillingPackage | null
  onOpenChange: (open: boolean) => void
}

/**
 * Online payment: always the ArifPay hosted checkout (Telebirr, CBE Birr, cards… are chosen on the
 * ArifPay page). There is no direct Telebirr push. "Pay and verify" (direct transfer) is in the app.
 */
export function CheckoutDialog({ pkg, onOpenChange }: CheckoutDialogProps) {
  const t = useTranslations('checkout')
  const locale = useLocale()
  const router = useRouter()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [unavailable, setUnavailable] = useState(false)

  // Reset when a different package is opened (adjust-state-during-render pattern).
  const [prevPkg, setPrevPkg] = useState<typeof pkg>(null)
  if (pkg !== prevPkg) {
    setPrevPkg(pkg)
    if (pkg) {
      setError(null)
      setSubmitting(false)
    }
  }

  // Say so up front instead of failing after the click. If the check itself fails, let the payment try.
  const open = !!pkg
  useEffect(() => {
    if (!open || !isAuthenticated) return
    let cancelled = false
    isOnlinePaymentAvailable()
      .then((ok) => !cancelled && setUnavailable(!ok))
      .catch(() => !cancelled && setUnavailable(false))
    return () => { cancelled = true }
  }, [open, isAuthenticated])

  const price = pkg ? pkg.payableMinor ?? pkg.salePriceMinor ?? pkg.amountMinor : 0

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
      setError(errorMessage(billingErrorCode(e)))
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={!!pkg} onOpenChange={(open) => !submitting && onOpenChange(open)}>
      <DialogContent className="max-w-md">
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
        ) : (
          <div className="space-y-5">
            <div className="flex items-start gap-3 rounded-2xl border border-primary bg-primary-soft/60 p-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <CreditCard className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="font-bold">{t('checkoutTitle')}</span>
                <span className="mt-0.5 block text-sm text-muted-foreground">{t('checkoutBody')}</span>
              </span>
            </div>

            {(error || unavailable) && (
              <Alert variant="destructive"><AlertDescription>{error ?? t('errorUnavailable')}</AlertDescription></Alert>
            )}

            <Button size="lg" className="w-full" onClick={submit} disabled={submitting || unavailable}>
              {submitting ? <Loader2 className="animate-spin" /> : null}
              {t('payCheckout', { price: formatBirr(price, locale) })}
            </Button>
            <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
              <ShieldCheck className="size-4 text-primary" /> {t('secure')}
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
