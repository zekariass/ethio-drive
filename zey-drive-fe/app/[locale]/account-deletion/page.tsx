import { getTranslations, setRequestLocale } from 'next-intl/server'
import { CheckCircle2, Info, LifeBuoy, Mail, Smartphone, Trash2, UserRound } from 'lucide-react'
import { Link } from '@/i18n/routing'
import { APP_LINKS } from '@/lib/config/app-links'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

export default async function AccountDeletionPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('accountDeletionPage')

  const steps = [t('step1'), t('step2'), t('step3'), t('step4')]
  const deletedItems = [t('deletedAccount'), t('deletedProgress'), t('deletedPreferences')]
  const mailto = `mailto:${APP_LINKS.supportEmail}?subject=${encodeURIComponent(t('emailSubject'))}`

  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-10 sm:px-6 sm:py-14">
      <header className="animate-fade-up text-center">
        <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-destructive-soft text-destructive-soft-foreground">
          <Trash2 className="size-6" aria-hidden />
        </span>
        <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-[2.5rem] sm:leading-tight">{t('title')}</h1>
        <p className="mx-auto mt-3 max-w-xl text-base text-muted-foreground sm:text-lg">{t('intro')}</p>
      </header>

      <div className="mt-10 space-y-5">
        <section className="animate-fade-up delay-1 rounded-3xl border border-border bg-card p-6 text-card-foreground shadow-card sm:p-8">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <UserRound className="size-5" aria-hidden />
            </span>
            <h2 className="text-xl font-bold">{t('registeredTitle')}</h2>
          </div>
          <p className="mt-4 text-muted-foreground">{t('registeredBody')}</p>
          <ol className="mt-5 space-y-3">
            {steps.map((step, i) => (
              <li key={step} className="flex items-start gap-3">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                  {i + 1}
                </span>
                <span className="pt-0.5">{step}</span>
              </li>
            ))}
          </ol>
          <Button asChild size="lg" className="mt-6 w-full sm:w-auto">
            <Link href="/profile">{t('openProfile')}</Link>
          </Button>
        </section>

        <section className="animate-fade-up delay-2 rounded-3xl border border-border bg-card p-6 text-card-foreground shadow-card sm:p-8">
          <h2 className="text-xl font-bold">{t('whatDeletedTitle')}</h2>
          <ul className="mt-4 space-y-2.5">
            {deletedItems.map((item) => (
              <li key={item} className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <Alert variant="warning" className="mt-5">
            <Info />
            <AlertDescription>{t('retentionNote')}</AlertDescription>
          </Alert>
        </section>

        <section className="animate-fade-up delay-3 rounded-3xl border border-border bg-card p-6 text-card-foreground shadow-card sm:p-8">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-highlight-soft text-highlight-soft-foreground">
              <Smartphone className="size-5" aria-hidden />
            </span>
            <h2 className="text-xl font-bold">{t('guestTitle')}</h2>
          </div>
          <p className="mt-4 text-muted-foreground">{t('guestBody1')}</p>
          <p className="mt-3 text-muted-foreground">{t('guestBody2')}</p>
        </section>

        <section className="animate-fade-up delay-4 rounded-3xl border border-border bg-card p-6 text-card-foreground shadow-card sm:p-8">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <LifeBuoy className="size-5" aria-hidden />
            </span>
            <h2 className="text-xl font-bold">{t('helpTitle')}</h2>
          </div>
          <p className="mt-4 text-muted-foreground">{t('helpBody')}</p>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg">
              <a href={mailto}>
                <Mail />
                <span className="truncate">{APP_LINKS.supportEmail}</span>
              </a>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/contact">{t('contactForm')}</Link>
            </Button>
          </div>
        </section>
      </div>

      <p className="mt-10 text-center text-sm text-muted-foreground">
        {t.rich('privacyNote', {
          link: (chunks) => <Link href="/privacy" className="font-semibold text-primary underline-offset-4 hover:underline">{chunks}</Link>,
        })}
      </p>
    </div>
  )
}
