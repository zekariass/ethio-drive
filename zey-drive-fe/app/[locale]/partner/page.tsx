"use client"

import { useEffect, useState, useSyncExternalStore } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { BadgePercent, Check, Clock, Copy, Loader2, PauseCircle, Users, Wallet, XCircle } from 'lucide-react'
import { Link } from '@/i18n/routing'
import { useAuthStore } from '@/lib/store'
import { useMounted } from '@/lib/hooks/use-mounted'
import { formatBirr } from '@/lib/billing/money'
import {
  applyAsPartner, fetchMyPartner, normaliseCode, updateMyPartner,
  type PartnerApplication, type PartnerMe, type PartnerType,
} from '@/lib/api/referrals'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

const TYPES: PartnerType[] = ['instructor', 'school', 'influencer', 'other']

const errorCode = (e: unknown) =>
  (e as { response?: { status?: number; data?: { error?: { code?: string; message?: string } } } })?.response

/**
 * Referral partners (instructors, schools, creators…): apply, then once approved share a code and see earnings.
 * Signed-out visitors see what it is and a sign-in button.
 */
export default function PartnerPage() {
  const t = useTranslations('partnerPage')
  const mounted = useMounted()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const [me, setMe] = useState<PartnerMe | null>(null)
  const [failed, setFailed] = useState(false)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    if (!mounted || !isAuthenticated) return
    let cancelled = false
    fetchMyPartner()
      .then((m) => !cancelled && setMe(m))
      .catch(() => !cancelled && setFailed(true))
    return () => { cancelled = true }
  }, [mounted, isAuthenticated, reload])

  const partner = me?.partner ?? null

  return (
    <div className="mx-auto w-full max-w-3xl py-2">
      <header className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{t('title')}</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">{t('intro')}</p>
      </header>

      {!mounted ? null : !isAuthenticated ? (
        <div className="rounded-2xl border border-border p-5">
          <Benefits />
          <Button asChild size="lg" className="mt-5 w-full sm:w-auto"><Link href="/login?next=/partner">{t('signIn')}</Link></Button>
        </div>
      ) : failed ? (
        <Alert variant="destructive"><AlertDescription>{t('loadError')}</AlertDescription></Alert>
      ) : !me ? (
        <div className="flex justify-center py-10"><Loader2 className="size-6 animate-spin text-primary" /></div>
      ) : !partner || partner.status === 'rejected' ? (
        <>
          {partner?.status === 'rejected' && (
            <StatusCard icon={<XCircle className="size-5 text-destructive" />} title={t('rejected.title')} body={t('rejected.body')} />
          )}
          <div className="rounded-2xl border border-border p-5">
            <Benefits />
            <ApplyForm onDone={(m) => setMe(m)} previous={partner ?? undefined} />
          </div>
        </>
      ) : partner.status === 'pending' ? (
        <StatusCard icon={<Clock className="size-5 text-highlight" />} title={t('pending.title')} body={t('pending.body', { code: partner.code })} />
      ) : (
        <>
          {partner.status === 'suspended' && (
            <StatusCard icon={<PauseCircle className="size-5 text-highlight" />} title={t('suspended.title')} body={t('suspended.body', { code: partner.code })} />
          )}
          <Dashboard me={me} onSaved={(m) => setMe(m)} onRetry={() => setReload((n) => n + 1)} />
        </>
      )}
    </div>
  )
}

function Benefits() {
  const t = useTranslations('partnerPage')
  return (
    <ul className="mb-5 space-y-2 text-sm">
      {(['one', 'two', 'three'] as const).map((k) => (
        <li key={k} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-success" />{t(`benefits.${k}`)}</li>
      ))}
    </ul>
  )
}

function StatusCard({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <div className="mb-4 flex items-start gap-3 rounded-2xl border border-border p-4">
      <span className="mt-0.5">{icon}</span>
      <div>
        <p className="font-bold">{title}</p>
        <p className="text-sm text-muted-foreground">{body}</p>
      </div>
    </div>
  )
}

function ApplyForm({ onDone, previous }: { onDone: (m: PartnerMe) => void; previous?: PartnerMe['partner'] }) {
  const t = useTranslations('partnerPage')
  const [form, setForm] = useState<PartnerApplication>({
    displayName: previous?.displayName ?? '',
    partnerType: previous?.partnerType ?? 'instructor',
    phone: previous?.phone ?? '',
    email: previous?.email ?? '',
    socialLink: previous?.socialLink ?? '',
    note: previous?.applicationNote ?? '',
    preferredCode: '',
    payoutDetails: previous?.payoutDetails ?? '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const set = (k: keyof PartnerApplication) => (v: string) => { setForm((f) => ({ ...f, [k]: v })); setErrors((e) => ({ ...e, [k]: '' })) }

  const submit = async () => {
    const e: Record<string, string> = {}
    if (!form.displayName.trim()) e.displayName = t('form.required', { field: t('form.displayName') })
    if (!form.phone.trim()) e.phone = t('form.required', { field: t('form.phone') })
    const code = normaliseCode(form.preferredCode ?? '')
    if (form.preferredCode?.trim() && (code.length < 3 || code.length > 20)) e.preferredCode = t('form.codeInvalid')
    setErrors(e)
    if (Object.values(e).some(Boolean)) return
    setBusy(true)
    setError(null)
    try {
      const trimmed = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]))
      const body = { ...trimmed, preferredCode: code || undefined } as PartnerApplication
      onDone(await applyAsPartner(body))
    } catch (err) {
      const res = errorCode(err)
      const msg = res?.data?.error?.message ?? ''
      if (res?.status === 409 && /code/i.test(msg)) setErrors({ preferredCode: t('form.codeTaken') })
      else if (res?.status === 400 && /account/i.test(msg)) setError(t('form.guest'))
      else if (res?.status === 400 && /code/i.test(msg)) setErrors({ preferredCode: t('form.codeInvalid') })
      else setError(t('form.error'))
    } finally {
      setBusy(false)
    }
  }

  const field = (k: 'displayName' | 'phone' | 'email' | 'socialLink' | 'preferredCode' | 'payoutDetails', opts: { required?: boolean; hint?: string; inputMode?: 'tel' | 'email' | 'url' } = {}) => (
    <div className="space-y-1.5">
      <Label htmlFor={`zd-partner-${k}`}>{t(`form.${k}`)}{opts.required && <span className="text-destructive"> *</span>}</Label>
      <Input
        id={`zd-partner-${k}`}
        value={form[k] ?? ''}
        onChange={(e) => set(k)(k === 'preferredCode' ? e.target.value.toUpperCase() : e.target.value)}
        inputMode={opts.inputMode}
        maxLength={k === 'preferredCode' ? 24 : k === 'socialLink' ? 500 : 120}
        aria-invalid={!!errors[k]}
        disabled={busy}
      />
      {errors[k] ? <p className="text-xs text-destructive">{errors[k]}</p> : opts.hint && <p className="text-xs text-muted-foreground">{opts.hint}</p>}
    </div>
  )

  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void submit() }} noValidate>
      {field('displayName', { required: true, hint: t('form.displayNameHint') })}
      <div className="space-y-1.5">
        <p className="text-sm font-medium">{t('form.partnerType')}</p>
        <div role="radiogroup" aria-label={t('form.partnerType')} className="flex flex-wrap gap-2">
          {TYPES.map((type) => (
            <button
              key={type}
              type="button"
              role="radio"
              aria-checked={form.partnerType === type}
              disabled={busy}
              onClick={() => setForm((f) => ({ ...f, partnerType: type }))}
              className={cn(
                'rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                form.partnerType === type ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background hover:border-primary',
              )}
            >
              {t(`types.${type}`)}
            </button>
          ))}
        </div>
      </div>
      {field('phone', { required: true, inputMode: 'tel' })}
      {field('email', { inputMode: 'email' })}
      {field('socialLink', { inputMode: 'url' })}
      <div className="space-y-1.5">
        <Label htmlFor="zd-partner-note">{t('form.note')}</Label>
        <Textarea id="zd-partner-note" value={form.note ?? ''} maxLength={2000} onChange={(e) => set('note')(e.target.value)} disabled={busy} />
      </div>
      {field('preferredCode', { hint: t('form.preferredCodeHint') })}
      {field('payoutDetails', { hint: t('form.payoutHint') })}
      {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
      <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={busy}>
        {busy && <Loader2 className="animate-spin" />}{t('form.submit')}
      </Button>
    </form>
  )
}

const noSubscribe = () => () => {}
const clipboardAvailable = () => !!navigator.clipboard?.writeText

function CopyRow({ label, value }: { label: string; value: string }) {
  const t = useTranslations('partnerPage')
  const [copied, setCopied] = useState(false)
  const supported = useSyncExternalStore(noSubscribe, clipboardAvailable, () => false)
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(timer)
  }, [copied])
  return (
    <div className="space-y-1">
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <div className="flex items-center gap-2 rounded-xl bg-muted/60 p-2 ps-3">
        <span className="min-w-0 flex-1 select-all break-all font-mono text-sm font-bold">{value}</span>
        {supported && (
          <Button type="button" size="sm" variant="outline" onClick={() => navigator.clipboard.writeText(value).then(() => setCopied(true)).catch(() => {})}>
            {copied ? <Check className="text-success" /> : <Copy />}
            <span aria-live="polite">{copied ? t('copied') : t('copy')}</span>
          </Button>
        )}
      </div>
    </div>
  )
}

function Dashboard({ me, onSaved, onRetry }: { me: PartnerMe; onSaved: (m: PartnerMe) => void; onRetry: () => void }) {
  const t = useTranslations('partnerPage')
  const locale = useLocale()
  const p = me.partner!
  const stats = me.stats ?? { students: 0, owedMinor: 0, paidMinor: 0, owedCount: 0, paidCount: 0 }
  const shareLink = typeof window === 'undefined' ? `/r/${p.code}` : `${window.location.origin}/r/${p.code}`

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-border p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <CopyRow label={t('yourCode')} value={p.code} />
          <CopyRow label={t('shareLink')} value={shareLink} />
        </div>
        <p className="mt-4 flex items-start gap-2 text-sm text-muted-foreground">
          <BadgePercent className="mt-0.5 size-4 shrink-0 text-primary" />
          {t('terms', { discount: Number(p.discountPercent), commission: Number(p.commissionPercent) })}
        </p>
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        <StatTile icon={<Users className="size-4" />} label={t('students')} value={String(stats.students)} />
        <StatTile icon={<Clock className="size-4" />} label={t('owed')} value={formatBirr(stats.owedMinor, locale)} />
        <StatTile icon={<Wallet className="size-4" />} label={t('paid')} value={formatBirr(stats.paidMinor, locale)} />
      </section>

      <section className="rounded-2xl border border-border p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-bold">{t('history')}</h2>
          <Button size="sm" variant="ghost" onClick={onRetry}>{t('refresh')}</Button>
        </div>
        {me.commissions.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('none')}</p>
        ) : (
          <ul className="divide-y divide-border">
            {me.commissions.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <span className="text-muted-foreground">{new Date(c.createdAt).toLocaleDateString(locale)}</span>
                <span className="font-semibold">{formatBirr(c.commissionMinor, locale)}</span>
                <span className={cn('rounded-full px-2 py-0.5 text-xs font-semibold',
                  c.status === 'paid' ? 'bg-success-soft text-success-soft-foreground'
                    : c.status === 'owed' ? 'bg-highlight-soft text-highlight-soft-foreground' : 'bg-muted text-muted-foreground')}>
                  {t(`status.${c.status}`)}
                </span>
                {c.payoutReference && <span className="w-full text-xs text-muted-foreground">{t('payoutRef', { ref: c.payoutReference })}</span>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <DetailsForm me={me} onSaved={onSaved} />
    </div>
  )
}

function StatTile({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border p-4">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">{icon}{label}</p>
      <p className="mt-1 text-xl font-bold tabular-nums">{value}</p>
    </div>
  )
}

function DetailsForm({ me, onSaved }: { me: PartnerMe; onSaved: (m: PartnerMe) => void }) {
  const t = useTranslations('partnerPage')
  const p = me.partner!
  const [values, setValues] = useState({ phone: p.phone ?? '', email: p.email ?? '', socialLink: p.socialLink ?? '', payoutDetails: p.payoutDetails ?? '' })
  const [state, setState] = useState<'idle' | 'busy' | 'saved' | 'error'>('idle')

  const save = async () => {
    setState('busy')
    try {
      onSaved(await updateMyPartner(values))
      setState('saved')
    } catch {
      setState('error')
    }
  }

  return (
    <section className="rounded-2xl border border-border p-5">
      <h2 className="mb-3 font-bold">{t('details')}</h2>
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); void save() }} noValidate>
        {(['phone', 'email', 'socialLink', 'payoutDetails'] as const).map((k) => (
          <div key={k} className={cn('space-y-1.5', k === 'payoutDetails' && 'sm:col-span-2')}>
            <Label htmlFor={`zd-partner-edit-${k}`}>{t(`form.${k}`)}</Label>
            <Input
              id={`zd-partner-edit-${k}`}
              value={values[k]}
              onChange={(e) => { setValues((v) => ({ ...v, [k]: e.target.value })); setState('idle') }}
              maxLength={k === 'socialLink' ? 500 : k === 'payoutDetails' ? 1000 : 120}
              disabled={state === 'busy'}
            />
            {k === 'payoutDetails' && <p className="text-xs text-muted-foreground">{t('form.payoutHint')}</p>}
          </div>
        ))}
        <div className="flex items-center gap-3 sm:col-span-2">
          <Button type="submit" disabled={state === 'busy'}>{state === 'busy' && <Loader2 className="animate-spin" />}{t('save')}</Button>
          {state === 'saved' && <span className="text-sm text-success" aria-live="polite">{t('saved')}</span>}
          {state === 'error' && <span className="text-sm text-destructive" aria-live="polite">{t('form.error')}</span>}
        </div>
      </form>
    </section>
  )
}
