"use client"

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Loader2, SearchCheck } from 'lucide-react'
import type { AxiosError } from 'axios'
import { requestPaymentReview } from '@/lib/api/billing'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

/** "Ask us to check": sends a refused transfer to an admin, with an optional note. */
export function AskReview({ reference, onRequested }: { reference: string; onRequested: () => void }) {
  const t = useTranslations('checkout.askReview')
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const send = async () => {
    setSending(true)
    setError(null)
    try {
      await requestPaymentReview(reference, note)
      onRequested()
    } catch (e) {
      setError(t((e as AxiosError)?.response?.status === 429 ? 'limit' : 'failed'))
      setSending(false)
    }
  }

  return (
    <div className="w-full space-y-3 rounded-xl border border-border p-3 text-left">
      <p className="text-sm text-muted-foreground">{t('hint')}</p>
      {open ? (
        <>
          <div className="space-y-1.5">
            <Label htmlFor="zd-review-note">{t('noteLabel')}</Label>
            <Textarea id="zd-review-note" rows={3} maxLength={500} value={note} disabled={sending} onChange={(e) => setNote(e.target.value)} placeholder={t('notePlaceholder')} />
          </div>
          {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
          <Button type="button" className="w-full" disabled={sending} onClick={send}>
            {sending && <Loader2 className="animate-spin" />}{t('send')}
          </Button>
        </>
      ) : (
        <Button type="button" variant="outline" className="w-full" onClick={() => setOpen(true)}><SearchCheck />{t('button')}</Button>
      )}
    </div>
  )
}
