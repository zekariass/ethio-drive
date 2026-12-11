"use client"

import { useEffect, useTransition } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { useTheme } from 'next-themes'
import { ArrowLeft, Bell, BookOpen, Globe, Monitor, Moon, Palette, Sun, UserRound, type LucideIcon } from 'lucide-react'
import { Link, useRouter } from '@/i18n/routing'
import { useAuthStore, useUserStore } from '@/lib/store'
import { useMounted } from '@/lib/hooks/use-mounted'
import { locales, localeNames, type Locale } from '@/i18n/config'
import { LanguageSwitcher as ContentLanguageChips } from '@/components/flags/language-switcher'
import { ErrorState } from '@/components/common/state-views'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'

interface ToggleRow {
  key: string
  label: string
  description: string
  enabled: boolean
}

function SettingsCard({ icon: Icon, title, description, children, className }: {
  icon: LucideIcon
  title: string
  description?: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={cn('rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6', className)}>
      <div className="mb-4 flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <Icon className="size-5" />
        </span>
        <div>
          <h2 className="font-bold">{title}</h2>
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </div>
      </div>
      {children}
    </section>
  )
}

export default function SettingsPage() {
  const t = useTranslations('profile.settingsPage')
  const tc = useTranslations('common')
  const locale = useLocale() as Locale
  const router = useRouter()
  const mounted = useMounted()
  const [isSwitchingLocale, startTransition] = useTransition()
  const { isAuthenticated, user } = useAuthStore()
  const { settings, fetchSettings, updateSetting, isLoading, error } = useUserStore()
  const { theme, setTheme } = useTheme()

  useEffect(() => {
    if (!isAuthenticated) { router.push('/login'); return }
    fetchSettings().catch(() => undefined)
  }, [isAuthenticated, router, fetchSettings])

  if (!isAuthenticated) return null

  const settingsLoaded = Object.keys(settings).length > 0
  const reload = () => { fetchSettings().catch(() => undefined) }

  const handleToggle = (name: string, next: boolean) => {
    updateSetting(name, next ? 'true' : 'false').catch(() => undefined)
  }

  const changeLocale = (next: string) => {
    if (next === locale) return
    startTransition(() => router.replace('/profile/settings', { locale: next as Locale }))
  }

  const themeOptions = [
    { value: 'light', icon: Sun, label: tc('themeLight') },
    { value: 'dark', icon: Moon, label: tc('themeDark') },
    { value: 'system', icon: Monitor, label: tc('themeSystem') },
  ]

  const notificationRows: ToggleRow[] = [
    { key: 'emailNotifications', label: t('emailNotifications'), description: t('emailNotificationsHint'), enabled: settings.emailNotifications === 'true' },
    { key: 'dailyReminders', label: t('dailyReminders'), description: t('dailyRemindersHint'), enabled: settings.dailyReminders === 'true' },
  ]
  const learningRows: ToggleRow[] = [
    { key: 'showExplanations', label: t('showExplanations'), description: t('showExplanationsHint'), enabled: settings.showExplanations !== 'false' },
    { key: 'showTips', label: t('showTips'), description: t('showTipsHint'), enabled: settings.showTips !== 'false' },
  ]

  const renderToggles = (rows: ToggleRow[]) => {
    if (isLoading && !settingsLoaded) {
      return (
        <div className="space-y-4">
          {rows.map((row) => <Skeleton key={row.key} className="h-12 w-full rounded-xl" />)}
        </div>
      )
    }
    return (
      <div className="divide-y divide-border">
        {rows.map((row) => {
          const id = `setting-${row.key}`
          return (
            <div key={row.key} className="flex min-h-16 items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0">
                <Label htmlFor={id} className="font-semibold">{row.label}</Label>
                <p className="mt-0.5 text-sm text-muted-foreground">{row.description}</p>
              </div>
              <Switch
                id={id}
                checked={row.enabled}
                disabled={isLoading}
                onCheckedChange={(checked) => handleToggle(row.key, checked)}
              />
            </div>
          )
        })}
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5 pb-10">
      <header className="animate-fade-up">
        <Link href="/profile" className="mb-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" />
          {t('backToProfile')}
        </Link>
        <h1 className="text-2xl font-bold sm:text-3xl">{t('title')}</h1>
        <p className="mt-1 text-muted-foreground">{t('subtitle')}</p>
      </header>

      {error && !isLoading && (
        <ErrorState title={tc('somethingWrong')} description={error} onRetry={reload} retryLabel={tc('retry')} />
      )}

      <SettingsCard icon={UserRound} title={t('accountTitle')} description={t('accountHint')} className="animate-fade-up delay-1">
        <dl className="divide-y divide-border">
          <div className="flex flex-col gap-0.5 py-3 first:pt-0 sm:flex-row sm:items-center sm:justify-between">
            <dt className="text-sm text-muted-foreground">{t('fullName')}</dt>
            <dd className="font-semibold">{user?.fullName || '—'}</dd>
          </div>
          <div className="flex flex-col gap-0.5 py-3 sm:flex-row sm:items-center sm:justify-between">
            <dt className="text-sm text-muted-foreground">{t('email')}</dt>
            <dd className="flex items-center gap-2 font-semibold">
              <span className="break-all">{user?.email}</span>
              {user?.emailVerified && <Badge variant="success">{t('verified')}</Badge>}
            </dd>
          </div>
          <div className="flex flex-col gap-0.5 py-3 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
            <dt className="text-sm text-muted-foreground">{t('needHelp')}</dt>
            <dd>
              <Link href="/contact" className="text-sm font-semibold text-primary hover:underline">{t('contactSupport')}</Link>
            </dd>
          </div>
        </dl>
      </SettingsCard>

      <SettingsCard icon={Globe} title={t('languageTitle')} className="animate-fade-up delay-2">
        <div className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="app-language" className="font-semibold">{t('appLanguage')}</Label>
            <p className="text-sm text-muted-foreground">{t('appLanguageHint')}</p>
            <Select value={locale} onValueChange={changeLocale} disabled={isSwitchingLocale}>
              <SelectTrigger id="app-language" className="sm:max-w-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {locales.map((loc) => (
                  <SelectItem key={loc} value={loc} lang={loc}>{localeNames[loc]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2 border-t border-border pt-5">
            <p className="font-semibold">{t('contentLanguage')}</p>
            <p className="text-sm text-muted-foreground">{t('contentLanguageHint')}</p>
            <ContentLanguageChips />
            <Link href="/profile" className="inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline">
              {t('manageStudyLanguages')}
            </Link>
          </div>
        </div>
      </SettingsCard>

      <SettingsCard icon={Palette} title={t('appearanceTitle')} description={t('themeHint')} className="animate-fade-up delay-3">
        <div role="radiogroup" aria-label={tc('theme')} className="grid grid-cols-3 gap-2">
          {themeOptions.map(({ value, icon: Icon, label }) => {
            const active = mounted && theme === value
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setTheme(value)}
                className={cn(
                  'flex min-h-16 flex-col items-center justify-center gap-1.5 rounded-xl border text-sm font-semibold transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  active ? 'border-primary bg-primary-soft text-primary-soft-foreground' : 'border-border text-muted-foreground hover:bg-accent hover:text-foreground'
                )}
              >
                <Icon className="size-5" />
                {label}
              </button>
            )
          })}
        </div>
      </SettingsCard>

      <SettingsCard icon={Bell} title={t('notificationsTitle')} className="animate-fade-up delay-4">
        {renderToggles(notificationRows)}
      </SettingsCard>

      <SettingsCard icon={BookOpen} title={t('learningTitle')} className="animate-fade-up delay-5">
        {renderToggles(learningRows)}
      </SettingsCard>
    </div>
  )
}
