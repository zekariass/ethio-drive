"use client"

import { useTranslations } from 'next-intl'
import { Lock } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Sign } from '@/lib/api/learn'
import { signTitle } from './sign-utils'

interface SignCardProps {
  sign: Sign
  index: number
  onOpen: (index: number) => void
}

export function SignCard({ sign, index, onOpen }: SignCardProps) {
  const t = useTranslations('trafficSignsCategoryPage')
  const title = signTitle(sign, t('signNumber', { number: index + 1 }))
  const excerpt = !sign.name && sign.description ? sign.description : null

  return (
    <button
      type="button"
      onClick={() => onOpen(index)}
      className={cn(
        'group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card text-left text-card-foreground shadow-card transition-[box-shadow,transform,border-color] hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring animate-fade-up',
        `delay-${Math.min((index % 10) + 1, 5)}`,
      )}
    >
      <span className="flex aspect-square w-full items-center justify-center bg-white p-2.5 sm:p-4 lg:p-5">
        {sign.locked ? (
          <Lock className="size-10 text-highlight" aria-hidden />
        ) : sign.mediaUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={sign.mediaUrl} alt={title} loading="lazy" className="size-full object-contain transition-transform duration-200 group-hover:scale-105" />
        ) : null}
      </span>
      <span className="flex flex-1 flex-col gap-1 border-t border-border p-2 sm:p-3 lg:p-4">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-subtle-foreground tabular-nums">
          {sign.code ?? index + 1}
          {sign.locked && <span className="rounded-full bg-highlight-soft px-1.5 py-0.5 text-[10px] font-bold text-highlight-soft-foreground">{t('premiumBadge')}</span>}
        </span>
        <span className="line-clamp-3 text-xs font-bold leading-snug group-hover:text-primary lg:line-clamp-2 lg:text-sm">{title}</span>
        {excerpt && <span className="line-clamp-2 text-xs text-muted-foreground max-lg:hidden">{excerpt}</span>}
      </span>
    </button>
  )
}
