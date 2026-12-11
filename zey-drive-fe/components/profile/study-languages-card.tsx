"use client"

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Check, Languages, Loader2, Plus, Trash2 } from 'lucide-react'
import { useAuthStore, useJurisdictionLanguageStore } from '@/lib/store'
import { useUserLanguageStore } from '@/lib/store/user-language-store'
import userLanguagesApi from '@/lib/api/user-languages'
import { isLocale, localeNames } from '@/i18n/config'
import { EmptyState, ErrorState } from '@/components/common/state-views'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

function languageLabel(code: string, displayName: string): string {
  return isLocale(code) ? localeNames[code] : displayName
}

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback
}

/** Languages the learner studies questions in (content languages), with add and remove. */
export function StudyLanguagesCard() {
  const t = useTranslations('profilePage')
  const tc = useTranslations('common')
  const user = useAuthStore((s) => s.user)
  const refreshUser = useAuthStore((s) => s.refreshUser)
  const { languages: jurisdictionLanguages, fetchJurisdictionLanguages } = useJurisdictionLanguageStore()
  const { isLoading, error, setLoading, setError } = useUserLanguageStore()

  const [dialogOpen, setDialogOpen] = useState(false)
  const [isAdding, setIsAdding] = useState(false)
  const [selectedIds, setSelectedIds] = useState<number[]>([])

  const jurisdictionId = user?.activeJurisdictionId
  const userLanguages = user?.userLanguages ?? []
  const available = jurisdictionLanguages.filter((jl) => !userLanguages.some((ul) => ul.language.id === jl.id))

  const openDialog = () => {
    setSelectedIds([])
    setDialogOpen(true)
    if (jurisdictionId) fetchJurisdictionLanguages(jurisdictionId).catch(() => undefined)
  }

  const toggle = (id: number) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))

  const handleAdd = async () => {
    if (selectedIds.length === 0 || !jurisdictionId) return
    setIsAdding(true)
    setLoading(true)
    try {
      await userLanguagesApi.bulkCreate({ jurisdictionId, languageIds: selectedIds })
      await refreshUser()
      setError(null)
      setDialogOpen(false)
      setSelectedIds([])
    } catch (err) {
      setError(errorMessage(err, t('languageAddFailed')))
    } finally {
      setLoading(false)
      setIsAdding(false)
    }
  }

  const handleDelete = async (id: number) => {
    setLoading(true)
    try {
      await userLanguagesApi.delete(id)
      await refreshUser()
      setError(null)
    } catch (err) {
      setError(errorMessage(err, t('languageRemoveFailed')))
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <Languages className="size-5" />
          </span>
          <div>
            <h2 className="font-bold">{t('studyLanguages')}</h2>
            <p className="text-sm text-muted-foreground">{t('studyLanguagesHint')}</p>
          </div>
        </div>
        <Button size="sm" variant="soft" onClick={openDialog} disabled={!jurisdictionId} className="shrink-0">
          <Plus />
          {t('addLanguage')}
        </Button>
      </div>

      {error && <ErrorState title={tc('somethingWrong')} description={error} className="mb-3" />}

      {userLanguages.length === 0 ? (
        <EmptyState icon={Languages} title={t('noLanguages')} description={t('noLanguagesHint')} className="py-8" />
      ) : (
        <ul className="space-y-2">
          {userLanguages.map((info) => (
            <li key={info.id} className="flex items-center justify-between gap-3 rounded-xl border border-border px-4 py-2.5">
              <div className="min-w-0">
                <p className="font-semibold" lang={info.language.code}>{languageLabel(info.language.code, info.language.displayName)}</p>
                <p className="text-xs text-muted-foreground">{info.language.name}</p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => handleDelete(info.id)}
                disabled={isLoading}
                aria-label={t('removeLanguage', { language: info.language.name })}
                className="text-muted-foreground hover:bg-destructive-soft hover:text-destructive"
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('addLanguagesTitle')}</DialogTitle>
            <DialogDescription>
              {selectedIds.length > 0 ? t('selectedCount', { count: selectedIds.length }) : t('addLanguagesHint')}
            </DialogDescription>
          </DialogHeader>

          {available.length === 0 ? (
            <EmptyState icon={Languages} title={t('allLanguagesAdded')} className="py-8" />
          ) : (
            <div className="max-h-72 space-y-2 overflow-y-auto" role="group" aria-label={t('addLanguagesTitle')}>
              {available.map((lang) => {
                const selected = selectedIds.includes(lang.id)
                return (
                  <button
                    key={lang.id}
                    type="button"
                    role="checkbox"
                    aria-checked={selected}
                    onClick={() => toggle(lang.id)}
                    className={cn(
                      'flex min-h-12 w-full items-center gap-3 rounded-xl border px-4 py-2.5 text-left transition-colors',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      selected ? 'border-primary bg-primary-soft' : 'border-border hover:bg-accent'
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold" lang={lang.code}>{languageLabel(lang.code, lang.displayName)}</span>
                      <span className="block text-xs text-muted-foreground">{lang.name}</span>
                    </span>
                    <span
                      className={cn(
                        'flex size-5 shrink-0 items-center justify-center rounded-md border-2',
                        selected ? 'border-primary bg-primary text-primary-foreground' : 'border-input'
                      )}
                    >
                      {selected && <Check className="size-3.5" strokeWidth={3} />}
                    </span>
                  </button>
                )
              })}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>{tc('cancel')}</Button>
            <Button onClick={handleAdd} disabled={selectedIds.length === 0 || isAdding}>
              {isAdding && <Loader2 className="animate-spin" />}
              {isAdding ? t('adding') : t('addSelected', { count: selectedIds.length })}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
