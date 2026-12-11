import { useTranslations } from 'next-intl'
import { CheckCircle2 } from 'lucide-react'
import { LogoMark } from '@/components/brand/logo'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

interface AuthLayoutProps {
  title: string
  subtitle?: React.ReactNode
  /** Small icon shown in a soft tile above the title. */
  icon?: React.ReactNode
  /** Shown under the card, e.g. "No account? Create one". */
  footer?: React.ReactNode
  /** Show the brand panel next to the card on large screens. */
  showBrandPanel?: boolean
  children: React.ReactNode
}

/** Centred auth card used by sign-in, registration and password pages. */
export function AuthLayout({ title, subtitle, icon, footer, showBrandPanel = false, children }: AuthLayoutProps) {
  return (
    <div className="mx-auto w-full max-w-5xl px-5 py-10 sm:px-6 sm:py-14">
      <div className={cn('grid items-center gap-10', showBrandPanel && 'lg:grid-cols-[1fr_28rem] lg:gap-14')}>
        {showBrandPanel && <AuthBrandPanel />}
        <div className="mx-auto w-full max-w-md animate-fade-up">
          <div className="rounded-3xl border border-border bg-card p-6 text-card-foreground shadow-raised sm:p-8">
            <div className="mb-7 text-center">
              {icon && (
                <span className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl bg-primary-soft text-primary [&_svg]:size-6">
                  {icon}
                </span>
              )}
              <h1 className="text-2xl font-bold tracking-tight sm:text-[1.75rem] sm:leading-tight">{title}</h1>
              {subtitle && <p className="mt-2 text-sm text-muted-foreground sm:text-base">{subtitle}</p>}
            </div>
            {children}
          </div>
          {footer && <div className="mt-6 text-center text-sm text-muted-foreground">{footer}</div>}
        </div>
      </div>
    </div>
  )
}

/** Brand panel for large screens: what learners get from Zey Drive. */
function AuthBrandPanel() {
  const t = useTranslations('authCommon')
  const points = [t('panelPoint1'), t('panelPoint2'), t('panelPoint3')]

  return (
    <aside className="hidden h-full flex-col justify-between rounded-3xl bg-primary p-10 text-primary-foreground shadow-raised lg:flex animate-fade-in">
      <div>
        <span className="inline-flex items-center gap-3">
          <LogoMark className="size-11 rounded-[14px] ring-2 ring-primary-foreground/25" />
          <span className="flex flex-col leading-none">
            <span className="text-lg font-bold">{t('brandName')}</span>
            <span className="mt-1 text-xs font-semibold text-primary-foreground/75">{t('brandNameAlt')}</span>
          </span>
        </span>
        <h2 className="mt-10 text-3xl font-bold leading-tight">{t('panelTitle')}</h2>
        <p className="mt-3 text-base text-primary-foreground/80">{t('panelSubtitle')}</p>
      </div>
      <ul className="mt-10 space-y-4">
        {points.map((point) => (
          <li key={point} className="flex items-start gap-3 text-sm font-medium">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-highlight" aria-hidden />
            <span>{point}</span>
          </li>
        ))}
      </ul>
    </aside>
  )
}

/** Placeholder card while search params resolve. */
export function AuthCardSkeleton() {
  return (
    <div className="mx-auto w-full max-w-5xl px-5 py-10 sm:px-6 sm:py-14">
      <div className="mx-auto w-full max-w-md rounded-3xl border border-border bg-card p-6 shadow-raised sm:p-8">
        <Skeleton className="mx-auto h-8 w-2/3" />
        <Skeleton className="mx-auto mt-3 h-4 w-1/2" />
        <div className="mt-8 space-y-5">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      </div>
    </div>
  )
}
