"use client"

import { useCallback, useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { ChevronLeft, ChevronRight, Flag, Loader2, Play } from 'lucide-react'
import { Link, useRouter } from '@/i18n/routing'
import { useAuthStore, useContentLanguageStore } from '@/lib/store'
import { learnApi, apiErrorText, type FlagView, type Page } from '@/lib/api/learn'
import { LanguageSwitcher } from '@/components/flags/language-switcher'
import { EmptyState, ErrorState } from '@/components/common/state-views'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'

const PAGE_SIZE = 20

export default function FlagsPage() {
  const t = useTranslations('flagsPage')
  const tl = useTranslations('learn')
  const tc = useTranslations('common')
  const router = useRouter()
  const { isAuthenticated } = useAuthStore()
  const language = useContentLanguageStore((s) => s.language)
  const [page, setPage] = useState(0)
  const [data, setData] = useState<Page<FlagView> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [removing, setRemoving] = useState<number | null>(null)

  const load = useCallback((p: number) => {
    learnApi.flags(p, PAGE_SIZE)
      .then((d) => { setError(null); setData(d); setPage(p) })
      .catch((e) => setError(apiErrorText(e) ?? ''))
  }, [])

  useEffect(() => {
    if (!isAuthenticated) { router.push('/login'); return }
    load(0)
  }, [isAuthenticated, router, load, language])

  const unflag = async (questionId: number) => {
    setRemoving(questionId)
    try {
      await learnApi.unflag(questionId)
      setData((d) => d ? { ...d, content: d.content.filter((f) => f.questionId !== questionId) } : d)
    } catch (e) {
      setError(apiErrorText(e) ?? '')
    } finally {
      setRemoving(null)
    }
  }

  if (!isAuthenticated) return null
  const items = data?.content ?? []
  const totalPages = data?.page.totalPages ?? 0

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-10">
      <header className="flex flex-col gap-4 animate-fade-up sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">{t('title')}</h1>
          <p className="mt-1 text-muted-foreground">{t('subtitle')}</p>
        </div>
        <LanguageSwitcher />
      </header>

      {error !== null && <ErrorState title={tc('somethingWrong')} description={error || undefined} onRetry={() => load(page)} retryLabel={tc('retry')} />}

      {!data && error === null && (
        <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}</div>
      )}

      {data && items.length === 0 && (
        <EmptyState
          icon={Flag}
          title={t('emptyTitle')}
          description={t('emptyBody')}
          action={<Button asChild><Link href="/practice/revision">{t('startPracticing')}</Link></Button>}
        />
      )}

      {items.length > 0 && (
        <ul className="space-y-3">
          {items.map((f) => (
            <li key={f.questionId} className="flex items-start gap-4 rounded-2xl border border-border bg-card p-4 shadow-card animate-fade-up">
              {f.mediaUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={f.mediaUrl} alt="" className="size-16 shrink-0 rounded-xl border border-border bg-white object-contain p-1" />
              ) : (
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-highlight-soft text-highlight-soft-foreground">
                  <Flag className="size-4 fill-current" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="font-semibold leading-relaxed">{f.text}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {f.topicId && (
                    <Button size="sm" variant="soft" asChild>
                      <Link href={`/revision/practice?topicId=${f.topicId}`}><Play />{tl('practiseTopic')}</Link>
                    </Button>
                  )}
                  <Button size="sm" variant="outline" onClick={() => void unflag(f.questionId)} disabled={removing === f.questionId}>
                    {removing === f.questionId ? <Loader2 className="animate-spin" /> : <Flag />}
                    {removing === f.questionId ? t('removing') : t('unflag')}
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {totalPages > 1 && (
        <nav className="flex items-center justify-between gap-3" aria-label={t('pagination')}>
          <Button variant="outline" onClick={() => load(page - 1)} disabled={page === 0}>
            <ChevronLeft />{t('previous')}
          </Button>
          <span className="text-sm text-muted-foreground tabular-nums">{t('pageNumber', { page: page + 1 })}</span>
          <Button variant="outline" onClick={() => load(page + 1)} disabled={page >= totalPages - 1}>
            {t('next')}<ChevronRight />
          </Button>
        </nav>
      )}
    </div>
  )
}
