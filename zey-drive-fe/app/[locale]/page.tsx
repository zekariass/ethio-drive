import { getTranslations, setRequestLocale } from 'next-intl/server'
import {
  ArrowRight, BookOpenText, CheckCircle2, ClipboardCheck, Languages, ListChecks,
  OctagonAlert, Smartphone, Sparkles, WifiOff,
} from 'lucide-react'
import { Link } from '@/i18n/routing'
import { PublicFooter, PublicHeader } from '@/components/layout/public-shell'
import { HeroPreview } from '@/components/landing/hero-preview'
import { PricingTeaser } from '@/components/landing/pricing-teaser'
import { StoreButtons } from '@/components/common/store-buttons'
import { Button } from '@/components/ui/button'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'

export default async function LandingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('landing')

  const steps = [
    { icon: BookOpenText, title: t('step1Title'), body: t('step1Body') },
    { icon: ListChecks, title: t('step2Title'), body: t('step2Body') },
    { icon: ClipboardCheck, title: t('step3Title'), body: t('step3Body') },
  ]

  const features = [
    { icon: BookOpenText, title: t('featureReadingTitle'), body: t('featureReadingBody'), tone: 'bg-primary-soft text-primary' },
    { icon: ListChecks, title: t('featureBankTitle'), body: t('featureBankBody'), tone: 'bg-highlight-soft text-highlight-soft-foreground' },
    { icon: ClipboardCheck, title: t('featureMockTitle'), body: t('featureMockBody'), tone: 'bg-primary-soft text-primary' },
    { icon: WifiOff, title: t('featureOfflineTitle'), body: t('featureOfflineBody'), tone: 'bg-highlight-soft text-highlight-soft-foreground' },
    { icon: OctagonAlert, title: t('featureSignsTitle'), body: t('featureSignsBody'), tone: 'bg-destructive-soft text-destructive-soft-foreground' },
    { icon: Languages, title: t('featureLanguagesTitle'), body: t('featureLanguagesBody'), tone: 'bg-secondary text-foreground' },
  ]

  const faqKeys = ['free', 'manual', 'languages', 'offline', 'payment', 'devices'] as const

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <PublicHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px] bg-gradient-to-b from-primary-soft/70 to-transparent" />
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-16 pt-12 sm:px-6 md:pt-20 lg:grid-cols-[1.1fr_1fr] lg:pb-24">
            <div className="animate-fade-up">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-card px-3 py-1 text-xs font-bold text-primary">
                <Sparkles className="size-3.5" /> {t('eyebrow')}
              </span>
              <h1 className="mt-5 text-[2.25rem] font-bold leading-[1.25] sm:text-5xl sm:leading-[1.2]">
                {t('heroTitle')}
              </h1>
              <p className="mt-5 max-w-xl text-lg text-muted-foreground">{t('heroSubtitle')}</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Button asChild size="xl">
                  <Link href="/register">{t('ctaPrimary')} <ArrowRight /></Link>
                </Button>
                <Button asChild size="xl" variant="outline">
                  <Link href="/login">{t('ctaSecondary')}</Link>
                </Button>
              </div>
              <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-muted-foreground">
                {[t('trust1'), t('trust2'), t('trust3')].map((item) => (
                  <li key={item} className="flex items-center gap-1.5">
                    <CheckCircle2 className="size-4 text-primary" /> {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="animate-fade-up delay-2">
              <HeroPreview />
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="scroll-mt-20 border-y border-border bg-card">
          <div className="mx-auto max-w-6xl px-5 py-16 sm:px-6 lg:py-20">
            <SectionHeading eyebrow={t('howEyebrow')} title={t('howTitle')} subtitle={t('howSubtitle')} />
            <ol className="mt-12 grid gap-6 md:grid-cols-3">
              {steps.map(({ icon: Icon, title, body }, i) => (
                <li key={title} className="relative rounded-2xl border border-border bg-background p-6">
                  <span className="absolute right-5 top-5 text-4xl font-bold text-primary/15">{i + 1}</span>
                  <span className="flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
                    <Icon className="size-6" />
                  </span>
                  <h3 className="mt-5 text-lg font-bold">{title}</h3>
                  <p className="mt-2 text-muted-foreground">{body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="scroll-mt-20">
          <div className="mx-auto max-w-6xl px-5 py-16 sm:px-6 lg:py-24">
            <SectionHeading eyebrow={t('featuresEyebrow')} title={t('featuresTitle')} subtitle={t('featuresSubtitle')} />
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {features.map(({ icon: Icon, title, body, tone }) => (
                <div key={title} className="rounded-2xl border border-border bg-card p-6 shadow-card transition-shadow hover:shadow-raised">
                  <span className={`flex size-11 items-center justify-center rounded-xl ${tone}`}>
                    <Icon className="size-5" />
                  </span>
                  <h3 className="mt-4 text-lg font-bold">{title}</h3>
                  <p className="mt-2 text-muted-foreground">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing teaser */}
        <section className="border-y border-border bg-card">
          <div className="mx-auto max-w-6xl px-5 py-16 sm:px-6 lg:py-20">
            <SectionHeading eyebrow={t('pricingEyebrow')} title={t('pricingTitle')} subtitle={t('pricingSubtitle')} />
            <div className="mt-12">
              <PricingTeaser />
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-20">
          <div className="mx-auto max-w-3xl px-5 py-16 sm:px-6 lg:py-24">
            <SectionHeading eyebrow={t('faqEyebrow')} title={t('faqTitle')} />
            <Accordion type="single" collapsible className="mt-10 rounded-2xl border border-border bg-card px-5 sm:px-6">
              {faqKeys.map((key) => (
                <AccordionItem key={key} value={key}>
                  <AccordionTrigger>{t(`faq.${key}.q`)}</AccordionTrigger>
                  <AccordionContent>{t(`faq.${key}.a`)}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>

        {/* App download CTA */}
        <section className="px-5 pb-16 sm:px-6 lg:pb-24">
          <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-primary px-6 py-12 text-primary-foreground sm:px-12 lg:py-16">
            <div className="pointer-events-none absolute -right-20 -top-20 size-72 rounded-full bg-highlight/25 blur-3xl" />
            <div className="relative grid items-center gap-8 lg:grid-cols-[1.4fr_1fr]">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold">
                  <Smartphone className="size-3.5" /> {t('appEyebrow')}
                </span>
                <h2 className="mt-4 text-2xl font-bold sm:text-3xl">{t('appTitle')}</h2>
                <p className="mt-3 max-w-xl opacity-90">{t('appBody')}</p>
              </div>
              <StoreButtons className="lg:justify-end [&_a]:bg-white [&_a]:text-slate-900" />
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  )
}

function SectionHeading({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-sm font-bold text-primary">{eyebrow}</p>
      <h2 className="mt-2 text-2xl font-bold sm:text-3xl">{title}</h2>
      {subtitle && <p className="mt-3 text-muted-foreground sm:text-lg">{subtitle}</p>}
    </div>
  )
}
