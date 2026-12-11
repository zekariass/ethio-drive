"use client"

import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { ArrowLeft, Check, CheckCircle2, ChevronLeft, ChevronRight, Loader2, MapPin, Plus, Trash2 } from 'lucide-react'
import { Link, useRouter } from '@/i18n/routing'
import { useAuthStore, useUserStore, useComplianceStore } from '@/lib/store'
import type { UserJurisdiction } from '@/lib/types'
import { EmptyState, ErrorState } from '@/components/common/state-views'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

const choiceClass = (selected: boolean) =>
  cn(
    'flex min-h-12 w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
    selected ? 'border-primary bg-primary-soft text-primary-soft-foreground' : 'border-border hover:bg-accent'
  )

export default function JurisdictionsPage() {
  const t = useTranslations('profile.jurisdictionsPage')
  const tc = useTranslations('common')
  const router = useRouter()
  const { isAuthenticated } = useAuthStore()
  const {
    jurisdictions,
    fetchJurisdictions,
    addJurisdiction,
    activateJurisdiction,
    removeJurisdiction,
    isLoading: userLoading,
    error,
  } = useUserStore()
  const {
    countries,
    jurisdictions: availableJurisdictions,
    selectedCountry,
    fetchCountries,
    fetchJurisdictions: fetchAvailableJurisdictions,
    selectCountry,
    isLoading: complianceLoading,
  } = useComplianceStore()

  const [showAddDialog, setShowAddDialog] = useState(false)
  const [selectedJurisdictionId, setSelectedJurisdictionId] = useState<number | null>(null)
  const [pendingRemoval, setPendingRemoval] = useState<UserJurisdiction | null>(null)

  useEffect(() => {
    if (!isAuthenticated) { router.push('/login'); return }
    fetchJurisdictions().catch(() => undefined)
  }, [isAuthenticated, router, fetchJurisdictions])

  if (!isAuthenticated) return null

  const reload = () => { fetchJurisdictions().catch(() => undefined) }

  const handleAddClick = async () => {
    setShowAddDialog(true)
    await fetchCountries().catch(() => undefined)
  }

  const handleCountrySelect = async (countryId: number) => {
    const country = countries.find((c) => c.id === countryId)
    if (country) {
      selectCountry(country)
      await fetchAvailableJurisdictions(countryId).catch(() => undefined)
    }
  }

  const closeDialog = () => {
    setShowAddDialog(false)
    setSelectedJurisdictionId(null)
    selectCountry(null)
  }

  const handleAddJurisdiction = async () => {
    if (!selectedJurisdictionId) return
    try {
      await addJurisdiction(selectedJurisdictionId)
      closeDialog()
      await fetchJurisdictions()
    } catch {
      // the store keeps the error message, shown above the list
    }
  }

  const handleActivate = (id: number) => { activateJurisdiction(id).catch(() => undefined) }

  const confirmRemove = async () => {
    if (!pendingRemoval) return
    const id = pendingRemoval.id
    setPendingRemoval(null)
    await removeJurisdiction(id).catch(() => undefined)
  }

  const filteredAvailable = availableJurisdictions.filter((j) => !jurisdictions.find((uj) => uj.jurisdictionId === j.id))

  const renderList = () => {
    if (userLoading && jurisdictions.length === 0) {
      return (
        <div className="space-y-2" aria-busy="true">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-2xl" />)}
        </div>
      )
    }
    if (jurisdictions.length === 0) {
      return <EmptyState icon={MapPin} title={t('emptyTitle')} description={t('emptyBody')} />
    }
    return (
      <ul className="space-y-2.5">
        {jurisdictions.map((j) => (
          <li
            key={j.id}
            className={cn(
              'flex items-center gap-3 rounded-2xl border bg-card p-4 shadow-card',
              j.isActive ? 'border-primary/40' : 'border-border'
            )}
          >
            <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl', j.isActive ? 'bg-primary-soft text-primary' : 'bg-muted text-muted-foreground')}>
              <MapPin className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{j.jurisdictionName}</p>
              <p className="text-sm text-muted-foreground">{j.countryName}</p>
            </div>
            {j.isActive ? (
              <Badge variant="success" className="shrink-0"><CheckCircle2 />{t('active')}</Badge>
            ) : (
              <div className="flex shrink-0 items-center gap-1">
                <Button size="sm" variant="soft" onClick={() => handleActivate(j.id)} disabled={userLoading}>
                  {t('activate')}
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => setPendingRemoval(j)}
                  disabled={userLoading}
                  aria-label={t('removeLabel', { name: j.jurisdictionName })}
                  className="text-muted-foreground hover:bg-destructive-soft hover:text-destructive"
                >
                  <Trash2 />
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
    )
  }

  const renderDialogBody = () => {
    if (complianceLoading && (selectedCountry ? availableJurisdictions.length === 0 : countries.length === 0)) {
      return (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-xl" />)}
        </div>
      )
    }
    if (!selectedCountry) {
      return (
        <div className="space-y-2">
          {countries.map((country) => (
            <button key={country.id} type="button" onClick={() => handleCountrySelect(country.id)} className={choiceClass(false)}>
              <span className="text-xl leading-none" aria-hidden>{country.flagEmoji}</span>
              <span className="flex-1 truncate font-semibold">{country.name}</span>
              <ChevronRight className="size-4 shrink-0 text-subtle-foreground" />
            </button>
          ))}
        </div>
      )
    }
    if (filteredAvailable.length === 0) {
      return <EmptyState icon={MapPin} title={t('allAdded', { country: selectedCountry.name })} className="py-8" />
    }
    return (
      <div className="space-y-2" role="radiogroup" aria-label={t('selectJurisdiction')}>
        {filteredAvailable.map((j) => {
          const selected = selectedJurisdictionId === j.id
          return (
            <button
              key={j.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setSelectedJurisdictionId(j.id)}
              className={choiceClass(selected)}
            >
              <span className="flex-1 truncate font-semibold">{j.name}</span>
              <span className={cn('flex size-5 shrink-0 items-center justify-center rounded-full border-2', selected ? 'border-primary bg-primary text-primary-foreground' : 'border-input')}>
                {selected && <Check className="size-3" strokeWidth={3} />}
              </span>
            </button>
          )
        })}
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5 pb-10">
      <header className="animate-fade-up">
        <Link href="/profile" className="mb-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" />
          {t('backToProfile')}
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold sm:text-3xl">{t('title')}</h1>
            <p className="mt-1 text-muted-foreground">{t('subtitle')}</p>
          </div>
          <Button onClick={handleAddClick}>
            <Plus />
            {t('add')}
          </Button>
        </div>
      </header>

      {error && !userLoading && (
        <ErrorState title={tc('somethingWrong')} description={error} onRetry={reload} retryLabel={tc('retry')} />
      )}

      <div className="animate-fade-up delay-1">{renderList()}</div>

      <Dialog open={showAddDialog} onOpenChange={(open) => { if (!open) closeDialog() }}>
        <DialogContent>
          <DialogHeader>
            {selectedCountry && (
              <button
                type="button"
                onClick={() => { selectCountry(null); setSelectedJurisdictionId(null) }}
                className="mb-1 inline-flex min-h-9 items-center gap-1 self-start text-sm font-semibold text-muted-foreground hover:text-foreground"
              >
                <ChevronLeft className="size-4" />
                {t('backToCountries')}
              </button>
            )}
            <DialogTitle>{selectedCountry ? t('selectJurisdiction') : t('selectCountry')}</DialogTitle>
            <DialogDescription>
              {selectedCountry ? t('chooseIn', { country: selectedCountry.name }) : t('whichCountry')}
            </DialogDescription>
          </DialogHeader>

          <div className="max-h-[50vh] overflow-y-auto">{renderDialogBody()}</div>

          <DialogFooter>
            <Button variant="outline" onClick={closeDialog}>{tc('cancel')}</Button>
            {selectedCountry && (
              <Button onClick={handleAddJurisdiction} disabled={!selectedJurisdictionId || userLoading}>
                {userLoading && <Loader2 className="animate-spin" />}
                {t('add')}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={pendingRemoval !== null} onOpenChange={(open) => { if (!open) setPendingRemoval(null) }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{t('removeTitle')}</DialogTitle>
            <DialogDescription>{t('removeBody', { name: pendingRemoval?.jurisdictionName ?? '' })}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingRemoval(null)}>{tc('cancel')}</Button>
            <Button variant="destructive" onClick={confirmRemove}>{t('remove')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
