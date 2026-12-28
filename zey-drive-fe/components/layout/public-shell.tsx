"use client"

import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/routing'
import { useAuthStore } from '@/lib/store'
import { Logo } from '@/components/brand/logo'
import { LanguageSwitcher } from '@/components/language-switcher'
import { ThemeToggle } from './theme-toggle'
import { Button } from '@/components/ui/button'
import { StoreButtons } from '@/components/common/store-buttons'
import { SourcesNote } from '@/components/common/sources-note'

export function PublicHeader() {
  const t = useTranslations('publicNav')
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-5 sm:px-6">
        <Link href="/" aria-label="ZEY Drive">
          <Logo />
        </Link>
        <nav className="ml-8 hidden items-center gap-1 md:flex">
          <Link href="/#how" className="rounded-lg px-3 py-2 text-sm font-semibold text-muted-foreground hover:text-foreground">{t('howItWorks')}</Link>
          <Link href="/#features" className="rounded-lg px-3 py-2 text-sm font-semibold text-muted-foreground hover:text-foreground">{t('features')}</Link>
          <Link href="/pricing" className="rounded-lg px-3 py-2 text-sm font-semibold text-muted-foreground hover:text-foreground">{t('pricing')}</Link>
          <Link href="/#faq" className="rounded-lg px-3 py-2 text-sm font-semibold text-muted-foreground hover:text-foreground">{t('faq')}</Link>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <LanguageSwitcher />
          <ThemeToggle className="hidden sm:inline-flex" />
          {isAuthenticated ? (
            <Button asChild size="sm" className="h-10 px-4">
              <Link href="/practice">{t('openApp')}</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm" className="hidden h-10 px-4 sm:inline-flex">
                <Link href="/login">{t('signIn')}</Link>
              </Button>
              <Button asChild size="sm" className="h-10 px-4">
                <Link href="/register">{t('startFree')}</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  )
}

export function PublicFooter() {
  const t = useTranslations('publicNav')
  const year = new Date().getFullYear()

  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="space-y-4">
          <Logo />
          <p className="max-w-sm text-sm text-muted-foreground">{t('footerTagline')}</p>
          <StoreButtons size="sm" />
        </div>
        <div>
          <p className="mb-3 text-sm font-bold">{t('product')}</p>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li><Link className="hover:text-foreground" href="/#features">{t('features')}</Link></li>
            <li><Link className="hover:text-foreground" href="/pricing">{t('pricing')}</Link></li>
            <li><Link className="hover:text-foreground" href="/#faq">{t('faq')}</Link></li>
            <li><Link className="hover:text-foreground" href="/contact">{t('contact')}</Link></li>
            <li><Link className="hover:text-foreground" href="/report">{t('reportProblem')}</Link></li>
            <li><Link className="hover:text-foreground" href="/partner">{t('partners')}</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-3 text-sm font-bold">{t('legal')}</p>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li><Link className="hover:text-foreground" href="/terms">{t('terms')}</Link></li>
            <li><Link className="hover:text-foreground" href="/privacy">{t('privacy')}</Link></li>
            <li><Link className="hover:text-foreground" href="/cookies">{t('cookies')}</Link></li>
            <li><Link className="hover:text-foreground" href="/account-deletion">{t('accountDeletion')}</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border">
        <SourcesNote className="mx-auto max-w-6xl px-5 py-8 sm:px-6" />
      </div>
      <div className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>© {year} ZEY Drive · {t('rights')}</p>
          <p>{t('madeIn')}</p>
        </div>
      </div>
    </footer>
  )
}

/** Header + footer frame for public pages. */
export function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <PublicHeader />
      <main className="flex-1">{children}</main>
      <PublicFooter />
    </div>
  )
}
