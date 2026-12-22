"use client"

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import {
  BookOpen, ChevronDown, ClipboardList, Crown, Flag, Home, Library, LogIn, LogOut, Menu,
  MessageSquare, OctagonAlert, Settings, Sparkles, UserRound,
} from 'lucide-react'
import { Link, usePathname, useRouter } from '@/i18n/routing'
import { useAuthStore } from '@/lib/store'
import { usePremium } from '@/lib/hooks/use-premium'
import { useLicenceCategories } from '@/lib/hooks/use-licence-categories'
import { cn } from '@/lib/utils'
import { Logo } from '@/components/brand/logo'
import { ThemeToggle } from './theme-toggle'
import { LanguageSwitcher } from '@/components/language-switcher'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

interface NavEntry {
  href: string
  match: string
  label: string
  icon: typeof Home
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const t = useTranslations('nav')
  const pathname = usePathname()
  const router = useRouter()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const { user, isAuthenticated, logout } = useAuthStore()
  const { isPremium } = usePremium()
  const isStaff = user?.role === 'admin' || user?.role === 'data_entry'

  const handleLogout = async () => {
    await logout()
    router.replace('/')
  }

  const isActive = (match: string) =>
    match === '/practice' ? pathname === '/practice' : pathname === match || pathname.startsWith(`${match}/`)

  const primaryNav: NavEntry[] = [
    { href: '/practice', match: '/practice', label: t('home'), icon: Home },
    { href: '/practice/book', match: '/practice/book', label: t('book'), icon: Library },
    { href: '/practice/revision', match: '/practice/revision', label: t('practice'), icon: BookOpen },
    { href: '/practice/mock-test/start', match: '/practice/mock-test', label: t('mockTest'), icon: ClipboardList },
    { href: '/practice/traffic-signs', match: '/practice/traffic-signs', label: t('trafficSigns'), icon: OctagonAlert },
    { href: '/practice/flags', match: '/practice/flags', label: t('flags'), icon: Flag },
  ]

  // CONTRACT §9: Home · Learn (book) · Practice · Mock test · Profile
  const bottomTabs: NavEntry[] = [
    primaryNav[0],
    primaryNav[1],
    primaryNav[2],
    primaryNav[3],
    { href: '/profile', match: '/profile', label: t('profile'), icon: UserRound },
  ]

  const secondaryNav: NavEntry[] = [
    { href: '/profile', match: '/profile', label: t('profile'), icon: UserRound },
    { href: '/contact', match: '/contact', label: t('contact'), icon: MessageSquare },
    ...(isStaff ? [{ href: '/backoffice', match: '/backoffice', label: t('backOffice'), icon: Settings }] : []),
  ]

  const renderNavLink = (item: NavEntry, onNavigate?: () => void) => {
    const active = isActive(item.match)
    const Icon = item.icon
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={onNavigate}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'group flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-semibold transition-colors',
          active
            ? 'bg-primary-soft text-primary-soft-foreground'
            : 'text-muted-foreground hover:bg-accent hover:text-foreground'
        )}
      >
        <Icon className={cn('size-[18px] shrink-0', active ? 'text-primary' : 'text-subtle-foreground group-hover:text-foreground')} />
        <span className="truncate">{item.label}</span>
      </Link>
    )
  }

  const renderSidebarBody = (onNavigate?: () => void) => (
    <div className="flex min-h-full flex-col gap-6">
      {isAuthenticated && <LicenceSwitcher onChanged={onNavigate} />}

      <nav className="space-y-1" aria-label={t('main')}>
        {primaryNav.map((item) => renderNavLink(item, onNavigate))}
      </nav>

      {!isPremium && isAuthenticated && (
        <Link
          href="/pricing"
          onClick={onNavigate}
          className="group relative block shrink-0 overflow-hidden rounded-2xl border border-tip-border bg-highlight-soft px-3 py-3.5 transition-shadow hover:shadow-card"
        >
          {/* Same icon + label columns as the menu items above (px-3, 18px icon, gap-3),
              so the title lines up with them and the text underneath lines up with the title. */}
          <div className="flex items-center gap-3 text-highlight-soft-foreground">
            <Crown className="size-[18px] shrink-0" />
            <span className="text-[15px] font-bold leading-snug">{t('upgradeTitle')}</span>
          </div>
          <div className="mt-1.5 pl-[30px]">
            <p className="text-xs leading-relaxed text-highlight-soft-foreground/80">{t('upgradeBody')}</p>
            <span className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-bold text-highlight-soft-foreground">
              {t('seePlans')} <Sparkles className="size-3.5" />
            </span>
          </div>
        </Link>
      )}

      <div className="mt-auto space-y-1 border-t border-border pt-4">
        {secondaryNav.map((item) => renderNavLink(item, onNavigate))}
        {isAuthenticated ? (
          <button
            type="button"
            onClick={() => { onNavigate?.(); void handleLogout() }}
            className="flex h-11 w-full items-center gap-3 rounded-xl px-3 text-[15px] font-semibold text-muted-foreground transition-colors hover:bg-destructive-soft hover:text-destructive-soft-foreground"
          >
            <LogOut className="size-[18px]" />
            {t('logout')}
          </button>
        ) : (
          <Link href="/login" onClick={onNavigate} className="flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-semibold text-primary hover:bg-primary-soft">
            <LogIn className="size-[18px]" />
            {t('login')}
          </Link>
        )}
      </div>
    </div>
  )

  const initials = (user?.fullName || user?.email || '?').trim().charAt(0).toUpperCase()

  return (
    <div className="min-h-dvh bg-background text-foreground">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[272px] flex-col border-r border-border bg-card px-4 py-5 lg:flex">
        <Link href="/practice" className="mb-6 px-2" aria-label="Zey Drive">
          <Logo />
        </Link>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {renderSidebarBody()}
        </div>
      </aside>

      {/* Top bar */}
      <header className="sticky top-0 z-20 border-b border-border bg-background/85 backdrop-blur-md lg:ml-[272px]">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label={t('openMenu')}
            className="inline-flex size-10 items-center justify-center rounded-xl text-foreground hover:bg-accent lg:hidden"
          >
            <Menu className="size-5" />
          </button>
          <Link href="/practice" className="lg:hidden" aria-label="Zey Drive">
            <Logo showAmharic={false} markClassName="size-8" />
          </Link>

          <div className="ml-auto flex items-center gap-2">
            {isPremium && (
              <span className="hidden items-center gap-1 rounded-full bg-highlight-soft px-3 py-1 text-xs font-bold text-highlight-soft-foreground sm:inline-flex">
                <Crown className="size-3.5" /> {t('premium')}
              </span>
            )}
            <LanguageSwitcher />
            <ThemeToggle className="hidden sm:inline-flex" />
            {isAuthenticated && user && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label={t('account')}
                    className="inline-flex size-10 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground ring-offset-background transition hover:ring-2 hover:ring-primary/30"
                  >
                    {initials}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60">
                  <DropdownMenuLabel className="px-2.5 py-2">
                    <p className="truncate text-sm font-bold">{user.fullName || t('learner')}</p>
                    <p className="truncate text-xs font-normal text-muted-foreground">{user.email}</p>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => router.push('/profile')}><UserRound />{t('profile')}</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => router.push('/profile/settings')}><Settings />{t('settings')}</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => router.push('/pricing')}><Crown />{t('pricing')}</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => void handleLogout()} className="text-destructive focus:text-destructive">
                    <LogOut />{t('logout')}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>
      </header>

      {/* Mobile drawer */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent side="left" className="w-[85%] max-w-[300px] gap-0 px-4 py-5">
          <SheetTitle className="sr-only">{t('menu')}</SheetTitle>
          <Link href="/practice" onClick={() => setDrawerOpen(false)} className="mb-6 px-2">
            <Logo />
          </Link>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {renderSidebarBody(() => setDrawerOpen(false))}
          </div>
          <div className="mt-4 flex items-center gap-2 border-t border-border pt-4 sm:hidden">
            <ThemeToggle />
          </div>
        </SheetContent>
      </Sheet>

      {/* Page content */}
      <main className="lg:ml-[272px]">
        <div className="mx-auto w-full max-w-6xl px-5 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-12 lg:pt-8">{children}</div>
      </main>

      {/* Mobile bottom tabs */}
      <nav
        aria-label={t('main')}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto grid h-16 max-w-lg grid-cols-5">
          {bottomTabs.map((item) => {
            const active = isActive(item.match)
            const Icon = item.icon
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors',
                  active ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <span className={cn('flex h-7 w-12 items-center justify-center rounded-full transition-colors', active && 'bg-primary-soft')}>
                  <Icon className="size-5" />
                </span>
                <span className="max-w-full truncate px-1">{item.label}</span>
              </Link>
            )
          })}
        </div>
      </nav>
    </div>
  )
}

/** Licence category picker (e.g. Automobile, Motorcycle) stored per user. */
function LicenceSwitcher({ onChanged }: { onChanged?: () => void }) {
  const t = useTranslations('nav')
  const router = useRouter()
  const { categories, selected, selectedId, setSelectedId, isLoading } = useLicenceCategories()

  return (
    <div>
      <p className="mb-2 px-3 text-xs font-semibold text-subtle-foreground">{t('licenceCategory')}</p>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            disabled={isLoading || categories.length === 0}
            className="flex h-12 w-full items-center justify-between gap-2 rounded-xl border border-border bg-background px-3 text-left text-sm font-semibold transition-colors hover:bg-accent disabled:opacity-60"
          >
            <span className="truncate">{isLoading ? t('loading') : selected?.name ?? t('noLicenceCategories')}</span>
            <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
          </button>
        </DropdownMenuTrigger>
        {categories.length > 0 && (
          <DropdownMenuContent align="start" className="w-[var(--radix-dropdown-menu-trigger-width)]">
            <DropdownMenuRadioGroup
              value={selectedId ? String(selectedId) : ''}
              onValueChange={(value) => {
                const id = Number(value)
                if (!Number.isFinite(id) || id === selectedId) return
                setSelectedId(id)
                onChanged?.()
                router.push('/practice')
              }}
            >
              {categories.map((c) => (
                <DropdownMenuRadioItem key={c.id} value={String(c.id)}>{c.name}</DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        )}
      </DropdownMenu>
    </div>
  )
}
