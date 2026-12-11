"use client"

import { useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { Award, Clock, Crown, Medal, Target, TrendingUp, Trophy, type LucideIcon } from 'lucide-react'
import { useRouter } from '@/i18n/routing'
import { useLeaderboardStore, useAuthStore } from '@/lib/store'
import type { LeaderboardEntry } from '@/lib/types'
import { EmptyState, ErrorState } from '@/components/common/state-views'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'

type Period = 'DAILY' | 'WEEKLY' | 'MONTHLY'
const PERIODS: Period[] = ['DAILY', 'WEEKLY', 'MONTHLY']
const PERIOD_KEYS: Record<Period, 'daily' | 'weekly' | 'monthly'> = { DAILY: 'daily', WEEKLY: 'weekly', MONTHLY: 'monthly' }

const PODIUM: Record<number, { icon: LucideIcon; className: string }> = {
  1: { icon: Crown, className: 'bg-highlight text-highlight-foreground' },
  2: { icon: Medal, className: 'bg-secondary text-secondary-foreground' },
  3: { icon: Award, className: 'bg-highlight-soft text-highlight-soft-foreground' },
}

function initials(name: string): string {
  return name.trim().split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase() || '?'
}

function RankBadge({ rank }: { rank: number }) {
  const podium = PODIUM[rank]
  if (podium) {
    const Icon = podium.icon
    return (
      <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl', podium.className)}>
        <Icon className="size-5" />
      </span>
    )
  }
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-sm font-bold tabular-nums text-muted-foreground">
      {rank}
    </span>
  )
}

function RowSkeleton() {
  return (
    <div className="flex items-center gap-3 px-4 py-3.5">
      <Skeleton className="size-10 rounded-xl" />
      <Skeleton className="size-9 rounded-full" />
      <Skeleton className="h-4 flex-1" />
      <Skeleton className="h-4 w-12" />
    </div>
  )
}

export default function LeaderboardPage() {
  const t = useTranslations('leaderboard')
  const tc = useTranslations('common')
  const router = useRouter()
  const { isAuthenticated } = useAuthStore()
  const { entries, currentUserRank, period, isLoading, error, fetchLeaderboard, setPeriod } = useLeaderboardStore()

  useEffect(() => {
    if (!isAuthenticated) { router.push('/login'); return }
    fetchLeaderboard(period).catch(() => undefined)
  }, [isAuthenticated, period, router, fetchLeaderboard])

  if (!isAuthenticated) return null

  const reload = () => { fetchLeaderboard(period).catch(() => undefined) }

  const renderEntry = (entry: LeaderboardEntry) => {
    const isMe = Boolean(entry.isCurrentUser)
    return (
      <li
        key={entry.userId}
        className={cn('flex items-center gap-3 px-4 py-3 sm:px-5', isMe && 'bg-primary-soft/60')}
        aria-current={isMe ? 'true' : undefined}
      >
        <RankBadge rank={entry.rank} />
        <span
          className={cn(
            'hidden size-9 shrink-0 items-center justify-center rounded-full text-xs font-bold sm:flex',
            isMe ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
          )}
          aria-hidden
        >
          {initials(entry.userName)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2">
            <span className={cn('truncate font-semibold', isMe && 'text-primary')}>{entry.userName}</span>
            {isMe && <Badge variant="soft" className="shrink-0">{t('you')}</Badge>}
          </p>
          <p className="mt-0.5 flex items-center gap-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1 tabular-nums"><Target className="size-3.5" />{t('accuracyValue', { value: entry.accuracy })}</span>
            <span className="inline-flex items-center gap-1 tabular-nums"><Clock className="size-3.5" />{t('secondsValue', { value: entry.averageTime })}</span>
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-bold tabular-nums text-primary">{entry.points}</p>
          <p className="text-xs text-muted-foreground">{t('points')}</p>
        </div>
      </li>
    )
  }

  const infoCards = [
    { icon: Trophy, title: t('howItWorksTitle'), body: t('howItWorksBody'), tone: 'bg-primary-soft text-primary' },
    { icon: TrendingUp, title: t('climbTitle'), body: t('climbBody'), tone: 'bg-primary-soft text-primary' },
    { icon: Crown, title: t('top3Title'), body: t('top3Body'), tone: 'bg-highlight-soft text-highlight-soft-foreground' },
  ]

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-10">
      <header className="flex flex-col gap-4 animate-fade-up sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">{t('title')}</h1>
          <p className="mt-1 text-muted-foreground">{t('subtitle')}</p>
        </div>
        <Tabs value={period} onValueChange={(value) => setPeriod(value as Period)}>
          <TabsList className="w-full sm:w-auto">
            {PERIODS.map((p) => (
              <TabsTrigger key={p} value={p} className="flex-1 px-4 sm:flex-none">{t(PERIOD_KEYS[p])}</TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </header>

      {currentUserRank && (
        <section className="flex items-center gap-4 rounded-3xl border border-primary/30 bg-primary-soft p-5 text-primary-soft-foreground shadow-card animate-fade-up delay-1">
          <RankBadge rank={currentUserRank.rank} />
          <div className="min-w-0 flex-1">
            <p className="font-bold">{t('yourRank')}</p>
            <p className="text-sm opacity-90">
              {t('rankSummary', { rank: currentUserRank.rank, accuracy: currentUserRank.accuracy, seconds: currentUserRank.averageTime })}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-2xl font-extrabold tabular-nums">{currentUserRank.points}</p>
            <p className="text-xs opacity-90">{t('points')}</p>
          </div>
        </section>
      )}

      {error && !isLoading && (
        <ErrorState title={tc('somethingWrong')} description={error} onRetry={reload} retryLabel={tc('retry')} />
      )}

      {isLoading ? (
        <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-card">
          {Array.from({ length: 6 }).map((_, i) => <RowSkeleton key={i} />)}
        </div>
      ) : !error && entries.length === 0 ? (
        <EmptyState icon={Trophy} title={t('emptyTitle')} description={t('emptyBody')} />
      ) : entries.length > 0 ? (
        <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-card animate-fade-up delay-2">
          <h2 className="border-b border-border px-4 py-3 text-sm font-bold text-muted-foreground sm:px-5">{t('topPlayers')}</h2>
          <ol className="divide-y divide-border">{entries.map(renderEntry)}</ol>
        </section>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-3 animate-fade-up delay-3">
        {infoCards.map(({ icon: Icon, title, body, tone }) => (
          <div key={title} className="rounded-2xl border border-border bg-card p-5 shadow-card">
            <span className={cn('mb-3 flex size-10 items-center justify-center rounded-xl', tone)}>
              <Icon className="size-5" />
            </span>
            <h3 className="font-bold">{title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{body}</p>
          </div>
        ))}
      </section>
    </div>
  )
}
