"use client"

import { useTranslations } from 'next-intl'
import { ArrowRight, CircleHelp, Mail, MessageSquareWarning, Search } from 'lucide-react'
import { Link } from '@/i18n/routing'
import { APP_LINKS } from '@/lib/config/app-links'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'

/** Other ways to get help: email, FAQ and (optionally) ticket tracking. */
export function SupportSideCard({ showTrack = true }: { showTrack?: boolean }) {
  const t = useTranslations('contactPage.side')
  const tr = useTranslations('reportProblem')

  const itemClass = 'flex gap-3'
  const iconClass = 'flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary-soft-foreground'
  const linkClass =
    'mt-1 inline-flex min-h-11 items-center gap-1 rounded-lg text-sm font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

  return (
    <Card className="animate-fade-up delay-2">
      <CardHeader className="pb-4">
        <CardTitle>{t('title')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className={itemClass}>
          <span className={iconClass}><Mail className="size-5" /></span>
          <div className="min-w-0">
            <p className="font-semibold">{t('emailTitle')}</p>
            <p className="text-sm text-muted-foreground">{t('emailBody')}</p>
            <a href={`mailto:${APP_LINKS.supportEmail}`} className={`${linkClass} break-all`}>
              {APP_LINKS.supportEmail}
            </a>
          </div>
        </div>
        <Separator />
        <div className={itemClass}>
          <span className={iconClass}><CircleHelp className="size-5" /></span>
          <div className="min-w-0">
            <p className="font-semibold">{t('faqTitle')}</p>
            <p className="text-sm text-muted-foreground">{t('faqBody')}</p>
            <Link href="/#faq" className={linkClass}>
              {t('faqCta')}
              <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
        <Separator />
        <div className={itemClass}>
          <span className={iconClass}><MessageSquareWarning className="size-5" /></span>
          <div className="min-w-0">
            <p className="font-semibold">{tr('link')}</p>
            <p className="text-sm text-muted-foreground">{tr('subtitle')}</p>
            <Link href="/report" className={linkClass}>
              {tr('link')}
              <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
        {showTrack && (
          <>
            <Separator />
            <div className={itemClass}>
              <span className={iconClass}><Search className="size-5" /></span>
              <div className="min-w-0">
                <p className="font-semibold">{t('trackTitle')}</p>
                <p className="text-sm text-muted-foreground">{t('trackBody')}</p>
                <Link href="/contact/track" className={linkClass}>
                  {t('trackCta')}
                  <ArrowRight className="size-4" />
                </Link>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
