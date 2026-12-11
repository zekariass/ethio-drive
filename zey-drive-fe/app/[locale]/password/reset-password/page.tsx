"use client"

import { Suspense, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { AlertCircle, ArrowRight, Check, Loader2, LockKeyhole, ShieldCheck, X } from 'lucide-react'
import axios from 'axios'
import { Link, useRouter } from '@/i18n/routing'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { AuthCardSkeleton, AuthLayout } from '@/components/auth/auth-layout'
import { FormField, fieldA11y } from '@/components/auth/form-field'
import { PasswordInput } from '@/components/auth/password-input'
import { PasswordStrength } from '@/components/auth/password-strength'
import { apiErrorMessage } from '@/components/auth/api-error'
import { cn } from '@/lib/utils'

const REDIRECT_DELAY_MS = 3000

function ResetPasswordForm() {
  const t = useTranslations('resetPasswordPage')
  const router = useRouter()
  const searchParams = useSearchParams()
  const token = searchParams.get('token')

  const [formData, setFormData] = useState({ password: '', confirmPassword: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [isLoading, setIsLoading] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)
  const redirectTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (redirectTimer.current) clearTimeout(redirectTimer.current)
  }, [])

  const validateForm = () => {
    const newErrors: Record<string, string> = {}
    if (!formData.password) {
      newErrors.password = t('passwordRequired')
    } else if (formData.password.length < 8) {
      newErrors.password = t('passwordMinLength')
    }
    if (!formData.confirmPassword) {
      newErrors.confirmPassword = t('confirmRequired')
    } else if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = t('passwordsNoMatch')
    }
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!token) return
    if (!validateForm()) return

    setIsLoading(true)
    setErrors({})

    try {
      const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || ''
      await axios.post(`${apiBaseUrl}/api/v1/auth/reset-password`, {
        token,
        newPassword: formData.password,
      })
      setIsSuccess(true)
      redirectTimer.current = setTimeout(() => router.push('/login'), REDIRECT_DELAY_MS)
    } catch (err) {
      console.error('Reset password error:', err)
      setErrors({ submit: apiErrorMessage(err, t('resetFailed')) })
    } finally {
      setIsLoading(false)
    }
  }

  const passwordsMatch = formData.confirmPassword.length > 0 && formData.password === formData.confirmPassword

  if (isSuccess) {
    return (
      <AuthLayout icon={<ShieldCheck />} title={t('successTitle')} subtitle={t('successSubtitle')}>
        <div className="space-y-5 animate-scale-in">
          <Alert variant="success">
            <ShieldCheck />
            <AlertDescription>{t('successBody')}</AlertDescription>
          </Alert>
          <Button asChild size="lg" className="w-full">
            <Link href="/login">
              {t('goToSignIn')}
              <ArrowRight />
            </Link>
          </Button>
          <p className="text-center text-xs text-muted-foreground" aria-live="polite">{t('redirecting')}</p>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      icon={<LockKeyhole />}
      title={t('title')}
      subtitle={t('subtitle')}
      footer={
        <p>
          {t('rememberPassword')}{' '}
          <Link href="/login" className="font-semibold text-primary underline-offset-4 hover:underline">
            {t('signIn')}
          </Link>
        </p>
      }
    >
      {!token && (
        <Alert variant="destructive" className="mb-6">
          <AlertCircle />
          <div>
            <AlertTitle>{t('invalidTokenTitle')}</AlertTitle>
            <AlertDescription>
              {t('invalidTokenBody')}{' '}
              <Link href="/password/forgot-password" className="font-semibold underline underline-offset-2">
                {t('requestNewLink')}
              </Link>
            </AlertDescription>
          </div>
        </Alert>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <FormField id="password" label={t('newPasswordLabel')} error={errors.password}>
          <PasswordInput
            {...fieldA11y('password', errors.password)}
            autoComplete="new-password"
            value={formData.password}
            onChange={(e) => {
              setFormData({ ...formData, password: e.target.value })
              setErrors({ ...errors, password: '' })
            }}
          />
          {formData.password && <PasswordStrength password={formData.password} showRequirements />}
        </FormField>

        <FormField id="confirmPassword" label={t('confirmPasswordLabel')} error={errors.confirmPassword}>
          <PasswordInput
            {...fieldA11y('confirmPassword', errors.confirmPassword)}
            autoComplete="new-password"
            value={formData.confirmPassword}
            onChange={(e) => {
              setFormData({ ...formData, confirmPassword: e.target.value })
              setErrors({ ...errors, confirmPassword: '' })
            }}
          />
          {formData.confirmPassword && !errors.confirmPassword && (
            <p
              aria-live="polite"
              className={cn('flex items-center gap-1.5 text-sm font-medium', passwordsMatch ? 'text-success' : 'text-muted-foreground')}
            >
              {passwordsMatch ? <Check className="size-4" aria-hidden /> : <X className="size-4" aria-hidden />}
              {passwordsMatch ? t('passwordsMatch') : t('passwordsNotYet')}
            </p>
          )}
        </FormField>

        {errors.submit && (
          <Alert variant="destructive">
            <AlertCircle />
            <AlertDescription>{errors.submit}</AlertDescription>
          </Alert>
        )}

        <Button type="submit" size="lg" className="w-full" disabled={isLoading || !token}>
          {isLoading ? (
            <>
              <Loader2 className="animate-spin" />
              {t('resetting')}
            </>
          ) : (
            <>
              {t('resetButton')}
              <ArrowRight />
            </>
          )}
        </Button>
      </form>
    </AuthLayout>
  )
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<AuthCardSkeleton />}>
      <ResetPasswordForm />
    </Suspense>
  )
}
