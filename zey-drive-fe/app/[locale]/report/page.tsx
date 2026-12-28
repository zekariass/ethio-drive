"use client"

import { useTranslations } from 'next-intl'
import { ContactShell } from '@/components/contact/contact-shell'
import { ReportForm } from '@/components/report/report-form'
import { Card, CardContent } from '@/components/ui/card'

export default function ReportPage() {
  return (
    <ContactShell>
      <ReportContent />
    </ContactShell>
  )
}

function ReportContent() {
  const t = useTranslations('reportProblem')
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header className="animate-fade-up">
        <h1 className="text-2xl font-bold sm:text-3xl">{t('title')}</h1>
        <p className="mt-1 text-muted-foreground">{t('subtitle')}</p>
      </header>
      <Card className="animate-fade-up delay-1">
        <CardContent className="pt-6">
          <ReportForm page="/report" />
        </CardContent>
      </Card>
    </div>
  )
}
