import { useTranslations } from 'next-intl'
import { APP_LINKS } from '@/lib/config/app-links'
import { cn } from '@/lib/utils'

function GooglePlayIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className="size-5 shrink-0">
      <path d="M3.609 1.814 13.792 12 3.61 22.186a.996.996 0 0 1-.61-.92V2.734a1 1 0 0 1 .609-.92zm10.89 10.893 2.302 2.302-10.937 6.333 8.635-8.635zm3.199-3.199 2.807 1.626a1 1 0 0 1 0 1.732l-2.807 1.626L15.206 12l2.492-2.492zM5.864 2.658 16.8 8.99l-2.302 2.302-8.634-8.634z" />
    </svg>
  )
}

function AppleIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className="size-5 shrink-0">
      <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z" />
    </svg>
  )
}

/** Google Play and App Store download buttons. The App Store link is a placeholder for now. */
export function StoreButtons({ size = 'md', className }: { size?: 'sm' | 'md'; className?: string }) {
  const t = useTranslations('store')
  const base = cn(
    'inline-flex items-center gap-2.5 rounded-xl bg-foreground text-background transition-opacity hover:opacity-90',
    size === 'sm' ? 'h-11 px-3.5' : 'h-14 px-5'
  )
  return (
    <div className={cn('flex flex-wrap gap-3', className)}>
      <a href={APP_LINKS.android} target="_blank" rel="noopener noreferrer" className={base}>
        <GooglePlayIcon />
        <span className="flex flex-col leading-tight">
          <span className="text-[10px] opacity-80">{t('getItOn')}</span>
          <span className="text-sm font-bold">Google Play</span>
        </span>
      </a>
      <a href={APP_LINKS.ios} target={APP_LINKS.ios.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer" className={base}>
        <AppleIcon />
        <span className="flex flex-col leading-tight">
          <span className="text-[10px] opacity-80">{t('downloadOn')}</span>
          <span className="text-sm font-bold">App Store</span>
        </span>
      </a>
    </div>
  )
}
