"use client"

import { useEffect, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import {
  CalendarDays, Car, ChevronRight, Flag, LogOut, Mail, MapPin, MessageSquare, MessageSquareWarning, Settings, ShieldCheck, Trophy,
  type LucideIcon,
} from 'lucide-react'
import { Link, useRouter } from '@/i18n/routing'
import { useAuthStore, useUserStore, useJurisdictionLanguageStore } from '@/lib/store'
import { learnApi, type TopicProgress } from '@/lib/api/learn'
import { useLicenceCategories } from '@/lib/hooks/use-licence-categories'
import { SubscriptionManagement } from '@/components/profile/subscription-management'
import { StudyLanguagesCard } from '@/components/profile/study-languages-card'
import { ProgressRing } from '@/components/common/progress-ring'
import { EmptyState } from '@/components/common/state-views'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'

/** A learner who signed up by phone may have neither a name nor an email. */
function getInitials(name?: string | null, email?: string | null): string {
  const source = name?.trim() || email || '?'
  return source.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase() || '?'
}

export default function ProfilePage() {
  const t = useTranslations('profilePage')
  const tc = useTranslations('common')
  const locale = useLocale()
  const router = useRouter()
  const { user, isAuthenticated, logout } = useAuthStore()
  const { jurisdictions, fetchJurisdictions, isLoading: jurisdictionsLoading } = useUserStore()
  const [progress, setProgress] = useState<TopicProgress[] | null>(null)
  const { fetchJurisdictionLanguages } = useJurisdictionLanguageStore()
  const { selected: licenceCategory } = useLicenceCategories()

  const [logoutOpen, setLogoutOpen] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  const activeJurisdictionId = user?.activeJurisdictionId

  useEffect(() => {
    if (!isAuthenticated) { router.push('/login'); return }
    fetchJurisdictions().catch(() => undefined)
    learnApi.progress().then(setProgress).catch(() => setProgress([]))
    if (activeJurisdictionId) fetchJurisdictionLanguages(activeJurisdictionId).catch(() => undefined)
  }, [isAuthenticated, router, activeJurisdictionId, fetchJurisdictionLanguages, fetchJurisdictions])

  // Refresh the user (plan, languages) once when the page opens
  useEffect(() => {
    const auth = useAuthStore.getState()
    if (auth.isAuthenticated && auth.user) auth.refreshUser().catch(() => undefined)
  }, [])

  if (!isAuthenticated || !user) return null

  const handleLogout = async () => {
    setIsLoggingOut(true)
    await logout()
    router.push('/')
  }

  const totalQuestions = (progress ?? []).reduce((s, p) => s + (p.total || 0), 0)
  const completedQuestions = (progress ?? []).reduce((s, p) => s + Math.min(p.answered || 0, p.total || 0), 0)
  const overallProgress = totalQuestions > 0 ? Math.round((completedQuestions / totalQuestions) * 100) : 0

  const activeJurisdictionName =
    user.activeJurisdiction?.name ?? jurisdictions.find((j) => j.isActive)?.jurisdictionName
  const memberSince = user.createdAt
    ? new Date(user.createdAt).toLocaleDateString(locale, { month: 'long', year: 'numeric' })
    : null

  const links: { href: string; icon: LucideIcon; label: string; hint: string }[] = [
    { href: '/profile/settings', icon: Settings, label: t('settingsLink'), hint: t('settingsLinkHint') },
    { href: '/profile/jurisdictions', icon: MapPin, label: t('manageJurisdictions'), hint: t('jurisdictionsLinkHint') },
    { href: '/practice/flags', icon: Flag, label: t('flaggedLink'), hint: t('flaggedLinkHint') },
    { href: '/leaderboard', icon: Trophy, label: t('leaderboardLink'), hint: t('leaderboardLinkHint') },
    { href: '/contact', icon: MessageSquare, label: t('contactLink'), hint: t('contactLinkHint') },
    { href: '/report', icon: MessageSquareWarning, label: t('reportLink'), hint: t('reportLinkHint') },
  ]

  const renderStats = () => {
    if (progress === null) {
      return (
        <div className="flex items-center gap-4">
          <Skeleton className="size-20 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-3 w-1/3" />
          </div>
        </div>
      )
    }
    if (totalQuestions === 0) {
      return (
        <EmptyState
          title={t('noProgressTitle')}
          description={t('noProgressBody')}
          action={<Button asChild size="sm"><Link href="/practice">{t('startPracticing')}</Link></Button>}
          className="py-8"
        />
      )
    }
    return (
      <div className="flex items-center gap-5">
        <ProgressRing value={overallProgress} size={84} stroke={9}>
          <span className="text-base font-extrabold">{overallProgress}%</span>
        </ProgressRing>
        <div className="min-w-0">
          <p className="text-2xl font-bold tabular-nums max-sm:text-lg">{t('questionsProgress', { completed: completedQuestions, total: totalQuestions })}</p>
          <p className="text-sm text-muted-foreground">{t('progressHint')}</p>
          <Button asChild variant="link" className="mt-1 max-sm:px-0">
            <Link href="/practice">{t('continuePracticing')}<ChevronRight /></Link>
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-10 max-lg:flex max-lg:flex-col max-lg:gap-5 max-lg:space-y-0">
      <h1 className="sr-only">{t('title')}</h1>

      <section className="rounded-3xl border border-border bg-card p-5 shadow-card animate-fade-up sm:p-7">
        <div className="flex items-start gap-4 sm:gap-5">
          <span
            className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-primary text-xl font-bold text-primary-foreground sm:size-20 sm:text-2xl"
            aria-hidden
          >
            {getInitials(user.fullName, user.email)}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-xl font-bold sm:text-2xl">{user.fullName || t('defaultName')}</h2>
            {user.email && (
              <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                <Mail className="size-4 shrink-0" />
                <span className="truncate">{user.email}</span>
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {user.emailVerified && <Badge variant="success"><ShieldCheck />{t('emailVerified')}</Badge>}
              {memberSince && <Badge variant="outline" className="max-lg:whitespace-normal"><CalendarDays />{t('memberSince', { date: memberSince })}</Badge>}
            </div>
          </div>
        </div>

        <dl className="mt-5 grid gap-3 border-t border-border pt-5 sm:grid-cols-2">
          <div className="flex items-center gap-3 rounded-2xl bg-muted/60 p-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-card text-primary"><MapPin className="size-5" /></span>
            <div className="min-w-0">
              <dt className="text-xs font-semibold text-muted-foreground">{t('activeJurisdiction')}</dt>
              <dd className="truncate font-semibold">{activeJurisdictionName ?? t('notSet')}</dd>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-2xl bg-muted/60 p-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-card text-primary"><Car className="size-5" /></span>
            <div className="min-w-0">
              <dt className="text-xs font-semibold text-muted-foreground">{t('licenceCategory')}</dt>
              <dd className="truncate font-semibold">{licenceCategory?.name ?? t('notSet')}</dd>
            </div>
          </div>
        </dl>
      </section>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="animate-fade-up delay-1">
          <SubscriptionManagement />
        </div>

        <section className="rounded-2xl border border-border bg-card p-5 shadow-card animate-fade-up delay-1 sm:p-6">
          <h2 className="mb-4 font-bold">{t('progress')}</h2>
          {renderStats()}
        </section>
      </div>

      <section className="rounded-2xl border border-border bg-card p-5 shadow-card animate-fade-up delay-2 sm:p-6 max-lg:order-3">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-bold">{t('yourJurisdictions')}</h2>
          {!jurisdictionsLoading && jurisdictions.length > 0 && (
            <Badge variant="outline">{t('jurisdictionCount', { count: jurisdictions.length })}</Badge>
          )}
        </div>
        {jurisdictionsLoading && jurisdictions.length === 0 ? (
          <div className="space-y-2">
            <Skeleton className="h-14 w-full rounded-xl" />
            <Skeleton className="h-14 w-full rounded-xl" />
          </div>
        ) : jurisdictions.length === 0 ? (
          <EmptyState icon={MapPin} title={t('noJurisdictions')} className="py-8" />
        ) : (
          <ul className="space-y-2">
            {jurisdictions.map((j) => (
              <li
                key={j.id}
                className={j.isActive
                  ? 'flex items-center justify-between gap-3 rounded-xl border border-primary/40 bg-primary-soft px-4 py-3'
                  : 'flex items-center justify-between gap-3 rounded-xl border border-border px-4 py-3'}
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold">{j.jurisdictionName}</p>
                  <p className="text-xs text-muted-foreground">{j.countryName}</p>
                </div>
                {j.isActive && <Badge variant="default">{t('primary')}</Badge>}
              </li>
            ))}
          </ul>
        )}
        <Button asChild variant="outline" className="mt-4 w-full sm:w-auto">
          <Link href="/profile/jurisdictions"><MapPin />{t('manageJurisdictions')}</Link>
        </Button>
      </section>

      <div className="animate-fade-up delay-3 max-lg:order-2">
        <StudyLanguagesCard />
      </div>

      <nav className="overflow-hidden rounded-2xl border border-border bg-card shadow-card animate-fade-up delay-4 max-lg:order-1" aria-label={t('quickLinks')}>
        <ul className="divide-y divide-border">
          {links.map(({ href, icon: Icon, label, hint }) => (
            <li key={href}>
              <Link
                href={href}
                className="flex min-h-16 items-center gap-3 px-5 py-3 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                  <Icon className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{label}</span>
                  <span className="block truncate text-sm text-muted-foreground">{hint}</span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-subtle-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <Button
        variant="outline"
        size="lg"
        onClick={() => setLogoutOpen(true)}
        className="w-full text-destructive hover:bg-destructive-soft hover:text-destructive max-lg:order-4 lg:w-auto"
      >
        <LogOut />
        {t('logout')}
      </Button>

      <Dialog open={logoutOpen} onOpenChange={setLogoutOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <span className="mb-2 flex size-11 items-center justify-center rounded-xl bg-destructive-soft text-destructive">
              <LogOut className="size-5" />
            </span>
            <DialogTitle>{t('logoutTitle')}</DialogTitle>
            <DialogDescription>{t('logoutBody')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLogoutOpen(false)}>{tc('cancel')}</Button>
            <Button variant="destructive" onClick={handleLogout} disabled={isLoggingOut}>{t('logout')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
