"use client"

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { AlertCircle, ArrowRight, KeyRound, Loader2, MailCheck, RotateCcw } from 'lucide-react'
import axios from 'axios'
import { Link } from '@/i18n/routing'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AuthLayout } from '@/components/auth/auth-layout'
import { FormField, fieldA11y } from '@/components/auth/form-field'
import { apiErrorMessage } from '@/components/auth/api-error'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function ForgotPasswordPage() {
  const t = useTranslations('forgotPasswordPage')
  const [email, setEmail] = useState('')
  const [fieldError, setFieldError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)

  const validateEmail = (value: string) => {
    if (!value.trim()) return t('emailRequired')
    if (!EMAIL_PATTERN.test(value)) return t('invalidEmail')
    return ''
  }

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault()

    const validationError = validateEmail(email)
    if (validationError) {
      setFieldError(validationError)
      return
    }

    setFieldError('')
    setSubmitError('')
    setIsLoading(true)

    try {
      const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || ''
      await axios.post(`${apiBaseUrl}/api/v1/auth/forgot-password`, { email })
      setIsSuccess(true)
    } catch (err) {
      setSubmitError(apiErrorMessage(err, t('sendFailed')))
    } finally {
      setIsLoading(false)
    }
  }

  const footer = (
    <p>
      {t('rememberPassword')}{' '}
      <Link href="/login" className="font-semibold text-primary underline-offset-4 hover:underline">
        {t('signIn')}
      </Link>
    </p>
  )

  if (isSuccess) {
    return (
      <AuthLayout icon={<MailCheck />} title={t('successTitle')} subtitle={t('successSubtitle')} footer={footer}>
        <div className="space-y-5 animate-fade-in">
          <p className="text-center text-sm leading-relaxed text-muted-foreground sm:text-base">
            {t.rich('successBody', {
              email,
              strong: (chunks) => <strong className="break-all font-semibold text-foreground">{chunks}</strong>,
            })}
          </p>
          <Alert variant="info">
            <AlertCircle />
            <AlertDescription>{t('spamHint')}</AlertDescription>
          </Alert>
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="w-full"
            onClick={() => { setIsSuccess(false); setEmail('') }}
          >
            <RotateCcw />
            {t('tryDifferentEmail')}
          </Button>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout icon={<KeyRound />} title={t('title')} subtitle={t('subtitle')} footer={footer}>
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <FormField id="email" label={t('emailLabel')} error={fieldError}>
          <Input
            {...fieldA11y('email', fieldError)}
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder={t('emailPlaceholder')}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              setFieldError('')
            }}
          />
        </FormField>

        {submitError && (
          <Alert variant="destructive">
            <AlertCircle />
            <AlertDescription>{submitError}</AlertDescription>
          </Alert>
        )}

        <Button type="submit" size="lg" className="w-full" disabled={isLoading}>
          {isLoading ? (
            <>
              <Loader2 className="animate-spin" />
              {t('sending')}
            </>
          ) : (
            <>
              {t('sendLink')}
              <ArrowRight />
            </>
          )}
        </Button>
      </form>
    </AuthLayout>
  )
}
