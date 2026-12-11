"use client"

import { useEffect } from 'react'
import { useRouter } from '@/i18n/routing'

/** /backoffice/billing → Packages. */
export default function BillingIndex() {
  const router = useRouter()
  useEffect(() => {
    router.replace('/backoffice/billing/packages')
  }, [router])
  return null
}
