"use client"

import type { ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { Lightbulb } from 'lucide-react'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { RECEIPT_EXAMPLES as EX } from '@/lib/billing/receipt-reference'

/** Amber box for the instructions a buyer must not miss. */
export function Callout({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className="space-y-2 rounded-xl border-2 border-highlight bg-highlight-soft p-3 text-foreground">
      {title && (
        <p className="flex items-center gap-2 font-bold">
          <Lightbulb className="size-5 shrink-0 text-highlight" aria-hidden />{title}
        </p>
      )}
      {children}
    </div>
  )
}

/** The part to type, marked like a highlighter pen (same yellow in light and dark mode). */
function Mark({ children }: { children: string }) {
  return <mark className="break-all rounded bg-yellow-300 px-1 font-bold text-gray-900">{children}</mark>
}

function Line({ text, children }: { text: string; children: ReactNode }) {
  return (
    <div className="space-y-1 text-sm text-foreground">
      <p>{text}</p>
      <p className="font-semibold">{children}</p>
    </div>
  )
}

/**
 * "What to enter": which number to copy from the receipt, with the part to type highlighted.
 * CBE has two receipt formats, one fold each; the newer one starts open.
 */
export function ReceiptGuide({ rail }: { rail?: string | null }) {
  const t = useTranslations('checkout')
  if (rail === 'CBE') {
    const item = 'rounded-lg border border-border bg-card px-3 last:border-b'
    return (
      <Callout title={t('receiptGuide.cbeTitle')}>
        <Accordion type="single" collapsible defaultValue="new" className="space-y-2">
          <AccordionItem value="new" className={item}>
            <AccordionTrigger className="py-3 text-sm">{t('receiptGuide.newTitle')}</AccordionTrigger>
            <AccordionContent className="space-y-3 pb-3 pr-0">
              <Line text={t('receiptGuide.newLink')}><Mark>{EX.cbeLink}</Mark></Line>
              <Line text={t('receiptGuide.newCode')}><Mark>{EX.cbeCode}</Mark></Line>
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="old" className={item}>
            <AccordionTrigger className="py-3 text-sm">{t('receiptGuide.oldTitle')}</AccordionTrigger>
            <AccordionContent className="space-y-3 pb-3 pr-0">
              <Line text={`1. ${t('receiptGuide.oldFt')}`}><Mark>{EX.cbeFt}</Mark></Line>
              <Line text={`2. ${t('receiptGuide.oldDigits')}`}>{EX.account.slice(0, -8)}<Mark>{EX.account.slice(-8)}</Mark></Line>
              <p className="text-xs">{t('receiptGuide.oldNote')}</p>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </Callout>
    )
  }
  return (
    <Callout title={t('receiptGuide.title')}>
      {rail === 'TELEBIRR'
        ? <Line text={t('receiptGuide.telebirr')}><Mark>{EX.telebirr}</Mark></Line>
        : <p className="text-sm">{t('verify.formHint')}</p>}
    </Callout>
  )
}
