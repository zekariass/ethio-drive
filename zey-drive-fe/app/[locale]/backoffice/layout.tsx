"use client"

import { useEffect, useState } from 'react'
import { Link, usePathname, useRouter } from '@/i18n/routing'
import {
  LayoutDashboard, FolderTree, BookOpen, FileQuestion, OctagonAlert, Images, Gauge, PackageOpen, Rocket, Languages,
  Timer, CreditCard, Receipt, TrendingUp, Users, Settings, ArrowLeft, Menu, X, type LucideIcon, Landmark, MessageSquare,
  ClipboardCheck, BadgePercent, Bug } from 'lucide-react'

import { useAuthStore } from '@/lib/store'
import { useNewIssueCount, useReviewSummary } from '@/lib/admin/staff'
import { useMounted } from '@/lib/hooks/use-mounted'
import { cn } from '@/lib/utils'
import { LogoMark } from '@/components/brand/logo'
import { ThemeToggle } from '@/components/layout/theme-toggle'
import { Toaster } from '@/components/ui/toaster'

interface NavItem { label: string; href: string; icon: LucideIcon; adminOnly?: boolean; coOwner?: boolean; exact?: boolean; badge?: 'review' | 'issues' }
interface NavGroup { label: string; items: NavItem[]; adminOnly?: boolean }

/** Information architecture (W-2). DATA_ENTRY sees Issues and Content, minus admin-only tools; CO_OWNER also sees the items marked coOwner. */
const NAV: NavGroup[] = [
  { label: 'Overview', adminOnly: true, items: [{ label: 'Dashboard', href: '/backoffice', icon: LayoutDashboard, exact: true }] },
  { label: 'Tracking', items: [{ label: 'Issues', href: '/backoffice/issues', icon: Bug, badge: 'issues' }] },
  {
    label: 'Content',
    items: [
      { label: 'Review', href: '/backoffice/content/review', icon: ClipboardCheck, adminOnly: true, badge: 'review' },
      { label: 'Topics', href: '/backoffice/content/topics', icon: FolderTree },
      { label: 'Book', href: '/backoffice/content/book', icon: BookOpen },
      { label: 'Questions', href: '/backoffice/content/questions', icon: FileQuestion },
      { label: 'Traffic signs', href: '/backoffice/content/signs', icon: OctagonAlert },
      { label: 'Media library', href: '/backoffice/content/media', icon: Images },
      { label: 'Coverage', href: '/backoffice/content/coverage', icon: Gauge },
      { label: 'Import', href: '/backoffice/content/import', icon: PackageOpen, adminOnly: true },
      { label: 'Releases', href: '/backoffice/content/releases', icon: Rocket },
      { label: 'Translations', href: '/backoffice/content/translations', icon: Languages, adminOnly: true },
    ],
  },
  { label: 'Mock tests', adminOnly: true, items: [{ label: 'Mock tests', href: '/backoffice/mock-tests', icon: Timer }] },
  {
    label: 'Billing',
    adminOnly: true,
    items: [
      { label: 'Packages', href: '/backoffice/billing/packages', icon: CreditCard },
      { label: 'Payments', href: '/backoffice/billing/payments', icon: Receipt, coOwner: true },
      { label: 'Payment methods', href: '/backoffice/billing/payment-methods', icon: Landmark, coOwner: true },
      { label: 'Referrals', href: '/backoffice/billing/referrals', icon: BadgePercent, coOwner: true },
      { label: 'Revenue', href: '/backoffice/billing/revenue', icon: TrendingUp, coOwner: true },
    ],
  },
  {
    label: 'Administration',
    adminOnly: true,
    items: [
      { label: 'Users', href: '/backoffice/users', icon: Users },
      { label: 'Support', href: '/backoffice/support', icon: MessageSquare, coOwner: true },
      { label: 'Settings', href: '/backoffice/settings', icon: Settings },
    ],
  },
]

function navFor(isAdmin: boolean, isCoOwner: boolean): NavGroup[] {
  return NAV
    .map((g) => ({ ...g, items: g.items.filter((i) => isAdmin || (isCoOwner && i.coOwner) || (!g.adminOnly && !i.adminOnly)) }))
    .filter((g) => g.items.length > 0)
}

const strip = (p: string | null | undefined) => (p ?? '').replace(/^\/(am|om|ti|en)(?=\/|$)/, '') || '/'

export default function BackofficeLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = strip(usePathname())
  const { user, isAuthenticated } = useAuthStore()
  const isMounted = useMounted()
  const [drawer, setDrawer] = useState(false)

  const role = user?.role?.toLowerCase()
  const isAdmin = role === 'admin'
  const isDataEntry = role === 'data_entry'
  const isCoOwner = role === 'co_owner'
  const allowed = isAdmin || isDataEntry || isCoOwner
  const groups = navFor(isAdmin, isCoOwner)
  const allowedHrefs = groups.flatMap((g) => g.items.map((i) => i.href))
  // Content staff and co-owners may open only the pages in their menu. Anything else (the admin dashboard at /backoffice)
  // is not rendered at all, so its admin-only calls never run before the redirect below.
  const pageAllowed = isAdmin || allowedHrefs.some((h) => pathname === h || pathname.startsWith(h + '/'))
  // Pending review indicator (admins): questions waiting for approval + live staff edits to check.
  const review = useReviewSummary(isMounted && isAuthenticated && isAdmin)
  const pendingReview = review?.total ?? 0
  const newIssues = useNewIssueCount(isMounted && isAuthenticated && (isAdmin || isCoOwner))

  useEffect(() => {
    if (!isMounted) return
    if (!isAuthenticated) { router.push('/login?next=/backoffice'); return }
    if (!allowed) { router.push('/practice'); return }
    if (!pageAllowed) router.replace('/backoffice/content/questions')
  }, [isMounted, isAuthenticated, allowed, pageAllowed, router])

  if (!isMounted || !isAuthenticated || !allowed || !pageAllowed) return null

  const isActive = (i: NavItem) => (i.exact ? pathname === i.href : pathname === i.href || pathname.startsWith(i.href + '/'))

  const nav = (
    <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Back office">
      {groups.map((g) => (
        <div key={g.label}>
          <p className="mb-1.5 px-3 text-[11px] font-semibold text-subtle-foreground">{g.label}</p>
          <div className="space-y-0.5">
            {g.items.map((i) => {
              const active = isActive(i)
              return (
                <Link
                  key={i.href}
                  href={i.href}
                  onClick={() => setDrawer(false)}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors',
                    active ? 'bg-primary-soft font-semibold text-primary-soft-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                  )}
                >
                  {active && <span className="absolute start-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-e-full bg-primary" />}
                  <i.icon className="size-4 shrink-0" />
                  <span className="truncate">{i.label}</span>
                  {i.badge === 'review' && pendingReview > 0 && (
                    <span
                      className="ms-auto inline-flex min-w-5 items-center justify-center rounded-full bg-highlight px-1.5 text-[11px] font-bold tabular-nums text-highlight-foreground"
                      title={`${review?.questionsInReview ?? 0} questions and ${review?.signsWaiting ?? 0} new signs waiting for approval · ${review?.changesToCheck ?? 0} live edits to check`}
                      aria-label={`${pendingReview} waiting for review`}
                    >
                      {pendingReview > 99 ? '99+' : pendingReview}
                    </span>
                  )}
                  {i.badge === 'issues' && newIssues > 0 && (
                    <span
                      className="ms-auto inline-flex min-w-5 items-center justify-center rounded-full bg-highlight px-1.5 text-[11px] font-bold tabular-nums text-highlight-foreground"
                      title={`${newIssues} new`}
                      aria-label={`${newIssues} new issues`}
                    >
                      {newIssues > 99 ? '99+' : newIssues}
                    </span>
                  )}
                </Link>
              )
            })}
          </div>
        </div>
      ))}
    </nav>
  )

  const brand = (
    <div className="flex items-center gap-3 border-b border-border px-5 py-4">
      <LogoMark className="size-9 shrink-0" />
      <div className="min-w-0 leading-tight">
        <p className="text-sm font-bold">ZEY Drive</p>
        <p className="text-xs text-muted-foreground">Back office{isDataEntry ? ' · Content' : isCoOwner ? ' · Co-owner' : ''}</p>
      </div>
    </div>
  )

  const footer = (
    <div className="space-y-1 border-t border-border px-3 py-3">
      <div className="flex items-center justify-between px-3 py-1">
        <span className="truncate text-xs text-muted-foreground" title={user?.email}>{user?.email}</span>
        <ThemeToggle />
      </div>
      <Link href="/practice" className="group flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground">
        <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" />
        Back to app
      </Link>
    </div>
  )

  return (
    <div className="flex h-dvh overflow-hidden bg-background text-foreground">
      <aside className="hidden w-[248px] shrink-0 flex-col border-e border-border bg-card md:flex">
        {brand}
        {nav}
        {footer}
      </aside>

      {drawer && (
        <div className="fixed inset-0 z-40 md:hidden">
          <button className="absolute inset-0 bg-foreground/40" aria-label="Close menu" onClick={() => setDrawer(false)} />
          <aside className="absolute inset-y-0 start-0 flex w-[272px] flex-col bg-card shadow-raised animate-fade-slide">
            <div className="flex items-center justify-between pe-3">
              {brand}
              <button onClick={() => setDrawer(false)} className="rounded-lg p-2 hover:bg-accent" aria-label="Close menu"><X className="size-5" /></button>
            </div>
            {nav}
            {footer}
          </aside>
        </div>
      )}

      <main className="flex-1 overflow-y-auto" id="bo-main">
        <div className="sticky top-0 z-20 flex items-center gap-3 border-b border-border bg-card/95 px-4 py-2.5 backdrop-blur md:hidden">
          <button onClick={() => setDrawer(true)} className="relative rounded-lg p-2 hover:bg-accent" aria-label={pendingReview > 0 ? `Open menu (${pendingReview} waiting for review)` : 'Open menu'}>
            <Menu className="size-5" />
            {pendingReview > 0 && <span className="absolute end-1 top-1 size-2 rounded-full bg-highlight" />}
          </button>
          <LogoMark className="size-7" />
          <span className="text-sm font-bold">Back office</span>
        </div>
        <div className="mx-auto max-w-[1480px] px-4 py-6 sm:px-8 sm:py-8">{children}</div>
      </main>
      <Toaster />
    </div>
  )
}
