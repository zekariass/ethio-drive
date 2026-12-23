"use client"

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { BadgePercent, Loader2 } from 'lucide-react'
import { Link } from '@/i18n/routing'
import { fetchReferralCode, normaliseCode, rememberReferralCode, type ReferralCodeInfo } from '@/lib/api/referrals'
import { Button } from '@/components/ui/button'

/**
 * A partner's share link: zeydrive.com/r/CODE. Says whose code it is and what it gives, keeps the code on this
 * device for checkout (30 days), and sends the visitor to the plans.
 */
export default function ReferralLanding() {
  const t = useTranslations('referralLanding')
  const params = useParams<{ code: string }>()
  const code = normaliseCode(decodeURIComponent(params?.code ?? ''))
  const [info, setInfo] = useState<ReferralCodeInfo | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!code) return
    let cancelled = false
    fetchReferralCode(code)
      .then((i) => {
        if (cancelled) return
        setInfo(i)
        if (i.valid) rememberReferralCode(i.code ?? code)
      })
      .catch(() => !cancelled && setFailed(true))
    return () => { cancelled = true }
  }, [code])

  const loading = !!code && !info && !failed
  const valid = !!info?.valid

  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center py-10 text-center">
      <span className="mb-5 flex size-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">
        <BadgePercent className="size-7" aria-hidden />
      </span>
      {loading ? (
        <Loader2 className="size-6 animate-spin text-primary" aria-label={t('checking')} />
      ) : valid ? (
        <>
          <h1 className="text-2xl font-bold tracking-tight">{t('title')}</h1>
          <p className="mt-3 text-muted-foreground">
            {t('body', { name: info?.displayName ?? '', code: info?.code ?? code, percent: Number(info?.discountPercent ?? 0) })}
          </p>
          <p className="mt-4 rounded-xl bg-muted/60 px-4 py-3 font-mono text-lg font-bold tracking-wider">{info?.code ?? code}</p>
          <p className="mt-3 text-sm text-muted-foreground">{t('saved')}</p>
        </>
      ) : (
        <>
          <h1 className="text-2xl font-bold tracking-tight">{t('invalidTitle')}</h1>
          <p className="mt-3 text-muted-foreground">{failed ? t('error') : t('invalidBody')}</p>
        </>
      )}
      {!loading && (
        <Button asChild size="lg" className="mt-8 w-full">
          <Link href="/pricing">{t('cta')}</Link>
        </Button>
      )}
    </div>
  )
}
