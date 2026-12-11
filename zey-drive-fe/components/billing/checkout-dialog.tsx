"use client"

import { useMemo, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { CreditCard, Loader2, ShieldCheck, Smartphone } from 'lucide-react'
import { Link, useRouter } from '@/i18n/routing'
import { useAuthStore } from '@/lib/store'
import type { BillingPackage, PaymentMethodCode } from '@/lib/billing/types'
import { formatBirr, normalizeEthiopianPhone } from '@/lib/billing/money'
import { billingErrorCode, createPayment } from '@/lib/api/billing'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { cn } from '@/lib/utils'

export const LAST_PAYMENT_KEY = 'zd:lastPaymentRef'

interface CheckoutDialogProps {
  pkg: BillingPackage | null
  onOpenChange: (open: boolean) => void
}

function isMobileBrowser() {
  return typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
}

/** Method choice (Telebirr USSD push vs ArifPay hosted checkout) and payment creation. CONTRACT §8. */
export function CheckoutDialog({ pkg, onOpenChange }: CheckoutDialogProps) {
  const t = useTranslations('checkout')
  const locale = useLocale()
  const router = useRouter()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const [method, setMethod] = useState<PaymentMethodCode>('ARIFPAY_TELEBIRR')
  const [phone, setPhone] = useState('')
  const [phoneTouched, setPhoneTouched] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Reset when a different package is opened (adjust-state-during-render pattern).
  const [prevPkg, setPrevPkg] = useState<typeof pkg>(null)
  if (pkg !== prevPkg) {
    setPrevPkg(pkg)
    if (pkg) {
      // Telebirr USSD works on weak connections, so it's the default on phones (plan §4.2)
      setMethod(isMobileBrowser() ? 'ARIFPAY_TELEBIRR' : 'ARIFPAY_CHECKOUT')
      setError(null)
      setSubmitting(false)
    }
  }

  const normalizedPhone = useMemo(() => normalizeEthiopianPhone(phone), [phone])
  const phoneInvalid = method === 'ARIFPAY_TELEBIRR' && !normalizedPhone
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
    if (phoneInvalid) {
      setPhoneTouched(true)
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const origin = window.location.origin
      const result = await createPayment({
        subscriptionPackageId: pkg.id,
        method,
        phone: method === 'ARIFPAY_TELEBIRR' ? normalizedPhone ?? undefined : undefined,
        idempotencyKey: crypto.randomUUID(),
        successUrl: `${origin}/${locale}/payment/return`,
        cancelUrl: `${origin}/${locale}/pricing`,
      })
      sessionStorage.setItem(LAST_PAYMENT_KEY, result.paymentReference)

      if (method === 'ARIFPAY_CHECKOUT' && result.checkoutUrl) {
        window.location.assign(result.checkoutUrl)
        return
      }
      onOpenChange(false)
      router.push(`/payment/return?ref=${encodeURIComponent(result.paymentReference)}&method=telebirr`)
    } catch (e) {
      setError(errorMessage(billingErrorCode(e)))
      setSubmitting(false)
    }
  }

  const methods: { id: PaymentMethodCode; icon: typeof Smartphone; title: string; body: string; tag?: string }[] = [
    { id: 'ARIFPAY_TELEBIRR', icon: Smartphone, title: t('telebirrTitle'), body: t('telebirrBody'), tag: t('recommended') },
    { id: 'ARIFPAY_CHECKOUT', icon: CreditCard, title: t('checkoutTitle'), body: t('checkoutBody') },
  ]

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
            <fieldset className="space-y-2.5">
              <legend className="mb-2 text-sm font-semibold">{t('methodLabel')}</legend>
              {methods.map(({ id, icon: Icon, title, body, tag }) => {
                const active = method === id
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setMethod(id)}
                    className={cn(
                      'flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition-colors',
                      active ? 'border-primary bg-primary-soft/60 ring-2 ring-primary/15' : 'border-border hover:bg-accent'
                    )}
                  >
                    <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl', active ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>
                      <Icon className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="font-bold">{title}</span>
                        {tag && <span className="rounded-full bg-highlight-soft px-2 py-0.5 text-[11px] font-bold text-highlight-soft-foreground">{tag}</span>}
                      </span>
                      <span className="mt-0.5 block text-sm text-muted-foreground">{body}</span>
                    </span>
                    <span className={cn('mt-1 size-5 shrink-0 rounded-full border-2', active ? 'border-[6px] border-primary' : 'border-input')} />
                  </button>
                )
              })}
            </fieldset>

            {method === 'ARIFPAY_TELEBIRR' && (
              <div className="space-y-2">
                <Label htmlFor="telebirr-phone">{t('phoneLabel')}</Label>
                <div className="flex">
                  <span className="inline-flex h-12 items-center rounded-l-xl border border-r-0 border-input bg-muted px-3 text-sm font-semibold text-muted-foreground">+251</span>
                  <Input
                    id="telebirr-phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel-national"
                    placeholder="9XX XXX XXX"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    onBlur={() => setPhoneTouched(true)}
                    aria-invalid={phoneTouched && phoneInvalid}
                    className="rounded-l-none"
                  />
                </div>
                <p className={cn('text-xs', phoneTouched && phoneInvalid ? 'text-destructive' : 'text-muted-foreground')}>
                  {phoneTouched && phoneInvalid ? t('errorPhone') : t('phoneHint')}
                </p>
              </div>
            )}

            {error && (
              <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>
            )}

            <Button size="lg" className="w-full" onClick={submit} disabled={submitting}>
              {submitting ? <Loader2 className="animate-spin" /> : null}
              {method === 'ARIFPAY_TELEBIRR' ? t('payTelebirr', { price: formatBirr(price, locale) }) : t('payCheckout', { price: formatBirr(price, locale) })}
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
