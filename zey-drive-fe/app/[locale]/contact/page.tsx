"use client"

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { ArrowRight, CheckCircle2, Loader2, MessageSquare, Search, Send, UserRound } from 'lucide-react'
import { Link, useRouter } from '@/i18n/routing'
import { useAuthStore } from '@/lib/store'
import { useMounted } from '@/lib/hooks/use-mounted'
import { guestContactApi, userContactApi } from '@/lib/api/contact'
import { ContactShell } from '@/components/contact/contact-shell'
import { CopyReferenceButton } from '@/components/contact/copy-reference-button'
import { SupportSideCard } from '@/components/contact/support-side-card'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

const TOPICS = ['account', 'payment', 'content', 'technical', 'feedback', 'other'] as const
type Topic = (typeof TOPICS)[number]

const MAX_NAME = 255
const MAX_MESSAGE = 5000
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type Field = 'guestName' | 'guestEmail' | 'topic' | 'message'
type FieldErrors = Partial<Record<Field, string>>

interface ApiErrorShape {
  response?: { data?: { error?: { message?: string }; message?: string } }
}

export default function ContactPage() {
  return (
    <ContactShell>
      <ContactContent />
    </ContactShell>
  )
}

function ContactContent() {
  const t = useTranslations('contactPage')
  const router = useRouter()
  const mounted = useMounted()
  const isAuthenticatedRaw = useAuthStore((s) => s.isAuthenticated)
  const user = useAuthStore((s) => s.user)
  const isAuthenticated = mounted && isAuthenticatedRaw

  const [guestName, setGuestName] = useState('')
  const [guestEmail, setGuestEmail] = useState('')
  const [topic, setTopic] = useState<Topic | ''>('')
  const [message, setMessage] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [reference, setReference] = useState<string | null>(null)

  const clearError = (field: Field) => {
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }))
  }

  const validate = (): boolean => {
    const next: FieldErrors = {}
    if (!isAuthenticated) {
      if (!guestName.trim()) next.guestName = t('errors.nameRequired')
      else if (guestName.length > MAX_NAME) next.guestName = t('errors.nameTooLong', { max: MAX_NAME })

      if (!guestEmail.trim()) next.guestEmail = t('errors.emailRequired')
      else if (!EMAIL_PATTERN.test(guestEmail.trim())) next.guestEmail = t('errors.emailInvalid')
      else if (guestEmail.length > MAX_NAME) next.guestEmail = t('errors.emailTooLong', { max: MAX_NAME })
    }
    if (!topic) next.topic = t('errors.topicRequired')
    if (!message.trim()) next.message = t('errors.messageRequired')
    else if (message.length > MAX_MESSAGE) next.message = t('errors.messageTooLong', { max: MAX_MESSAGE.toLocaleString() })

    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate() || !topic) return

    setIsSubmitting(true)
    setSubmitError(null)
    const subject = t(`topics.${topic}`)

    try {
      if (isAuthenticated) {
        const response = await userContactApi.createThread({ subject, message })
        if (response.success) {
          setReference(response.data.reference)
          setTimeout(() => router.push('/profile?tab=messages'), 2000)
        }
      } else {
        const response = await guestContactApi.createThread({
          guestName: guestName.trim(),
          guestEmail: guestEmail.trim(),
          subject,
          message,
        })
        if (response.success) setReference(response.data.reference)
      }
    } catch (error) {
      console.error('Failed to submit contact form:', error)
      const apiError = error as ApiErrorShape
      setSubmitError(apiError.response?.data?.error?.message || apiError.response?.data?.message || t('sendFailed'))
    } finally {
      setIsSubmitting(false)
    }
  }

  const resetForm = () => {
    setReference(null)
    setTopic('')
    setMessage('')
    setErrors({})
    setSubmitError(null)
  }

  const renderSuccess = (ref: string) => (
    <Card className="animate-scale-in">
      <CardContent className="flex flex-col items-center px-6 py-10 text-center sm:py-12">
        <span className="flex size-16 items-center justify-center rounded-full bg-success-soft text-success-soft-foreground">
          <CheckCircle2 className="size-8" />
        </span>
        <h2 className="mt-5 text-2xl font-bold">{t('successTitle')}</h2>
        <p className="mt-1 max-w-sm text-muted-foreground">{t('successBody')}</p>

        <div className="mt-6 w-full max-w-xs rounded-2xl border border-border bg-muted/60 p-4">
          <p className="text-sm font-semibold text-muted-foreground">{t('referenceLabel')}</p>
          <div className="mt-1 flex items-center justify-center gap-1">
            <span className="font-mono text-2xl font-bold tracking-wider">{ref}</span>
            <CopyReferenceButton reference={ref} label={t('copyReference')} copiedLabel={t('copied')} />
          </div>
        </div>

        <p className="mt-4 max-w-sm text-sm text-muted-foreground">
          {isAuthenticated ? t('userHint') : t('guestHint')}
        </p>

        <div className="mt-6 flex w-full max-w-xs flex-col gap-2.5">
          {isAuthenticated ? (
            <Button asChild size="lg">
              <Link href="/profile?tab=messages">
                {t('viewMessages')}
                <ArrowRight />
              </Link>
            </Button>
          ) : (
            <Button asChild size="lg">
              <Link href={`/contact/track?ref=${encodeURIComponent(ref)}`}>
                <Search />
                {t('trackCta')}
              </Link>
            </Button>
          )}
          <Button variant="ghost" size="lg" onClick={resetForm}>
            {t('sendAnother')}
          </Button>
        </div>

        {isAuthenticated && <p className="mt-4 text-xs text-subtle-foreground" aria-live="polite">{t('redirecting')}</p>}
      </CardContent>
    </Card>
  )

  const renderFieldError = (field: Field) =>
    errors[field] ? (
      <p id={`${field}-error`} className="text-sm font-medium text-destructive">
        {errors[field]}
      </p>
    ) : null

  const renderForm = () => (
    <Card className="animate-fade-up delay-1">
      <CardHeader>
        <span className="mb-1 flex size-11 items-center justify-center rounded-2xl bg-primary-soft text-primary-soft-foreground">
          <MessageSquare className="size-5" />
        </span>
        <CardTitle>{t('formTitle')}</CardTitle>
        <CardDescription>{t('formDescription')}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          {isAuthenticated && user ? (
            <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/50 px-4 py-3">
              <span className="flex size-9 items-center justify-center rounded-full bg-primary-soft text-primary-soft-foreground">
                <UserRound className="size-4" />
              </span>
              <p className="min-w-0 truncate text-sm">
                {t('sendingAs', { name: user.fullName || user.email })}
              </p>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="guestName">{t('nameLabel')}</Label>
                <Input
                  id="guestName"
                  value={guestName}
                  onChange={(e) => { setGuestName(e.target.value); clearError('guestName') }}
                  placeholder={t('namePlaceholder')}
                  maxLength={MAX_NAME}
                  autoComplete="name"
                  aria-invalid={Boolean(errors.guestName)}
                  aria-describedby={errors.guestName ? 'guestName-error' : undefined}
                />
                {renderFieldError('guestName')}
              </div>
              <div className="space-y-2">
                <Label htmlFor="guestEmail">{t('emailLabel')}</Label>
                <Input
                  id="guestEmail"
                  type="email"
                  inputMode="email"
                  value={guestEmail}
                  onChange={(e) => { setGuestEmail(e.target.value); clearError('guestEmail') }}
                  placeholder={t('emailPlaceholder')}
                  maxLength={MAX_NAME}
                  autoComplete="email"
                  aria-invalid={Boolean(errors.guestEmail)}
                  aria-describedby={errors.guestEmail ? 'guestEmail-error' : undefined}
                />
                {renderFieldError('guestEmail')}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="topic">{t('topicLabel')}</Label>
            <Select
              value={topic}
              onValueChange={(value) => { setTopic(value as Topic); clearError('topic') }}
            >
              <SelectTrigger
                id="topic"
                aria-invalid={Boolean(errors.topic)}
                aria-describedby={errors.topic ? 'topic-error' : undefined}
                className={errors.topic ? 'border-destructive' : undefined}
              >
                <SelectValue placeholder={t('topicPlaceholder')} />
              </SelectTrigger>
              <SelectContent>
                {TOPICS.map((key) => (
                  <SelectItem key={key} value={key}>
                    {t(`topics.${key}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {renderFieldError('topic')}
          </div>

          <div className="space-y-2">
            <Label htmlFor="message">{t('messageLabel')}</Label>
            <Textarea
              id="message"
              value={message}
              onChange={(e) => { setMessage(e.target.value); clearError('message') }}
              placeholder={t('messagePlaceholder')}
              rows={6}
              maxLength={MAX_MESSAGE}
              aria-invalid={Boolean(errors.message)}
              aria-describedby={errors.message ? 'message-error' : 'message-count'}
              className={errors.message ? 'border-destructive' : undefined}
            />
            <div className="flex items-start justify-between gap-3">
              {renderFieldError('message') ?? <span />}
              <p id="message-count" className="shrink-0 text-xs text-subtle-foreground">
                {t('charCount', { count: message.length.toLocaleString(), max: MAX_MESSAGE.toLocaleString() })}
              </p>
            </div>
          </div>

          {submitError && (
            <Alert variant="destructive">
              <div>
                <AlertTitle>{t('sendFailedTitle')}</AlertTitle>
                <AlertDescription>{submitError}</AlertDescription>
              </div>
            </Alert>
          )}

          <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={isSubmitting}>
            {isSubmitting ? <Loader2 className="animate-spin" /> : <Send />}
            {isSubmitting ? t('sending') : t('submit')}
          </Button>
        </form>
      </CardContent>
    </Card>
  )

  return (
    <div className="space-y-6">
      <header className="animate-fade-up">
        <h1 className="text-2xl font-bold sm:text-3xl">{t('title')}</h1>
        <p className="mt-1 max-w-2xl text-muted-foreground">{t('subtitle')}</p>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {reference ? renderSuccess(reference) : renderForm()}
        <SupportSideCard showTrack={!isAuthenticated} />
      </div>
    </div>
  )
}
