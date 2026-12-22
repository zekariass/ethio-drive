"use client"

import { useTranslations } from 'next-intl'
import { ArrowRight, Lock, OctagonAlert } from 'lucide-react'
import { Link } from '@/i18n/routing'
import { cn } from '@/lib/utils'
import type { SignCategory } from '@/lib/api/learn'

interface CategoryCardProps {
  category: SignCategory
  index: number
}

export function CategoryCard({ category, index }: CategoryCardProps) {
  const t = useTranslations('trafficSignsPage')
  const tc = useTranslations('trafficSignsCategoryPage')
  const preview = category.mediaUrl ?? category.signs?.find((s) => s.mediaUrl)?.mediaUrl ?? null
  const count = category.signs?.length ?? 0
  const allLocked = count > 0 && (category.signs ?? []).every((s) => s.locked)

  return (
    <Link
      href={`/practice/traffic-signs/categories/${category.id}`}
      className={cn(
        'group flex h-full items-start gap-4 rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-card transition-[box-shadow,transform,border-color] hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-5 animate-fade-up',
        `delay-${Math.min(index + 1, 5)}`,
      )}
    >
      <span className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-muted">
        {allLocked ? (
          <Lock className="size-8 text-highlight" aria-hidden />
        ) : preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="" loading="lazy" className="size-full object-contain p-2" />
        ) : (
          <OctagonAlert className="size-8 text-destructive" aria-hidden />
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col self-stretch">
        <span className="text-base font-bold leading-snug group-hover:text-primary">{category.name}</span>
        {category.description && <span className="mt-1 line-clamp-2 text-sm text-muted-foreground">{category.description}</span>}
        <span className="mt-auto flex items-center justify-between gap-2 pt-3 text-sm">
          <span className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            {tc('signsCount', { count })}
            {allLocked && <span className="rounded-full bg-highlight-soft px-1.5 py-0.5 text-[10px] font-bold text-highlight-soft-foreground">{tc('premiumBadge')}</span>}
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-primary">
            {t('viewSigns')}
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </span>
      </span>
    </Link>
  )
}
