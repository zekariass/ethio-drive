"use client"

import { useTranslations } from 'next-intl'
import {
  Bike, Bus, BusFront, Car, CarTaxiFront, Check, Droplet, Droplets, Layers, Truck, type LucideIcon,
} from 'lucide-react'
import type { LicenceCategory } from '@/lib/types'
import { cn } from '@/lib/utils'

/** Icon per licence category code (the app uses the same ones). */
const ICONS: Record<string, LucideIcon> = {
  ALL: Layers, MOTO: Bike, AUTO: Car, TAXI1: CarTaxiFront, TAXI2: CarTaxiFront, PUBLIC1: Bus, PUBLIC2: BusFront,
  DRY1: Truck, DRY2: Truck, LIQUID1: Droplet, LIQUID2: Droplets,
}

/** Tile colour per code, the same as in the app; all dark enough for white text. */
const COLORS: Record<string, string> = {
  ALL: '#047857', MOTO: '#C2410C', AUTO: '#1D4ED8', TAXI1: '#B45309', TAXI2: '#92400E', PUBLIC1: '#6D28D9', PUBLIC2: '#5B21B6',
  DRY1: '#BE123C', DRY2: '#9F1239', LIQUID1: '#0E7490', LIQUID2: '#155E75',
}

export function LicenceIcon({ code, className }: { code: string | null | undefined; className?: string }) {
  const Icon = ICONS[code ?? ''] ?? Car
  return <Icon className={className} />
}

/** Licence categories as tiles, as in the app: "All" across the full width, the current choice ticked. */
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
              'relative min-h-[76px] rounded-2xl border-[3px] p-3 text-left text-white shadow-card transition-opacity active:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background md:min-h-24 md:p-4',
              c.code === 'ALL' && 'col-span-full',
              active ? 'border-foreground' : 'border-transparent',
            )}
          >
            <span className="flex items-center gap-2">
              <LicenceIcon code={c.code} className="size-6 shrink-0" />
              <span className="line-clamp-2 min-w-0 font-bold leading-snug">{c.name}</span>
            </span>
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
