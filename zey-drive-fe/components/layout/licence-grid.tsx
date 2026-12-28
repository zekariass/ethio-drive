"use client"

import { useTranslations } from 'next-intl'
import { Check, Layers } from 'lucide-react'
import type { LicenceCategory } from '@/lib/types'
import { cn } from '@/lib/utils'
import { ALL_VEHICLES, VEHICLE_PATHS, VEHICLE_VIEW_BOX } from '@/lib/vehicle-paths'

/** Tile colour per code, the same as in the app; all dark enough for white text. */
const COLORS: Record<string, string> = {
  ALL: '#047857', MOTO: '#C2410C', AUTO: '#1D4ED8', TAXI1: '#B45309', TAXI2: '#92400E', PUBLIC1: '#6D28D9', PUBLIC2: '#5B21B6',
  DRY1: '#BE123C', DRY2: '#9F1239', LIQUID1: '#0E7490', LIQUID2: '#155E75',
}

/** Side view of the category's vehicle. "All" has no vehicle of its own; unknown codes show the car. */
export function LicenceIcon({ code, className }: { code: string | null | undefined; className?: string }) {
  if (code === 'ALL') return <Layers className={className} />
  return (
    <svg viewBox={VEHICLE_VIEW_BOX} fill="currentColor" aria-hidden className={className}>
      <path d={VEHICLE_PATHS[code ?? ''] ?? VEHICLE_PATHS.AUTO} />
    </svg>
  )
}

/**
 * Licence categories as tiles, as in the app: a large side view of the vehicle with the texts under it,
 * "All" across the full width, the current choice ticked.
 */
export function LicenceGrid({ categories, selectedId, onSelect }: {
  categories: LicenceCategory[]
  selectedId: number | null
  onSelect: (id: number) => void
}) {
  const t = useTranslations('nav')
  return (
    <div role="group" aria-label={t('licenceCategory')} className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
      {categories.map((c) => {
        const active = c.id === selectedId
        return (
          <button
            key={c.id}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(c.id)}
            style={{ backgroundColor: COLORS[c.code ?? ''] ?? '#334155' }}
            className={cn(
              'relative flex min-h-[136px] flex-col items-center rounded-2xl border-[3px] px-2 py-3 text-center text-white shadow-card transition-opacity active:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background md:min-h-40 md:p-4',
              c.code === 'ALL' && 'col-span-full',
              active ? 'border-foreground' : 'border-transparent',
            )}
          >
            {c.code === 'ALL' ? (
              <span className="flex h-[60px] items-center justify-center gap-4 md:h-[72px] md:gap-8">
                {ALL_VEHICLES.map((code) => <LicenceIcon key={code} code={code} className="h-[45px] w-[60px] md:h-[54px] md:w-[72px]" />)}
              </span>
            ) : (
              <LicenceIcon code={c.code} className="h-[60px] w-20 md:h-[72px] md:w-24" />
            )}
            <span className="mt-1 line-clamp-2 font-bold leading-snug">{c.name}</span>
            {c.description && <span className="mt-1 line-clamp-2 block text-xs opacity-95 md:text-sm">{c.description}</span>}
            {active && (
              <span className="absolute -right-2 -top-2 flex size-7 items-center justify-center rounded-full bg-foreground text-background">
                <Check className="size-4" strokeWidth={3} />
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
