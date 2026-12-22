"use client"

import { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { AlertCircle, ArrowRight, Loader2, LogIn, MessageSquareText, Smartphone } from 'lucide-react'
import { Link, useRouter } from '@/i18n/routing'
import { useAuthStore } from '@/lib/store'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AuthCardSkeleton, AuthLayout } from '@/components/auth/auth-layout'
import { FormField, fieldA11y } from '@/components/auth/form-field'
import { PasswordInput } from '@/components/auth/password-input'
import { GoogleAuthProvider, GoogleSignIn } from '@/components/auth/google-sign-in'
import { getSafeNext } from '@/components/auth/safe-next'
import { apiErrorCode, apiErrorMessage } from '@/components/auth/api-error'
import { normalizeEthiopianMobile, useAuthMethods } from '@/lib/auth/use-auth-methods'

const DEFAULT_DESTINATION = '/practice'
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Phone number → 6-digit SMS code (SMS Ethiopia). The account is created on first sign-in. */
function PhoneSignIn({ onDone }: { onDone: () => void }) {
  const t = useTranslations('loginPage')
  const { requestPhoneOtp, phoneLogin, isLoading } = useAuthStore()
  const [phone, setPhone] = useState('')
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [cooldown, setCooldown] = useState(0)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (cooldown <= 0) return
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(id)
  }, [cooldown])

  const send = async (number: string) => {
    setError(null)
    setSending(true)
    try {
      setCooldown(await requestPhoneOtp(number))
      setSentTo(number)
      setCode('')
    } catch (e) {
      setError(apiErrorMessage(e, t('sendCodeFailed')))
    } finally {
      setSending(false)
    }
  }

  const submitPhone = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault()
    const number = normalizeEthiopianMobile(phone)
    if (!number) {
      setError(t('phoneInvalid'))
      return
    }
    await send(number)
  }

  const submitCode = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!sentTo || code.length !== 6) return
    setError(null)
    try {
      await phoneLogin(sentTo, code)
      onDone()
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status
      if (apiErrorCode(err) === 'ACCOUNT_DEACTIVATED') setError(t('accountDeactivated'))
      else setError(status === 401 ? t('codeInvalid') : apiErrorMessage(err, t('codeInvalid')))
    }
  }

  const errorBox = error && (
    <Alert variant="destructive">
      <AlertCircle />
      <AlertDescription>{error}</AlertDescription>
    </Alert>
  )

  if (!sentTo) {
    return (
      <form onSubmit={submitPhone} noValidate className="space-y-4">
        <FormField id="phone" label={t('phoneLabel')}>
          <div className="flex">
            <span className="inline-flex h-12 items-center rounded-l-xl border border-r-0 border-input bg-muted px-3 text-sm font-semibold text-muted-foreground">+251</span>
            <Input
              {...fieldA11y('phone', undefined)}
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              placeholder="9XX XXX XXX"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="rounded-l-none"
            />
          </div>
        </FormField>
        {errorBox}
        <Button type="submit" size="lg" className="w-full" disabled={sending}>
          {sending ? <Loader2 className="animate-spin" /> : <Smartphone />}
          {t('sendCode')}
        </Button>
      </form>
    )
  }

  return (
    <form onSubmit={submitCode} noValidate className="space-y-4">
      <p className="text-sm text-muted-foreground">{t('codeSent', { phone: `+${sentTo}` })}</p>
      <FormField id="otp" label={t('codeLabel')}>
        <Input
          {...fieldA11y('otp', undefined)}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder="••••••"
          className="text-center text-lg tracking-[0.5em]"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          autoFocus
        />
      </FormField>
      {errorBox}
      <Button type="submit" size="lg" className="w-full" disabled={isLoading || code.length !== 6}>
        {isLoading ? <Loader2 className="animate-spin" /> : <MessageSquareText />}
        {t('verifyCode')}
      </Button>
      <div className="flex items-center justify-between text-sm">
        <button type="button" className="font-semibold text-primary underline-offset-4 hover:underline" onClick={() => { setSentTo(null); setError(null) }}>
          {t('changeNumber')}
        </button>
        <button
          type="button"
          className="font-semibold text-primary underline-offset-4 hover:underline disabled:text-muted-foreground disabled:no-underline"
          disabled={cooldown > 0 || sending}
          onClick={() => void send(sentTo)}
        >
          {cooldown > 0 ? t('resendIn', { seconds: cooldown }) : t('resendCode')}
        </button>
      </div>
    </form>
  )
}

function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const next = getSafeNext(searchParams.get('next'))
  const { login, googleLogin, isLoading } = useAuthStore()
  const t = useTranslations('loginPage')
  const { methods } = useAuthMethods()

  const [formData, setFormData] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  // Learner email sign-in can be off; staff still sign in to the backoffice with email.
  const staffOnly = !methods.email
  const [showEmail, setShowEmail] = useState(false)
  const emailVisible = !staffOnly || showEmail || next?.startsWith('/backoffice')

  const goToDestination = () => router.push(next ?? DEFAULT_DESTINATION)

  const handleGoogleLogin = async (credential: string) => {
    try {
      await googleLogin(credential)
      goToDestination()
    } catch (error) {
      setErrors({ submit: apiErrorCode(error) === 'ACCOUNT_DEACTIVATED' ? t('accountDeactivated') : apiErrorMessage(error, t('invalidCredentials')) })
    }
  }

  const validateForm = () => {
    const newErrors: Record<string, string> = {}
    if (!formData.email.trim()) {
      newErrors.email = t('emailRequired')
    } else if (!EMAIL_PATTERN.test(formData.email)) {
      newErrors.email = t('invalidEmail')
    }
    if (!formData.password) {
      newErrors.password = t('passwordRequired')
    }
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!validateForm()) return
    try {
      await login(formData.email, formData.password)
      goToDestination()
    } catch (error) {
      setErrors({ submit: apiErrorCode(error) === 'ACCOUNT_DEACTIVATED' ? t('accountDeactivated') : apiErrorMessage(error, t('invalidCredentials')) })
    }
  }

  const registerHref = next ? { pathname: '/register', query: { next } } : '/register'

  return (
    <AuthLayout
      showBrandPanel
      icon={<LogIn />}
      title={t('welcomeBack')}
      subtitle={methods.phone ? t('subtitlePhone') : t('subtitle')}
      footer={
        methods.email ? (
          <p>
            {t('noAccount')}{' '}
            <Link href={registerHref} className="font-semibold text-primary underline-offset-4 hover:underline">
              {t('createOne')}
            </Link>
          </p>
        ) : undefined
      }
    >
      {methods.phone && <PhoneSignIn onDone={goToDestination} />}

      {methods.google && (
        <GoogleSignIn
          className={methods.phone ? 'mt-6' : undefined}
          onCredential={handleGoogleLogin}
          onError={() => setErrors({ submit: t('googleFailed') })}
        />
      )}

      {staffOnly && !emailVisible && (
        <p className="text-center text-xs text-muted-foreground">
          <button type="button" className="underline-offset-4 hover:underline" onClick={() => setShowEmail(true)}>
            {t('staffSignIn')}
          </button>
        </p>
      )}

      {emailVisible && (
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {staffOnly && <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('staffSignInTitle')}</p>}
        <FormField id="email" label={t('emailLabel')} error={errors.email}>
          <Input
            {...fieldA11y('email', errors.email)}
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder={t('emailPlaceholder')}
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
          />
        </FormField>

        <FormField
          id="password"
          label={t('passwordLabel')}
          error={errors.password}
          action={
            <Link href="/password/forgot-password" className="text-sm font-semibold text-primary underline-offset-4 hover:underline">
              {t('forgotPassword')}
            </Link>
          }
        >
          <PasswordInput
            {...fieldA11y('password', errors.password)}
            autoComplete="current-password"
            value={formData.password}
            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
          />
        </FormField>

        {errors.submit && (
          <Alert variant="destructive">
            <AlertCircle />
            <AlertDescription>{errors.submit}</AlertDescription>
          </Alert>
        )}

        <Button type="submit" size="lg" className="w-full" variant={methods.phone ? 'outline' : 'default'} disabled={isLoading}>
          {isLoading ? (
            <>
              <Loader2 className="animate-spin" />
              {t('signingIn')}
            </>
          ) : (
            <>
              {t('signIn')}
              <ArrowRight />
            </>
          )}
        </Button>
      </form>
      )}

      {!emailVisible && errors.submit && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertDescription>{errors.submit}</AlertDescription>
        </Alert>
      )}
    </AuthLayout>
  )
}

export default function LoginPage() {
  return (
    <GoogleAuthProvider>
      <Suspense fallback={<AuthCardSkeleton />}>
        <LoginForm />
      </Suspense>
    </GoogleAuthProvider>
  )
}
