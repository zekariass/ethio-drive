"use client"

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { BookOpen, CheckCircle2, ChevronDown, ChevronRight, Flag, FolderOpen, Layers, Lock } from 'lucide-react'
import { Link, useRouter } from '@/i18n/routing'
import { useAuthStore } from '@/lib/store/auth-store'
import { useContentLanguageStore } from '@/lib/store/content-language-store'
import { usePremium } from '@/lib/hooks/use-premium'
import { learnApi, apiErrorText, type Topic, type TopicProgress } from '@/lib/api/learn'
import { LanguageSwitcher as ContentLanguageChips } from '@/components/flags/language-switcher'
import { ProgressRing } from '@/components/common/progress-ring'
import { EmptyState, ErrorState } from '@/components/common/state-views'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

interface Stats { answered: number; correct: number; total: number }

function sumStats(ids: number[], byTopic: Map<number, TopicProgress>, fallbackTotal: number): Stats {
  let answered = 0, correct = 0, total = 0
  for (const id of ids) {
    const p = byTopic.get(id)
    if (p) { answered += p.answered; correct += p.correct; total += p.total }
  }
  return { answered, correct, total: total || fallbackTotal }
}

export default function TopicsPage() {
  const t = useTranslations('learn')
  const tc = useTranslations('common')
  const tb = useTranslations('book')
  const th = useTranslations('home')
  const router = useRouter()
  const { isAuthenticated, selectedLicenceCategoryId } = useAuthStore()
  const language = useContentLanguageStore((s) => s.language)
  const { isPremium } = usePremium()

  const [topics, setTopics] = useState<Topic[] | null>(null)
  const [progress, setProgress] = useState<TopicProgress[]>([])
  const [error, setError] = useState<string | null>(null)
  /** Phones and tablets: topics whose sub-topic list is open. */
  const [expanded, setExpanded] = useState<number[]>([])

  const load = useCallback(() => {
    Promise.all([learnApi.topics(selectedLicenceCategoryId), learnApi.progress().catch(() => [] as TopicProgress[])])
      .then(([tree, prog]) => { setError(null); setTopics(tree); setProgress(prog) })
      .catch((e) => setError(apiErrorText(e) ?? ''))
  }, [selectedLicenceCategoryId])

  useEffect(() => {
    if (!isAuthenticated) { router.push('/login'); return }
    load()
  }, [isAuthenticated, router, load, language])

  const byTopic = useMemo(() => new Map(progress.map((p) => [p.topicId, p])), [progress])

  const rows = useMemo(() => (topics ?? []).map((topic) => {
    const children = topic.children ?? []
    const ids = [topic.id, ...children.map((c) => c.id)]
    const fallbackTotal = topic.questionCount ?? children.reduce((s, c) => s + (c.questionCount ?? 0), 0)
    return { topic, children, stats: sumStats(ids, byTopic, fallbackTotal) }
  }), [topics, byTopic])

  const completed = rows.filter((r) => r.stats.total > 0 && r.stats.answered >= r.stats.total).length

  const open = (topic: Topic, free: boolean) => {
    if (!free && !isPremium) { router.push('/pricing?reason=subscription_required'); return }
    router.push(`/revision/practice?topicId=${topic.id}`)
  }

  if (!isAuthenticated) return null

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between animate-fade-up">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold sm:text-3xl">{t('topicsTitle')}</h1>
          <p className="mt-1 text-muted-foreground">{t('topicsSubtitle')}</p>
        </div>
        <ContentLanguageChips />
      </header>

      {topics && rows.length > 0 && (
        <div className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4 shadow-card animate-fade-up delay-1">
          <ProgressRing value={(completed / Math.max(rows.length, 1)) * 100} size={52} />
          <div>
            <p className="font-bold">{t('topicsCompleted', { completed, total: rows.length })}</p>
            <p className="text-sm text-muted-foreground">{t('topicsHint')}</p>
          </div>
        </div>
      )}

      {error !== null && <ErrorState title={tc('somethingWrong')} description={error || undefined} onRetry={() => { setError(null); setTopics(null); load() }} retryLabel={tc('retry')} />}

      {topics === null && error === null && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-36 rounded-2xl" />)}
        </div>
      )}

      {topics && rows.length === 0 && (
        <EmptyState icon={FolderOpen} title={t('noTopicsTitle')} description={t('noTopicsBody')} />
      )}

      {topics && rows.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map(({ topic, children, stats }, idx) => {
            const free = topic.isFree === true
            const locked = !free && !isPremium
            // Paid topic with a free child (e.g. Traffic signs → Warning signs): no Premium lock on the card.
            const partlyFree = locked && children.some((c) => c.isFree === true)
            const pct = stats.total > 0 ? Math.round((Math.min(stats.answered, stats.total) / stats.total) * 100) : 0
            const done = stats.total > 0 && stats.answered >= stats.total
            const accuracy = stats.answered > 0 ? Math.round((stats.correct / stats.answered) * 100) : null
            const Icon = done ? CheckCircle2 : children.length > 0 ? Layers : BookOpen
            return (
              <article
                key={topic.id}
                className={cn(
                  'flex flex-col rounded-2xl border bg-card shadow-card animate-fade-up',
                  done ? 'border-success/30' : 'border-border',
                )}
                style={{ animationDelay: `${Math.min(idx, 10) * 40}ms` }}
              >
                <button
                  type="button"
                  onClick={() => open(topic, free)}
                  className="group flex items-start gap-4 rounded-2xl p-4 text-left transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-5"
                >
                  <span className={cn(
                    'flex size-12 shrink-0 items-center justify-center rounded-2xl',
                    done ? 'bg-success-soft text-success' : locked && !partlyFree ? 'bg-muted text-subtle-foreground' : 'bg-primary-soft text-primary',
                  )}>
                    <Icon className="size-6" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-start justify-between gap-2 max-lg:flex-col max-lg:gap-1.5">
                      <span className={cn('font-bold leading-snug', locked && !partlyFree ? 'text-muted-foreground' : 'group-hover:text-primary')}>{topic.name}</span>
                      {partlyFree ? (
                        <Badge variant="soft" className="shrink-0">{tb('partlyFree')}</Badge>
                      ) : locked ? (
                        <Badge variant="highlight-soft" className="shrink-0"><Lock />{tc('premium')}</Badge>
                      ) : free && !isPremium ? (
                        <Badge variant="soft" className="shrink-0">{tc('free')}</Badge>
                      ) : null}
                    </span>
                    <span className="mt-3 block space-y-1.5">
                      <Progress value={pct} indicatorClassName={done ? 'bg-success' : undefined} />
                      <span className="flex items-center justify-between text-xs text-muted-foreground">
                        <span className="tabular-nums">{t('answeredOf', { answered: Math.min(stats.answered, stats.total), total: stats.total })}</span>
                        {accuracy !== null && <span className="font-semibold tabular-nums">{t('accuracy', { value: accuracy })}</span>}
                      </span>
                    </span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 self-center text-subtle-foreground transition-transform group-hover:translate-x-0.5" />
                </button>

                {children.length > 0 && (
                  <button
                    type="button"
                    aria-expanded={expanded.includes(topic.id)}
                    onClick={() => setExpanded((x) => (x.includes(topic.id) ? x.filter((i) => i !== topic.id) : [...x, topic.id]))}
                    className="mt-auto flex min-h-11 items-center justify-between gap-2 border-t border-border px-4 text-sm font-semibold text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-5 lg:hidden"
                  >
                    {t('subtopics', { count: children.length })}
                    <ChevronDown className={cn('size-4 shrink-0 transition-transform', expanded.includes(topic.id) && 'rotate-180')} />
                  </button>
                )}
                {children.length > 0 && (
                  <ul className={cn('mx-4 mb-4 divide-y divide-border rounded-xl border border-border bg-muted/30 sm:mx-5', !expanded.includes(topic.id) && 'max-lg:hidden')}>
                    {children.map((child) => {
                      const childFree = free || child.isFree === true
                      const childLocked = !childFree && !isPremium
                      const s = sumStats([child.id], byTopic, child.questionCount ?? 0)
                      return (
                        <li key={child.id}>
                          <button
                            type="button"
                            onClick={() => open(child, childFree)}
                            className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            {childLocked && <Lock className="size-3.5 shrink-0 text-subtle-foreground" />}
                            <span className="min-w-0 flex-1 truncate font-semibold">{child.name}</span>
                            <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{Math.min(s.answered, s.total)}/{s.total}</span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </article>
            )
          })}
        </div>
      )}

      <Link
        href="/practice/flags"
        className="flex min-h-16 items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 shadow-card active:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-highlight-soft text-highlight-soft-foreground"><Flag className="size-5" /></span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{th('savedTitle')}</span>
          <span className="block text-sm text-muted-foreground">{th('savedBody')}</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-subtle-foreground" />
      </Link>

      <p className="text-sm text-muted-foreground max-lg:hidden">
        {t('savedHint')}{' '}
        <Link href="/practice/flags" className="font-semibold text-primary hover:underline">{t('savedLink')}</Link>
      </p>
    </div>
  )
}
