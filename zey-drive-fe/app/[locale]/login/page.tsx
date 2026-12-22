"use client"

import { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { AlertCircle, ArrowRight, Loader2, LogIn, Mail, MessageSquareText, Smartphone } from 'lucide-react'
import { Link, useRouter } from '@/i18n/routing'
import { useAuthStore } from '@/lib/store'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AuthCardSkeleton, AuthLayout } from '@/components/auth/auth-layout'
import { FormField, fieldA11y } from '@/components/auth/form-field'
import { PasswordInput } from '@/components/auth/password-input'
import { GOOGLE_CLIENT_ID, GoogleAuthProvider, GoogleSignIn } from '@/components/auth/google-sign-in'
import { getSafeNext } from '@/components/auth/safe-next'
import { apiErrorCode, apiErrorMessage } from '@/components/auth/api-error'
import { normalizeEthiopianMobile, useAuthMethods } from '@/lib/auth/use-auth-methods'

const DEFAULT_DESTINATION = '/practice'
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type CodeStepChange = (onCodeStep: boolean) => void

/** Phone number → 6-digit SMS code (SMS Ethiopia). The account is created on first sign-in. */
function PhoneSignIn({ onDone, onStepChange }: { onDone: () => void; onStepChange?: CodeStepChange }) {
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
      onStepChange?.(true)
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
        <button type="button" className="font-semibold text-primary underline-offset-4 hover:underline" onClick={() => { setSentTo(null); setError(null); onStepChange?.(false) }}>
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

/**
 * Email → 6-digit code sent by email. The account is created on first sign-in.
 * Store-review accounts (server answers "password") and staff get a password step instead.
 */
function EmailSignIn({ onDone, onStepChange }: { onDone: () => void; onStepChange?: CodeStepChange }) {
  const t = useTranslations('loginPage')
  const tc = useTranslations('common')
  const { requestEmailCode, verifyEmailCode, login, isLoading } = useAuthStore()
  const [email, setEmail] = useState('')
  const [step, setStep] = useState<'email' | 'code' | 'password'>('email')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [cooldown, setCooldown] = useState(0)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (cooldown <= 0) return
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(id)
  }, [cooldown])

  const goToStep = (next: 'email' | 'code' | 'password') => {
    setStep(next)
    setError(null)
    onStepChange?.(next !== 'email')
  }

  const send = async (address: string) => {
    setError(null)
    setSending(true)
    try {
      const result = await requestEmailCode(address)
      setCode('')
      setPassword('')
      if (result.method === 'password') {
        goToStep('password')
      } else {
        setCooldown(result.resendCooldownSeconds)
        goToStep('code')
      }
    } catch (e) {
      setError(apiErrorMessage(e, t('sendCodeFailed')))
    } finally {
      setSending(false)
    }
  }

  const submitEmail = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault()
    const address = email.trim()
    if (!address) {
      setError(t('emailRequired'))
      return
    }
    if (!EMAIL_PATTERN.test(address)) {
      setError(t('invalidEmail'))
      return
    }
    setEmail(address)
    await send(address)
  }

  const submitCode = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (code.length !== 6) return
    setError(null)
    try {
      await verifyEmailCode(email, code)
      onDone()
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status
      const errorCode = apiErrorCode(err)
      if (errorCode === 'ACCOUNT_DEACTIVATED') setError(t('accountDeactivated'))
      // 400 here means "This account signs in with its password." (staff): ask for the password.
      else if (status === 400 && errorCode !== 'VALIDATION_ERROR') goToStep('password')
      else setError(status === 401 ? t('codeInvalid') : apiErrorMessage(err, t('codeInvalid')))
    }
  }

  const submitPassword = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!password) {
      setError(t('passwordRequired'))
      return
    }
    setError(null)
    try {
      await login(email, password)
      onDone()
    } catch (err) {
      setError(apiErrorCode(err) === 'ACCOUNT_DEACTIVATED' ? t('accountDeactivated') : apiErrorMessage(err, t('invalidCredentials')))
    }
  }

  const errorBox = error && (
    <Alert variant="destructive">
      <AlertCircle />
      <AlertDescription>{error}</AlertDescription>
    </Alert>
  )

  const changeEmailButton = (
    <button type="button" className="font-semibold text-primary underline-offset-4 hover:underline" onClick={() => goToStep('email')}>
      {t('changeEmail')}
    </button>
  )

  if (step === 'email') {
    return (
      <form onSubmit={submitEmail} noValidate className="space-y-4">
        <FormField id="login-email" label={t('emailLabel')}>
          <Input
            {...fieldA11y('login-email', undefined)}
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder={t('emailPlaceholder')}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </FormField>
        {errorBox}
        <Button type="submit" size="lg" className="w-full" variant="outline" disabled={sending}>
          {sending ? <Loader2 className="animate-spin" /> : <Mail />}
          {tc('continue')}
        </Button>
      </form>
    )
  }

  if (step === 'password') {
    return (
      <form onSubmit={submitPassword} noValidate className="space-y-4">
        <p className="text-sm text-muted-foreground">{t('passwordFor', { email })}</p>
        <FormField
          id="login-email-password"
          label={t('passwordLabel')}
          action={
            <Link href="/password/forgot-password" className="text-sm font-semibold text-primary underline-offset-4 hover:underline">
              {t('forgotPassword')}
            </Link>
          }
        >
          <PasswordInput
            {...fieldA11y('login-email-password', undefined)}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoFocus
          />
        </FormField>
        {errorBox}
        <Button type="submit" size="lg" className="w-full" disabled={isLoading}>
          {isLoading ? <Loader2 className="animate-spin" /> : <ArrowRight />}
          {isLoading ? t('signingIn') : t('signIn')}
        </Button>
        <div className="text-sm">{changeEmailButton}</div>
      </form>
    )
  }

  return (
    <form onSubmit={submitCode} noValidate className="space-y-4">
      <p className="text-sm text-muted-foreground">{t('emailCodeSent', { email })}</p>
      <FormField id="email-otp" label={t('codeLabel')}>
        <Input
          {...fieldA11y('email-otp', undefined)}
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
        {isLoading ? <Loader2 className="animate-spin" /> : <Mail />}
        {t('verifyCode')}
      </Button>
      <div className="flex items-center justify-between text-sm">
        {changeEmailButton}
        <button
          type="button"
          className="font-semibold text-primary underline-offset-4 hover:underline disabled:text-muted-foreground disabled:no-underline"
          disabled={cooldown > 0 || sending}
          onClick={() => void send(email)}
        >
          {cooldown > 0 ? t('resendIn', { seconds: cooldown }) : t('resendCode')}
        </button>
      </div>
    </form>
  )
}

/** "or continue with email" line, for when the Google button (which draws its own) is not shown. */
function OrEmailDivider() {
  const t = useTranslations('authCommon')
  return (
    <div className="my-6 flex items-center gap-3 text-xs font-medium text-muted-foreground">
      <span className="h-px flex-1 bg-border" />
      {t('orContinueWithEmail')}
      <span className="h-px flex-1 bg-border" />
    </div>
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
  // Learner email + password sign-in is off; staff still sign in to the backoffice with email + password.
  const staffOnly = !methods.email
  const [showEmail, setShowEmail] = useState(false)
  const emailVisible = !staffOnly || showEmail || next?.startsWith('/backoffice')
  // Learners: email + 6-digit code, shown unless the staff password form is open.
  const emailCodeVisible = methods.emailCode && !emailVisible
  // While one method is on its code/password step, the other methods are hidden.
  const [activeFlow, setActiveFlow] = useState<'phone' | 'email' | null>(null)
  const flowStep = (flow: 'phone' | 'email') => (onCodeStep: boolean) => setActiveFlow(onCodeStep ? flow : null)
  const googleShown = methods.google && !!GOOGLE_CLIENT_ID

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
      subtitle={
        methods.phone && emailCodeVisible ? t('subtitlePhoneOrEmail')
          : methods.phone ? t('subtitlePhone')
            : emailCodeVisible ? t('subtitleEmail')
              : t('subtitle')
      }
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
      {methods.phone && activeFlow !== 'email' && <PhoneSignIn onDone={goToDestination} onStepChange={flowStep('phone')} />}

      {methods.google && !activeFlow && (
        <GoogleSignIn
          className={methods.phone ? 'mt-6' : undefined}
          onCredential={handleGoogleLogin}
          onError={() => setErrors({ submit: t('googleFailed') })}
        />
      )}

      {emailCodeVisible && activeFlow !== 'phone' && (
        <>
          {methods.phone && !googleShown && !activeFlow && <OrEmailDivider />}
          <EmailSignIn onDone={goToDestination} onStepChange={flowStep('email')} />
        </>
      )}

      {staffOnly && !emailVisible && !activeFlow && (
        <p className={`text-center text-xs text-muted-foreground${emailCodeVisible ? ' mt-6' : ''}`}>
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
