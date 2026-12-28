"use client"

import { useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { CheckCircle2, Loader2, Send } from 'lucide-react'
import { Link } from '@/i18n/routing'
import { useAuthStore } from '@/lib/store'
import { useMounted } from '@/lib/hooks/use-mounted'
import { ISSUE_CATEGORIES, reportIssue, type IssueCategory } from '@/lib/api/issues'
import { PicturePicker } from '@/components/report/picture-picker'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

const MAX_DESCRIPTION = 4000
const MAX_PICTURES = 3

/** The "Report a problem" form, on its own page and in the dialog on question screens. */
export function ReportForm({ questionId, page }: { questionId?: number; page: string }) {
  const t = useTranslations('reportProblem')
  const locale = useLocale()
  const mounted = useMounted()
  const isAuthenticatedRaw = useAuthStore((s) => s.isAuthenticated)
  const user = useAuthStore((s) => s.user)
  const signedIn = mounted && isAuthenticatedRaw

  const [category, setCategory] = useState<IssueCategory | ''>('')
  const [description, setDescription] = useState('')
  const [contact, setContact] = useState('')
  const [pictures, setPictures] = useState<File[]>([])
  const [tried, setTried] = useState(false)
  const [sending, setSending] = useState(false)
  const [failure, setFailure] = useState<'failed' | 'tooMany' | 'picturesRefused' | null>(null)
  const [sent, setSent] = useState<number | null>(null)

  // without an email on the account there is no sure way to answer, so offer a field for it
  const askContact = !signedIn || !user?.email

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (!category || !description.trim()) return
    setSending(true)
    setFailure(null)
    try {
      setSent(await reportIssue({
        category,
        description: description.trim(),
        questionId,
        contact: askContact && contact.trim() ? contact.trim() : undefined,
        page: page.slice(0, 300),
        language: locale,
      }, signedIn, pictures))
    } catch (error) {
      const status = (error as { response?: { status?: number } })?.response?.status
      setFailure(status === 429 ? 'tooMany' : status === 400 && pictures.length ? 'picturesRefused' : 'failed')
    } finally {
      setSending(false)
    }
  }

  if (sent !== null) {
    return (
      <div className="flex flex-col items-center py-4 text-center" role="status">
        <span className="flex size-14 items-center justify-center rounded-full bg-success-soft text-success-soft-foreground"><CheckCircle2 className="size-7" /></span>
        <p className="mt-4 text-xl font-bold">{t('successTitle')}</p>
        <p className="mt-1 max-w-sm text-muted-foreground">{t('successBody', { id: String(sent) })}</p>
        <Button variant="outline" className="mt-5" onClick={() => { setSent(null); setCategory(''); setDescription(''); setPictures([]); setTried(false) }}>{t('another')}</Button>
      </div>
    )
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {questionId !== undefined && <p className="rounded-xl bg-muted px-4 py-2.5 text-sm font-semibold">{t('aboutQuestion', { id: String(questionId) })}</p>}

      <div className="space-y-2">
        <Label htmlFor="report-category">{t('categoryLabel')}</Label>
        <Select value={category} onValueChange={(v) => setCategory(v as IssueCategory)}>
          <SelectTrigger id="report-category" aria-invalid={tried && !category} className={tried && !category ? 'border-destructive' : undefined}>
            <SelectValue placeholder={t('categoryPlaceholder')} />
          </SelectTrigger>
          <SelectContent>
            {ISSUE_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{t(`categories.${c}`)}</SelectItem>)}
          </SelectContent>
        </Select>
        {tried && !category && <p className="text-sm font-medium text-destructive">{t('categoryRequired')}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="report-description">{t('descriptionLabel')}</Label>
        <Textarea
          id="report-description"
          value={description}
          rows={5}
          maxLength={MAX_DESCRIPTION}
          placeholder={t('descriptionPlaceholder')}
          onChange={(e) => setDescription(e.target.value)}
          aria-invalid={tried && !description.trim()}
          className={tried && !description.trim() ? 'border-destructive' : undefined}
        />
        {tried && !description.trim() && <p className="text-sm font-medium text-destructive">{t('descriptionRequired')}</p>}
      </div>

      <div className="space-y-2">
        <Label>{t('picturesLabel')}</Label>
        <PicturePicker files={pictures} onChange={setPictures} max={MAX_PICTURES}
          texts={{ add: t('addPicture'), remove: t('removePicture'), rejected: t('pictureRejected') }} />
        <p className="text-xs text-muted-foreground">{t('picturesHint')}</p>
      </div>

      {askContact && (
        <div className="space-y-2">
          <Label htmlFor="report-contact">{t('contactLabel')}</Label>
          <Input id="report-contact" value={contact} maxLength={255} onChange={(e) => setContact(e.target.value)} />
          <p className="text-xs text-muted-foreground">{t('contactHint')}</p>
        </div>
      )}

      {failure && (
        <Alert variant="destructive">
          <AlertDescription>{t(failure)}</AlertDescription>
        </Alert>
      )}

      <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={sending}>
        {sending ? <Loader2 className="animate-spin" /> : <Send />}
        {sending ? t('sending') : t('submit')}
      </Button>
      <p className="text-sm text-muted-foreground">
        {t('needReply')} <Link href="/contact" className="font-semibold text-primary hover:underline">{t('needReplyLink')}</Link>
      </p>
    </form>
  )
}
