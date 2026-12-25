import { useTranslations } from 'next-intl'
import { ExternalLink } from 'lucide-react'
import { LAW_SOURCES } from '@/lib/config/law-sources'
import { cn } from '@/lib/utils'

/** "Not a government website" plus links to the published laws. */
export function SourcesNote({ className }: { className?: string }) {
  const t = useTranslations('sources')
  return (
    <section aria-label={t('title')} className={cn('space-y-2 text-sm leading-6 text-muted-foreground', className)}>
      <p className="font-bold text-foreground">{t('title')}</p>
      <p className="font-semibold text-foreground/85">{t('disclaimer')}</p>
      <p>{t('intro')}</p>
      <ul className="flex flex-col gap-x-6 gap-y-1 sm:flex-row sm:flex-wrap">
        {LAW_SOURCES.map((s) => (
          <li key={s.key}>
            <a
              href={s.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-9 items-center gap-1.5 font-semibold text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t(s.key)}
              <ExternalLink className="size-3.5 shrink-0" aria-hidden />
            </a>
          </li>
        ))}
      </ul>
      <p className="text-xs">{t('publisher')}</p>
    </section>
  )
}
