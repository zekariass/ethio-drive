"use client"

import { useEffect, useState } from 'react'
import api from '@/lib/api/client'

/** Sign-in methods the server allows (GET /api/v1/auth/methods). */
export interface AuthMethods {
  phone: boolean
  google: boolean
  apple: boolean
  /** Old learner email + password sign-up; stays off. Staff still sign in with email + password. */
  email: boolean
  /** Email + 6-digit code (store-review accounts get a password step instead). */
  emailCode: boolean
  guest: boolean
}

const DEFAULTS: AuthMethods = { phone: true, google: true, apple: true, email: false, emailCode: false, guest: false }

let cache: AuthMethods | null = null

/** Loads once per page load; until then the defaults apply (phone + Google, both email methods off). */
export function useAuthMethods(): { methods: AuthMethods; loaded: boolean } {
  const [methods, setMethods] = useState<AuthMethods>(cache ?? DEFAULTS)
  const [loaded, setLoaded] = useState(cache != null)

  useEffect(() => {
    if (cache) return
    let cancelled = false
    api
      .get('/api/v1/auth/methods')
      .then((res) => {
        const d = (res.data?.data ?? {}) as Partial<AuthMethods>
        cache = { ...DEFAULTS, ...d }
        if (!cancelled) setMethods(cache)
      })
      .catch(() => { /* keep defaults */ })
      .finally(() => { if (!cancelled) setLoaded(true) })
    return () => { cancelled = true }
  }, [])

  return { methods, loaded }
}

/** 09…, 9…, 07…, +2519…, 2517… → "2519XXXXXXXX" / "2517XXXXXXXX"; null when not an Ethiopian mobile number. */
export function normalizeEthiopianMobile(raw: string): string | null {
  const digits = raw.replace(/[^\d]/g, '')
  const m = /^(?:251|0)?([79]\d{8})$/.exec(digits)
  return m ? `251${m[1]}` : null
}
