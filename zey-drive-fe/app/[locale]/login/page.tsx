"use client"

import { Suspense, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { AlertCircle, ArrowRight, Loader2, LogIn } from 'lucide-react'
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
import { apiErrorMessage } from '@/components/auth/api-error'

const DEFAULT_DESTINATION = '/practice'
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const next = getSafeNext(searchParams.get('next'))
  const { login, googleLogin, isLoading } = useAuthStore()
  const t = useTranslations('loginPage')

  const [formData, setFormData] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})

  const goToDestination = () => router.push(next ?? DEFAULT_DESTINATION)

  const handleGoogleLogin = async (credential: string) => {
    try {
      await googleLogin(credential)
      goToDestination()
    } catch (error) {
      setErrors({ submit: apiErrorMessage(error, t('invalidCredentials')) })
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
      setErrors({ submit: apiErrorMessage(error, t('invalidCredentials')) })
    }
  }

  const registerHref = next ? { pathname: '/register', query: { next } } : '/register'

  return (
    <AuthLayout
      showBrandPanel
      icon={<LogIn />}
      title={t('welcomeBack')}
      subtitle={t('subtitle')}
      footer={
        <p>
          {t('noAccount')}{' '}
          <Link href={registerHref} className="font-semibold text-primary underline-offset-4 hover:underline">
            {t('createOne')}
          </Link>
        </p>
      }
    >
      <GoogleSignIn
        onCredential={handleGoogleLogin}
        onError={() => setErrors({ submit: t('googleFailed') })}
      />

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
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

        <Button type="submit" size="lg" className="w-full" disabled={isLoading}>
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
