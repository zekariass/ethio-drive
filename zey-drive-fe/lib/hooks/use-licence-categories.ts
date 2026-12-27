"use client"

import { useEffect, useMemo, useState } from 'react'
import { useLocale } from 'next-intl'
import api from '@/lib/api/client'
import { useAuthStore } from '@/lib/store/auth-store'
import type { LicenceCategory } from '@/lib/types'

/** Module-level cache per UI locale (names are resolved by the server). */
const cache = new Map<string, LicenceCategory[]>()
const EMPTY: LicenceCategory[] = []

/**
 * Merged categories: id of a switched-off category -> code of the one that replaced it. Only the id is saved
 * for a user, and a switched-off category is not in the list; the ids come from the database seed (V2).
 */
const RETIRED_LICENCES: Record<number, string> = {
  4: 'PUBLIC2', // TAXI2
  5: 'PUBLIC2', // PUBLIC1
  7: 'DRY2', // DRY1
  9: 'LIQUID2', // LIQUID1
}

function pickFallback(list: LicenceCategory[], currentId: number | null | undefined): number | null | undefined {
  if (list.some((c) => c.id === currentId)) return undefined
  const replacement = currentId != null ? RETIRED_LICENCES[currentId] : undefined
  const merged = replacement ? list.find((c) => c.code === replacement) : undefined
  return (merged ?? list.find((c) => c.isDefault) ?? list[0])?.id ?? null
}

/**
 * Active licence categories (`GET /api/v1/content/licence-categories`), plus the selected one
 * (persisted in the auth store). When the saved one is gone, picks the category it was merged into, else the default.
 */
export function useLicenceCategories() {
  const locale = useLocale()
  const { isAuthenticated, selectedLicenceCategoryId, setSelectedLicenceCategoryId } = useAuthStore()
  const [loaded, setLoaded] = useState<{ locale: string; list: LicenceCategory[] } | null>(null)

  const cached = cache.get(locale)
  const categories = useMemo(
    () => cached ?? (loaded && loaded.locale === locale ? loaded.list : EMPTY),
    [cached, loaded, locale],
  )
  const isLoading = !!(isAuthenticated && !cached && loaded?.locale !== locale)

  useEffect(() => {
    if (!isAuthenticated || cache.has(locale)) return
    let active = true
    api
      .get('/api/v1/content/licence-categories', { params: { lang: locale } })
      .then((response) => {
        const raw = response?.data?.data
        const list: LicenceCategory[] = Array.isArray(raw) ? raw : []
        cache.set(locale, list)
        if (active) setLoaded({ locale, list })
      })
      .catch(() => {
        if (active) setLoaded({ locale, list: [] })
      })
    return () => {
      active = false
    }
  }, [isAuthenticated, locale])

  // Keep the persisted selection valid.
  useEffect(() => {
    if (categories.length === 0) return
    const fallback = pickFallback(categories, useAuthStore.getState().selectedLicenceCategoryId)
    if (fallback !== undefined) setSelectedLicenceCategoryId(fallback)
  }, [categories, setSelectedLicenceCategoryId])

  const selected = categories.find((c) => c.id === selectedLicenceCategoryId) ?? null
  return { categories, selected, selectedId: selectedLicenceCategoryId, setSelectedId: setSelectedLicenceCategoryId, isLoading }
}
