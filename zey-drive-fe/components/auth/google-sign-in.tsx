"use client"

import { GoogleLogin, GoogleOAuthProvider, type CredentialResponse } from '@react-oauth/google'
import { useLocale, useTranslations } from 'next-intl'

export const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || ''

/** Wraps children in the Google OAuth provider when a client id is configured. */
export function GoogleAuthProvider({ children }: { children: React.ReactNode }) {
  const locale = useLocale()
  if (!GOOGLE_CLIENT_ID) return <>{children}</>
  return <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID} locale={locale}>{children}</GoogleOAuthProvider>
}

interface GoogleSignInProps {
  onCredential: (credential: string) => void
  onError: () => void
}

/** Google button followed by an "or continue with email" divider. Renders nothing without a client id. */
export function GoogleSignIn({ onCredential, onError }: GoogleSignInProps) {
  const t = useTranslations('authCommon')

  if (!GOOGLE_CLIENT_ID) return null

  const handleSuccess = (response: CredentialResponse) => {
    if (response.credential) onCredential(response.credential)
    else onError()
  }

  return (
    <div className="mb-6 space-y-6">
      <div className="flex min-h-11 justify-center [&>div]:w-full">
        <GoogleLogin
          onSuccess={handleSuccess}
          onError={onError}
          useOneTap={false}
          type="standard"
          theme="outline"
          size="large"
          text="continue_with"
          shape="pill"
          logo_alignment="center"
          width="100%"
        />
      </div>
      <div className="flex items-center gap-3 text-xs font-medium text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        {t('orContinueWithEmail')}
        <span className="h-px flex-1 bg-border" />
      </div>
    </div>
  )
}
