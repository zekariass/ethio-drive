import { useTranslations } from 'next-intl'
import { CheckCircle2, Flame, WifiOff } from 'lucide-react'
import { AnswerOption } from '@/components/learning/answer-option'

/** Static, illustrative question card for the landing hero (no API). */
export function HeroPreview() {
  const t = useTranslations('landing.preview')
  return (
    <div className="relative mx-auto w-full max-w-md">
      <div className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-gradient-to-br from-primary/15 via-transparent to-highlight/15 blur-2xl" />
      <div className="rounded-3xl border border-border bg-card p-5 shadow-raised sm:p-6">
        <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
          <span className="rounded-full bg-primary-soft px-2.5 py-1 text-primary-soft-foreground">{t('topic')}</span>
          <span>{t('counter')}</span>
        </div>
        <div className="mt-4 flex items-start gap-4">
          <div className="flex size-16 shrink-0 items-center justify-center" aria-hidden>
            <svg viewBox="0 0 64 64" className="size-16">
              <path d="M32 4 60 56H4Z" fill="#FFFFFF" stroke="#DC2626" strokeWidth="6" strokeLinejoin="round" />
              <path d="M24 46h16M28 38h8M30 28h4" stroke="#0F172A" strokeWidth="3" strokeLinecap="round" />
            </svg>
          </div>
          <p className="text-base font-bold leading-relaxed">{t('question')}</p>
        </div>
        <div className="mt-5 space-y-2.5">
          <AnswerOption index={0} label={t('a')} state="idle" disabled />
          <AnswerOption index={1} label={t('b')} state="correct" disabled />
          <AnswerOption index={2} label={t('c')} state="idle" disabled />
        </div>
        <div className="mt-4 flex items-start gap-2 rounded-2xl bg-success-soft p-3 text-sm text-success-soft-foreground">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
          <p>{t('explanation')}</p>
        </div>
      </div>
      <div className="absolute -left-4 top-24 hidden items-center gap-2 rounded-2xl border border-border bg-card px-3 py-2 text-sm font-bold shadow-card sm:flex">
        <Flame className="size-4 text-highlight" /> {t('streak')}
      </div>
      <div className="absolute -right-4 bottom-20 hidden items-center gap-2 rounded-2xl border border-border bg-card px-3 py-2 text-sm font-bold shadow-card sm:flex">
        <WifiOff className="size-4 text-primary" /> {t('offline')}
      </div>
    </div>
  )
}
