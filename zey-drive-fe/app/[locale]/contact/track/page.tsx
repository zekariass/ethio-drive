"use client"

import { Suspense, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useFormatter, useTranslations } from 'next-intl'
import { ArrowLeft, CheckCircle2, Headset, Loader2, Lock, Search, Send, UserRound } from 'lucide-react'
import { Link } from '@/i18n/routing'
import { guestContactApi, type ContactThread } from '@/lib/api/contact'
import { cn } from '@/lib/utils'
import { ContactShell } from '@/components/contact/contact-shell'
import { CopyReferenceButton } from '@/components/contact/copy-reference-button'
import { SupportSideCard } from '@/components/contact/support-side-card'
import { TicketStatusBadge } from '@/components/contact/ticket-status-badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'

const MAX_MESSAGE = 5000
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

interface ApiErrorShape {
  response?: { data?: { error?: { message?: string }; message?: string } }
}

function apiErrorMessage(err: unknown): string | null {
  const e = err as ApiErrorShape
  return e?.response?.data?.error?.message || e?.response?.data?.message || null
}

export default function TrackContactPage() {
  return (
    <ContactShell>
      <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
        <TrackContent />
      </Suspense>
    </ContactShell>
  )
}

function TrackContent() {
  const t = useTranslations('contactTrackPage')
  const tc = useTranslations('contactPage')
  const format = useFormatter()
  const searchParams = useSearchParams()

  const [reference, setReference] = useState(() => searchParams.get('ref') || '')
  const [email, setEmail] = useState('')
  const [thread, setThread] = useState<ContactThread | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [replyMessage, setReplyMessage] = useState('')
  const [isReplying, setIsReplying] = useState(false)
  const [replySent, setReplySent] = useState(false)

  const formatDate = (iso: string) => format.dateTime(new Date(iso), { dateStyle: 'medium', timeStyle: 'short' })

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!reference.trim() || !email.trim()) {
      setError(t('errors.missingFields'))
      return
    }
    if (!EMAIL_PATTERN.test(email.trim())) {
      setError(t('errors.emailInvalid'))
      return
    }

    setIsLoading(true)
    setError(null)
    setThread(null)
    try {
      const response = await guestContactApi.trackThread(reference.trim(), email.trim())
      if (response.success) setThread(response.data)
    } catch (err) {
      console.error('Failed to track message:', err)
      setError(apiErrorMessage(err) || t('errors.notFound'))
    } finally {
      setIsLoading(false)
    }
  }

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!replyMessage.trim() || !thread) return

    setIsReplying(true)
    setError(null)
    try {
      const response = await guestContactApi.replyToThread(thread.reference, {
        guestEmail: email.trim(),
        message: replyMessage,
      })
      if (response.success) {
        setThread(response.data)
        setReplyMessage('')
        setReplySent(true)
        setTimeout(() => setReplySent(false), 3000)
      }
    } catch (err) {
      console.error('Failed to send reply:', err)
      setError(apiErrorMessage(err) || t('errors.replyFailed'))
    } finally {
      setIsReplying(false)
    }
  }

  const handleNewSearch = () => {
    setThread(null)
    setReference('')
    setEmail('')
    setError(null)
    setReplyMessage('')
    setReplySent(false)
  }

  const renderLookup = () => (
    <Card className="animate-fade-up delay-1">
      <CardHeader>
        <span className="mb-1 flex size-11 items-center justify-center rounded-2xl bg-primary-soft text-primary-soft-foreground">
          <Search className="size-5" />
        </span>
        <CardTitle>{t('lookupTitle')}</CardTitle>
        <CardDescription>{t('lookupDescription')}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleTrack} noValidate className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="reference">{t('referenceLabel')}</Label>
              <Input
                id="reference"
                value={reference}
                onChange={(e) => { setReference(e.target.value); setError(null) }}
                placeholder={t('referencePlaceholder')}
                maxLength={8}
                inputMode="numeric"
                autoComplete="off"
                className="font-mono"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">{t('emailLabel')}</Label>
              <Input
                id="email"
                type="email"
                inputMode="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setError(null) }}
                placeholder={t('emailPlaceholder')}
                autoComplete="email"
              />
            </div>
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={isLoading}>
            {isLoading ? <Loader2 className="animate-spin" /> : <Search />}
            {isLoading ? t('searching') : t('submit')}
          </Button>
        </form>
      </CardContent>
    </Card>
  )

  const renderThread = (current: ContactThread) => (
    <div className="space-y-4">
      <Button variant="ghost" onClick={handleNewSearch} className="-ml-2">
        <ArrowLeft />
        {t('newSearch')}
      </Button>

      <Card className="animate-fade-up">
        <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-1">
            <CardTitle className="break-words">{current.subject}</CardTitle>
            <div className="flex items-center gap-1 text-sm text-muted-foreground">
              <span>{t('referenceLabel')}:</span>
              <span className="font-mono font-semibold text-foreground">{current.reference}</span>
              <CopyReferenceButton reference={current.reference} label={tc('copyReference')} copiedLabel={tc('copied')} />
            </div>
            <p className="text-xs text-subtle-foreground">{t('createdAt', { date: formatDate(current.createdAt) })}</p>
          </div>
          <TicketStatusBadge status={current.status} />
        </CardHeader>
      </Card>

      <section aria-label={t('conversation')} className="space-y-3 animate-fade-up delay-1">
        <h2 className="text-sm font-bold text-muted-foreground">{t('conversation')}</h2>
        <ol className="space-y-3">
          {current.messages.map((msg) => {
            const fromSupport = msg.senderType === 'ADMIN'
            return (
              <li key={msg.id} className={cn('flex', fromSupport ? 'justify-start' : 'justify-end')}>
                <div
                  className={cn(
                    'w-full max-w-[85%] rounded-2xl border p-4',
                    fromSupport
                      ? 'rounded-tl-md border-border bg-card shadow-card'
                      : 'rounded-tr-md border-explanation-border bg-primary-soft text-primary-soft-foreground'
                  )}
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-sm font-semibold">
                      <span
                        className={cn(
                          'flex size-7 items-center justify-center rounded-full',
                          fromSupport ? 'bg-primary text-primary-foreground' : 'bg-card text-primary'
                        )}
                      >
                        {fromSupport ? <Headset className="size-3.5" /> : <UserRound className="size-3.5" />}
                      </span>
                      {fromSupport ? t('support') : t('you')}
                    </span>
                    <time dateTime={msg.createdAt} className="text-xs opacity-70">
                      {formatDate(msg.createdAt)}
                    </time>
                  </div>
                  <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">{msg.message}</p>
                </div>
              </li>
            )
          })}
        </ol>
      </section>

      {current.status !== 'CLOSED' ? (
        <Card className="animate-fade-up delay-2">
          <CardContent className="pt-5 sm:pt-6">
            <form onSubmit={handleReply} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="reply">{t('replyLabel')}</Label>
                <Textarea
                  id="reply"
                  value={replyMessage}
                  onChange={(e) => { setReplyMessage(e.target.value); setError(null) }}
                  placeholder={t('replyPlaceholder')}
                  rows={4}
                  maxLength={MAX_MESSAGE}
                  aria-describedby="reply-count"
                />
                <p id="reply-count" className="text-right text-xs text-subtle-foreground">
                  {tc('charCount', { count: replyMessage.length.toLocaleString(), max: MAX_MESSAGE.toLocaleString() })}
                </p>
              </div>

              {replySent && (
                <Alert variant="success">
                  <CheckCircle2 />
                  <AlertDescription>{t('replySent')}</AlertDescription>
                </Alert>
              )}
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={isReplying || !replyMessage.trim()}>
                {isReplying ? <Loader2 className="animate-spin" /> : <Send />}
                {isReplying ? tc('sending') : t('sendReply')}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : (
        <Alert>
          <Lock />
          <AlertDescription>{t('closedNotice')}</AlertDescription>
        </Alert>
      )}
    </div>
  )

  return (
    <div className="space-y-6">
      <header className="animate-fade-up">
        <h1 className="text-2xl font-bold sm:text-3xl">{t('title')}</h1>
        <p className="mt-1 max-w-2xl text-muted-foreground">{t('subtitle')}</p>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0">{thread ? renderThread(thread) : renderLookup()}</div>
        <div className="space-y-4">
          <SupportSideCard showTrack={false} />
          <p className="text-center text-sm text-muted-foreground">
            {t('newMessagePrompt')}{' '}
            <Link href="/contact" className="font-semibold text-primary hover:underline">
              {t('contactUs')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
