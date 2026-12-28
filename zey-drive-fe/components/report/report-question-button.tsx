"use client"

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { MessageSquareWarning } from 'lucide-react'
import { usePathname } from '@/i18n/routing'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ReportForm } from './report-form'

/** Under a question: report a problem with it without leaving the screen. */
export function ReportQuestionButton({ questionId }: { questionId: number }) {
  const t = useTranslations('reportProblem')
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-10 items-center gap-2 rounded-xl px-2.5 text-sm font-semibold text-muted-foreground hover:bg-accent hover:text-foreground"
      >
        <MessageSquareWarning className="size-4" />
        {t('link')}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('title')}</DialogTitle>
          </DialogHeader>
          <ReportForm questionId={questionId} page={pathname} />
        </DialogContent>
      </Dialog>
    </>
  )
}
