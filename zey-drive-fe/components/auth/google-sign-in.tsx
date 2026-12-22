"use client"

import { GoogleLogin, GoogleOAuthProvider, type CredentialResponse } from '@react-oauth/google'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'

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
  /** Extra classes for the outer box, e.g. "mt-6" to space it from the form above. */
  className?: string
}

// Google accepts a pixel width between 200 and 400 only ("100%" is rejected and the button
// falls back to a small default), so we measure the box and pass the pixels.
const MIN_BUTTON_WIDTH = 200
const MAX_BUTTON_WIDTH = 400

/** Google button followed by an "or continue with email" divider. Renders nothing without a client id. */
export function GoogleSignIn({ onCredential, onError, className = '' }: GoogleSignInProps) {
  const t = useTranslations('authCommon')
  const boxRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)

  useEffect(() => {
    const el = boxRef.current
    if (!el) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const measure = () => {
      const w = Math.floor(el.clientWidth)
      if (w > 0) setWidth(Math.min(MAX_BUTTON_WIDTH, Math.max(MIN_BUTTON_WIDTH, w)))
    }
    measure()
    // Re-measure after a resize, but not on every pixel: each new width reloads Google's button.
    const observer = new ResizeObserver(() => {
      clearTimeout(timer)
      timer = setTimeout(measure, 200)
    })
    observer.observe(el)
    return () => {
      clearTimeout(timer)
      observer.disconnect()
    }
  }, [])

  if (!GOOGLE_CLIENT_ID) return null

  const handleSuccess = (response: CredentialResponse) => {
    if (response.credential) onCredential(response.credential)
    else onError()
  }

  return (
    <div className={`mb-6 space-y-6 ${className}`.trim()}>
      <div ref={boxRef} className="flex min-h-11 w-full justify-center">
        {width > 0 && (
          <GoogleLogin
            key={width}
            onSuccess={handleSuccess}
            onError={onError}
            useOneTap={false}
            type="standard"
            theme="outline"
            size="large"
            text="continue_with"
            shape="pill"
            logo_alignment="center"
            width={String(width)}
          />
        )}
      </div>
      <div className="flex items-center gap-3 text-xs font-medium text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        {t('orContinueWithEmail')}
        <span className="h-px flex-1 bg-border" />
      </div>
    </div>
  )
}
