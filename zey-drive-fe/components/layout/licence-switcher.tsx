"use client"

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import {
  Bike, Bus, BusFront, Car, CarTaxiFront, Check, ChevronDown, Droplet, Droplets, Layers, Truck, type LucideIcon,
} from 'lucide-react'
import { useRouter } from '@/i18n/routing'
import { useLicenceCategories } from '@/lib/hooks/use-licence-categories'
import { cn } from '@/lib/utils'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet'

/** Icon per licence category code (the app's LicenceCategorySwitcher uses the same ones). */
const ICONS: Record<string, LucideIcon> = {
  ALL: Layers, MOTO: Bike, AUTO: Car, TAXI1: CarTaxiFront, TAXI2: CarTaxiFront, PUBLIC1: Bus, PUBLIC2: BusFront,
  DRY1: Truck, DRY2: Truck, LIQUID1: Droplet, LIQUID2: Droplets,
}

/** Tile colour per code, the same as in the app; all dark enough for white text. */
const COLORS: Record<string, string> = {
  ALL: '#047857', MOTO: '#C2410C', AUTO: '#1D4ED8', TAXI1: '#B45309', TAXI2: '#92400E', PUBLIC1: '#6D28D9', PUBLIC2: '#5B21B6',
  DRY1: '#BE123C', DRY2: '#9F1239', LIQUID1: '#0E7490', LIQUID2: '#155E75',
}

/**
 * Licence category picker, stored per user. Topics, handbook and mock tests all follow this choice, so it is
 * large and in the brand colour. `grid` (phones and tablets) opens the app's grid of tiles instead of a menu.
 */
export function LicenceSwitcher({ onChanged, className, grid = false }: { onChanged?: () => void; className?: string; grid?: boolean }) {
  const t = useTranslations('nav')
  const router = useRouter()
  const { categories, selected, selectedId, setSelectedId, isLoading } = useLicenceCategories()
  const Icon = ICONS[selected?.code ?? 'ALL'] ?? Car
  const [open, setOpen] = useState(false)

  const choose = (id: number) => {
    if (!Number.isFinite(id) || id === selectedId) return
    setSelectedId(id)
    onChanged?.()
    router.push('/practice')
  }

  const trigger = (
    <button
      type="button"
      disabled={isLoading || categories.length === 0}
      className={cn(
        'flex min-h-[72px] w-full items-center gap-3 rounded-2xl bg-primary px-3 py-2.5 text-left text-primary-foreground shadow-card transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-60',
        className,
      )}
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary-foreground/15">
        <Icon className="size-6" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold opacity-85">{t('licenceCategory')}</span>
        <span className="line-clamp-2 text-xl font-bold leading-snug">
          {isLoading ? t('loading') : selected?.name ?? t('noLicenceCategories')}
        </span>
        {!isLoading && selected?.description && (
          <span className="line-clamp-1 text-xs font-medium opacity-85">{selected.description}</span>
        )}
      </span>
      <ChevronDown className="size-5 shrink-0" />
    </button>
  )

  if (grid) {
    return (
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>{trigger}</SheetTrigger>
        <SheetContent side="bottom">
          <div className="mx-auto w-full max-w-3xl overflow-y-auto px-5 pb-6 pt-6">
            <SheetTitle className="pr-10 text-xl font-bold">{t('licenceSheetTitle')}</SheetTitle>
            <SheetDescription className="mt-1">{t('licenceSheetSubtitle')}</SheetDescription>
            <div role="radiogroup" aria-label={t('licenceCategory')} className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {categories.map((c) => {
                const ItemIcon = ICONS[c.code ?? ''] ?? Car
                const active = c.id === selectedId
                return (
                  <button
                    key={c.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => { setOpen(false); choose(c.id) }}
                    style={{ backgroundColor: COLORS[c.code ?? ''] ?? '#334155' }}
                    className={cn(
                      'relative min-h-[76px] rounded-2xl border-[3px] p-3 text-left text-white shadow-card transition-opacity active:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card',
                      c.code === 'ALL' && 'col-span-full',
                      active ? 'border-foreground' : 'border-transparent',
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <ItemIcon className="size-6 shrink-0" />
                      <span className="line-clamp-2 min-w-0 font-bold leading-snug">{c.name}</span>
                    </span>
                    {c.description && <span className="mt-1 line-clamp-2 block text-xs opacity-95">{c.description}</span>}
                    {active && (
                      <span className="absolute -right-2 -top-2 flex size-7 items-center justify-center rounded-full bg-foreground text-background">
                        <Check className="size-4" strokeWidth={3} />
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        </SheetContent>
      </Sheet>
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      {categories.length > 0 && (
        <DropdownMenuContent align="start" className="w-[var(--radix-dropdown-menu-trigger-width)]">
          <DropdownMenuRadioGroup
            value={selectedId ? String(selectedId) : ''}
            onValueChange={(value) => choose(Number(value))}
          >
            {categories.map((c) => {
              const ItemIcon = ICONS[c.code ?? ''] ?? Car
              return (
                <DropdownMenuRadioItem key={c.id} value={String(c.id)} className="min-h-11 text-base font-semibold">
                  <ItemIcon className="me-2.5 size-5 shrink-0 text-primary" />
                  <span className="min-w-0">
                    <span className="block">{c.name}</span>
                    {c.description && (
                      <span className="line-clamp-2 text-xs font-normal text-muted-foreground">{c.description}</span>
                    )}
                  </span>
                </DropdownMenuRadioItem>
              )
            })}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      )}
    </DropdownMenu>
  )
}
