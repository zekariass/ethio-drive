"use client"

import { Suspense, useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { AlertCircle, ArrowRight, ChevronLeft, ChevronRight, Loader2, MapPin, UserPlus } from 'lucide-react'
import { Link, useRouter } from '@/i18n/routing'
import { useAuthStore, useComplianceStore, useJurisdictionLanguageStore } from '@/lib/store'
import type { Country, Jurisdiction } from '@/lib/types'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/common/state-views'
import { AuthCardSkeleton, AuthLayout } from '@/components/auth/auth-layout'
import { FormField, fieldA11y } from '@/components/auth/form-field'
import { PasswordInput } from '@/components/auth/password-input'
import { PasswordStrength } from '@/components/auth/password-strength'
import { GoogleAuthProvider, GoogleSignIn } from '@/components/auth/google-sign-in'
import { getSafeNext } from '@/components/auth/safe-next'
import { apiErrorMessage } from '@/components/auth/api-error'
import { cn } from '@/lib/utils'
import { useAuthMethods } from '@/lib/auth/use-auth-methods'

type Step = 'country' | 'jurisdiction' | 'form'

const STEP_ORDER: Step[] = ['country', 'jurisdiction', 'form']
const DEFAULT_DESTINATION = '/practice'
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function RegisterForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const next = getSafeNext(searchParams.get('next'))
  const { register, googleLogin, isLoading: authLoading } = useAuthStore()
  const t = useTranslations('registerPage')

  const {
    countries,
    jurisdictions,
    selectedCountry,
    selectedJurisdiction,
    isLoading: complianceLoading,
    error: complianceError,
    fetchCountries,
    fetchJurisdictions,
    selectCountry,
    selectJurisdiction,
    reset,
  } = useComplianceStore()

  const {
    selectedLanguageIds,
    fetchJurisdictionLanguages,
    reset: resetLanguages,
  } = useJurisdictionLanguageStore()

  const [step, setStep] = useState<Step>('country')
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  const handleCountrySelect = useCallback(async (country: Country) => {
    selectCountry(country)
    try {
      await fetchJurisdictions(country.id)
    } catch (error) {
      console.error('Failed to load jurisdictions', error)
    }
    const nextJurisdictions = useComplianceStore.getState().jurisdictions
    if (nextJurisdictions.length === 1) {
      selectJurisdiction(nextJurisdictions[0])
      await fetchJurisdictionLanguages(nextJurisdictions[0].id)
      setStep('form')
      return
    }
    setStep('jurisdiction')
  }, [selectCountry, fetchJurisdictions, selectJurisdiction, fetchJurisdictionLanguages])

  const handleJurisdictionSelect = async (jurisdiction: Jurisdiction) => {
    selectJurisdiction(jurisdiction)
    await fetchJurisdictionLanguages(jurisdiction.id)
    setStep('form')
  }

  /** Loads countries and skips the country step when there is only one. */
  const loadCountries = useCallback(() => {
    fetchCountries()
      .then(() => {
        const list = useComplianceStore.getState().countries
        if (list.length === 1) void handleCountrySelect(list[0])
      })
      .catch((error) => console.error('Failed to load countries', error))
  }, [fetchCountries, handleCountrySelect])

  useEffect(() => {
    loadCountries()
    return () => {
      reset()
      resetLanguages()
    }
  }, [loadCountries, reset, resetLanguages])

  const handleBack = () => {
    if (step === 'jurisdiction') { setStep('country'); selectCountry(null) }
    if (step === 'form') {
      selectJurisdiction(null)
      if (jurisdictions.length === 1) { setStep('country'); selectCountry(null) }
      else setStep('jurisdiction')
    }
  }

  const validateForm = () => {
    const newErrors: Record<string, string> = {}
    if (!formData.fullName.trim()) newErrors.fullName = t('fullNameRequired')
    if (!formData.email.trim()) newErrors.email = t('emailRequired')
    else if (!EMAIL_PATTERN.test(formData.email)) newErrors.email = t('invalidEmail')
    if (!formData.password) newErrors.password = t('passwordRequired')
    else if (formData.password.length < 8) newErrors.password = t('passwordMinLength')
    if (formData.password !== formData.confirmPassword) newErrors.confirmPassword = t('passwordsNoMatch')
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const goToDestination = () => router.push(next ?? DEFAULT_DESTINATION)

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!validateForm() || !selectedJurisdiction) return
    try {
      await register(formData.email, formData.password, formData.fullName, selectedJurisdiction.id, selectedLanguageIds)
      goToDestination()
    } catch (error) {
      setErrors({ submit: apiErrorMessage(error, t('registrationFailed')) })
    }
  }

  const handleGoogleLogin = async (credential: string) => {
    try {
      await googleLogin(credential, selectedJurisdiction?.id, selectedLanguageIds)
      goToDestination()
    } catch (error) {
      setErrors({ submit: apiErrorMessage(error, t('registrationFailed')) })
    }
  }

  const currentStepIndex = STEP_ORDER.indexOf(step)
  const subtitles: Record<Step, string> = {
    country: t('countryStepHint'),
    jurisdiction: t('jurisdictionStepHint'),
    form: t('formStepHint'),
  }
  const loginHref = next ? { pathname: '/login', query: { next } } : '/login'

  const renderLoadingRows = (label: string) => (
    <div className="space-y-2.5" role="status" aria-label={label}>
      {[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 w-full rounded-2xl" />)}
    </div>
  )

  const renderChoice = (key: number, label: string, onSelect: () => void, leading?: React.ReactNode) => (
    <button
      key={key}
      type="button"
      onClick={onSelect}
      className="group flex min-h-16 w-full items-center gap-4 rounded-2xl border border-border bg-card px-4 py-3 text-left transition-colors hover:border-primary/40 hover:bg-primary-soft/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {leading}
      <span className="flex-1 text-base font-semibold">{label}</span>
      <ChevronRight className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden />
    </button>
  )

  const renderStepper = () => (
    <div className="mb-6">
      <div className="flex gap-1.5" aria-hidden>
        {STEP_ORDER.map((s, i) => (
          <div
            key={s}
            className={cn('h-1.5 flex-1 rounded-full transition-colors duration-300', i <= currentStepIndex ? 'bg-primary' : 'bg-muted')}
          />
        ))}
      </div>
      <p className="mt-2 text-xs font-medium text-muted-foreground">
        {t('stepOf', { current: currentStepIndex + 1, total: STEP_ORDER.length })}
      </p>
    </div>
  )

  const renderCountryStep = () => {
    if (complianceLoading) return renderLoadingRows(t('loadingCountries'))
    if (complianceError && countries.length === 0) {
      return <ErrorState title={t('loadFailed')} onRetry={loadCountries} retryLabel={t('retry')} />
    }
    if (countries.length === 0) return <EmptyState icon={MapPin} title={t('noCountries')} />
    return (
      <div className="space-y-2.5">
        <h2 className="mb-3 text-sm font-semibold text-muted-foreground">{t('selectCountry')}</h2>
        {countries.map((country) =>
          renderChoice(country.id, country.name, () => void handleCountrySelect(country), (
            <span className="text-2xl leading-none" aria-hidden>{country.flagEmoji}</span>
          ))
        )}
      </div>
    )
  }

  const renderJurisdictionStep = () => (
    <div className="space-y-2.5">
      <Button type="button" variant="ghost" size="sm" onClick={handleBack} className="-ml-2 mb-1 h-10">
        <ChevronLeft />
        {t('back')}
      </Button>
      {complianceLoading ? (
        renderLoadingRows(t('loadingRegions'))
      ) : jurisdictions.length === 0 ? (
        <EmptyState icon={MapPin} title={t('noJurisdictions')} />
      ) : (
        <>
          <h2 className="mb-3 text-sm font-semibold text-muted-foreground">{t('selectJurisdiction')}</h2>
          {jurisdictions.map((jurisdiction) =>
            renderChoice(jurisdiction.id, jurisdiction.name, () => void handleJurisdictionSelect(jurisdiction))
          )}
        </>
      )}
    </div>
  )

  const renderFormStep = () => (
    <>
      <div className="mb-6 flex items-center gap-3 rounded-2xl bg-muted px-4 py-3">
        <span className="text-xl leading-none" aria-hidden>{selectedCountry?.flagEmoji}</span>
        <p className="min-w-0 flex-1 truncate text-sm font-semibold">
          {[selectedCountry?.name, selectedJurisdiction?.name].filter(Boolean).join(' · ')}
        </p>
        <Button type="button" variant="ghost" size="sm" onClick={handleBack} className="h-10 shrink-0 text-primary">
          {t('change')}
        </Button>
      </div>

      <GoogleSignIn
        onCredential={handleGoogleLogin}
        onError={() => setErrors({ submit: t('googleFailed') })}
      />

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <FormField id="fullName" label={t('fullNameLabel')} error={errors.fullName}>
          <Input
            {...fieldA11y('fullName', errors.fullName)}
            type="text"
            autoComplete="name"
            placeholder={t('fullNamePlaceholder')}
            value={formData.fullName}
            onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
          />
        </FormField>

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

        <FormField id="password" label={t('passwordLabel')} error={errors.password}>
          <PasswordInput
            {...fieldA11y('password', errors.password)}
            autoComplete="new-password"
            value={formData.password}
            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
          />
          {formData.password && !errors.password && <PasswordStrength password={formData.password} />}
        </FormField>

        <FormField id="confirmPassword" label={t('confirmPasswordLabel')} error={errors.confirmPassword}>
          <PasswordInput
            {...fieldA11y('confirmPassword', errors.confirmPassword)}
            autoComplete="new-password"
            value={formData.confirmPassword}
            onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
          />
        </FormField>

        {errors.submit && (
          <Alert variant="destructive">
            <AlertCircle />
            <AlertDescription>{errors.submit}</AlertDescription>
          </Alert>
        )}

        <Button type="submit" size="lg" className="w-full" disabled={authLoading}>
          {authLoading ? (
            <>
              <Loader2 className="animate-spin" />
              {t('creatingAccount')}
            </>
          ) : (
            <>
              {t('createAccountBtn')}
              <ArrowRight />
            </>
          )}
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          {t.rich('termsNote', {
            terms: (chunks) => <Link href="/terms" className="font-semibold text-foreground underline underline-offset-2">{chunks}</Link>,
            privacy: (chunks) => <Link href="/privacy" className="font-semibold text-foreground underline underline-offset-2">{chunks}</Link>,
          })}
        </p>
      </form>
    </>
  )

  return (
    <AuthLayout
      showBrandPanel
      icon={<UserPlus />}
      title={t('createAccount')}
      subtitle={subtitles[step]}
      footer={
        <p>
          {t('alreadyHaveAccount')}{' '}
          <Link href={loginHref} className="font-semibold text-primary underline-offset-4 hover:underline">
            {t('signIn')}
          </Link>
        </p>
      }
    >
      {renderStepper()}
      <div key={step} className="animate-fade-in">
        {step === 'country' && renderCountryStep()}
        {step === 'jurisdiction' && renderJurisdictionStep()}
        {step === 'form' && renderFormStep()}
      </div>
    </AuthLayout>
  )
}

/** Email sign-up exists only while learner email sign-in is on; phone and Google create accounts at sign-in. */
function RegisterGate() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { methods, loaded } = useAuthMethods()
  useEffect(() => {
    if (loaded && !methods.email) {
      const next = getSafeNext(searchParams.get('next'))
      router.replace(next ? { pathname: '/login', query: { next } } : '/login')
    }
  }, [loaded, methods.email, router, searchParams])
  if (!loaded || !methods.email) return <AuthCardSkeleton />
  return <RegisterForm />
}

export default function RegisterPage() {
  return (
    <GoogleAuthProvider>
      <Suspense fallback={<AuthCardSkeleton />}>
        <RegisterGate />
      </Suspense>
    </GoogleAuthProvider>
  )
}
