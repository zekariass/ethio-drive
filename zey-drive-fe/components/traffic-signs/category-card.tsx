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
        'group flex h-full items-start gap-4 rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-card transition-[box-shadow,transform,border-color] hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-5 max-lg:flex-col max-lg:items-center max-lg:gap-2 max-lg:p-3 max-lg:text-center animate-fade-up',
        `delay-${Math.min(index + 1, 5)}`,
      )}
    >
      <span className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-muted max-lg:aspect-square max-lg:h-auto max-lg:w-full">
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
        {category.description && <span className="mt-1 line-clamp-2 text-sm text-muted-foreground max-lg:hidden">{category.description}</span>}
        <span className="mt-auto flex items-center justify-between gap-2 pt-3 text-sm max-lg:justify-center max-lg:pt-1">
          <span className="flex items-center gap-2 text-xs font-semibold text-muted-foreground max-lg:flex-wrap max-lg:justify-center">
            {tc('signsCount', { count })}
            {allLocked && <span className="rounded-full bg-highlight-soft px-1.5 py-0.5 text-[10px] font-bold text-highlight-soft-foreground">{tc('premiumBadge')}</span>}
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-primary max-lg:hidden">
            {t('viewSigns')}
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </span>
      </span>
    </Link>
  )
}
