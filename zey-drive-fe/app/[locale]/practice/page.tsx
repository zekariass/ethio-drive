"use client"

import { useTranslations } from 'next-intl'
import { ArrowRight, BookOpen, ChevronRight, ClipboardCheck, ClipboardList, Crown, Flag, LifeBuoy, Library, ListChecks, OctagonAlert, Signpost, Smartphone } from 'lucide-react'
import { Link } from '@/i18n/routing'
import { useAuthStore } from '@/lib/store'
import { usePremium } from '@/lib/hooks/use-premium'
import { LicenceSwitcher } from '@/components/layout/licence-switcher'
import { licenceFirst } from '@/lib/licence-first'
import { StoreButtons } from '@/components/common/store-buttons'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

function greetingKey() {
  const h = new Date().getHours()
  return h < 12 ? 'greetingMorning' : h < 18 ? 'greetingAfternoon' : 'greetingEvening'
}

export default function HomePage() {
  const t = useTranslations('home')
  const user = useAuthStore((s) => s.user)
  const { isPremium, expiresAt } = usePremium()
  const firstName = user?.fullName?.split(' ')[0]

  const cards = [
    { href: '/practice/revision', icon: BookOpen, title: t('practiceTitle'), body: t('practiceBody'), tone: 'bg-primary text-primary-foreground', primary: true },
    { href: '/practice/book', icon: Library, title: t('bookTitle'), body: t('bookBody'), tone: 'bg-primary-soft text-primary' },
    { href: '/practice/mock-test/start', icon: ClipboardList, title: t('mockTitle'), body: t('mockBody'), tone: 'bg-highlight-soft text-highlight-soft-foreground' },
    { href: '/practice/traffic-signs', icon: OctagonAlert, title: t('signsTitle'), body: t('signsBody'), tone: 'bg-destructive-soft text-destructive-soft-foreground' },
    { href: '/practice/flags', icon: Flag, title: t('savedTitle'), body: t('savedBody'), tone: 'bg-secondary text-foreground' },
  ]

  // Phones and tablets: the app's home (its QuickActions tiles, colours and order).
  const tiles = [
    { href: '/practice/book', icon: BookOpen, label: t('actionRead'), color: '#047857' },
    { href: '/practice/revision', icon: ListChecks, label: t('actionPractice'), color: '#1D4ED8' },
    { href: '/practice/mock-test/start', icon: ClipboardCheck, label: t('actionMock'), color: '#C2410C' },
    { href: '/practice/traffic-signs', icon: Signpost, label: t('actionSigns'), color: '#6D28D9' },
  ]
  const more = [
    { href: '/practice/flags', icon: Flag, label: t('savedTitle'), hint: t('savedBody') },
    { href: '/contact', icon: LifeBuoy, label: t('help'), hint: null },
  ]

  return (
    <div className="space-y-8 max-lg:flex max-lg:flex-col max-lg:gap-6 max-lg:space-y-0">
      <header className="animate-fade-up">
        <p className="text-sm font-semibold text-muted-foreground">{t(greetingKey())}</p>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">
          {firstName ? t('welcomeName', { name: firstName }) : t('welcome')}
        </h1>
        {/* The sidebar shows it on large screens; on a phone it would be hidden in the menu. */}
        <LicenceSwitcher grid className="mt-4 lg:hidden" />
      </header>

      <section className="lg:hidden">
        <h2 className="mb-3 text-lg font-bold">{t('quickStart')}</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {tiles.map(({ href, icon: Icon, label, color }) => (
            <Link
              key={href}
              href={licenceFirst(href)}
              style={{ backgroundColor: color }}
              className="flex min-h-[76px] items-center gap-2.5 rounded-2xl p-2.5 text-white max-[374px]:flex-col max-[374px]:items-start shadow-card transition-opacity active:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background md:flex-col md:items-start md:gap-3 md:p-4"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/20 md:size-11"><Icon className="size-6" /></span>
              <span className="min-w-0 text-sm font-bold leading-snug md:text-[15px]">{label}</span>
            </Link>
          ))}
        </div>
      </section>

      {!isPremium ? (
        <Link
          href="/pricing"
          className="group flex gap-4 rounded-2xl border border-tip-border bg-highlight-soft p-5 transition-shadow hover:shadow-card items-center max-lg:p-4 animate-fade-up delay-1"
        >
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-highlight text-highlight-foreground">
            <Crown className="size-6" />
          </span>
          <span className="flex-1">
            <span className="block font-bold text-highlight-soft-foreground">{t('upgradeTitle')}</span>
            <span className="mt-0.5 block text-sm text-highlight-soft-foreground/85">{t('upgradeBody')}</span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-highlight-soft-foreground">
            <span className="max-sm:sr-only">{t('upgradeCta')}</span> <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>
      ) : (
        <div className="flex items-center gap-3 rounded-2xl border border-explanation-border bg-primary-soft p-4 text-sm text-primary-soft-foreground animate-fade-up delay-1">
          <Crown className="size-5 shrink-0" />
          <span className="font-semibold">
            {expiresAt ? t('premiumUntil', { date: new Date(expiresAt).toLocaleDateString() }) : t('premiumLifetime')}
          </span>
        </div>
      )}

      <section className="lg:hidden">
        <h2 className="mb-3 text-lg font-bold">{t('more')}</h2>
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-card">
          {more.map(({ href, icon: Icon, label, hint }) => (
            <li key={href}>
              <Link href={href} className="flex min-h-16 items-center gap-3 px-4 py-3 active:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary"><Icon className="size-5" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{label}</span>
                  {hint && <span className="block text-sm text-muted-foreground">{hint}</span>}
                </span>
                <ChevronRight className="size-5 shrink-0 text-subtle-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="hidden gap-4 sm:grid-cols-2 lg:grid xl:grid-cols-3">
        {cards.map(({ href, icon: Icon, title, body, tone, primary }, i) => (
          <Link
            key={href}
            href={href}
            className={cn(
              'group relative flex min-h-36 flex-col rounded-2xl border border-border bg-card p-5 shadow-card transition-[box-shadow,transform] hover:-translate-y-0.5 hover:shadow-raised animate-fade-up',
              `delay-${Math.min(i + 1, 5)}`,
              primary && 'sm:row-span-1'
            )}
          >
            <span className={cn('flex size-12 items-center justify-center rounded-2xl', tone)}>
              <Icon className="size-6" />
            </span>
            <span className="mt-4 text-lg font-bold">{title}</span>
            <span className="mt-1 text-sm text-muted-foreground">{body}</span>
            <ArrowRight className="absolute right-5 top-5 size-5 text-subtle-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
          </Link>
        ))}
      </section>

      <section className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-5 sm:flex-row sm:items-center sm:p-6">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary">
          <Smartphone className="size-6" />
        </span>
        <div className="flex-1">
          <p className="font-bold">{t('appTitle')}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">{t('appBody')}</p>
        </div>
        <StoreButtons size="sm" />
      </section>

      <div className="flex justify-center pt-2 max-lg:hidden">
        <Button asChild variant="link"><Link href="/contact">{t('help')}</Link></Button>
      </div>
    </div>
  )
}
