"use client"

import { useTranslations } from 'next-intl'
import { ChevronDown } from 'lucide-react'
import { Link, useRouter } from '@/i18n/routing'
import { useLicenceCategories } from '@/lib/hooks/use-licence-categories'
import { cn } from '@/lib/utils'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { LicenceIcon } from './licence-grid'

/**
 * Licence category picker, stored per user. Topics, handbook and mock tests all follow this choice, so it is
 * large and in the brand colour. A menu on desktop; with `grid` (phones and tablets) it opens the page with the
 * app's grid of tiles.
 */
export function LicenceSwitcher({ className, grid = false }: { className?: string; grid?: boolean }) {
  const t = useTranslations('nav')
  const router = useRouter()
  const { categories, selected, selectedId, setSelectedId, isLoading } = useLicenceCategories()

  const choose = (id: number) => {
    if (!Number.isFinite(id) || id === selectedId) return
    setSelectedId(id)
    router.push('/practice')
  }

  const card = cn(
    'flex min-h-[72px] w-full items-center gap-3 rounded-2xl bg-primary px-3 py-2.5 text-left text-primary-foreground shadow-card transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-60',
    className,
  )
  const content = (
    <>
      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary-foreground/15">
        <LicenceIcon code={selected?.code ?? 'ALL'} className="size-6" />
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
    </>
  )

  if (grid) return <Link href="/practice/licence" className={card}>{content}</Link>

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" disabled={isLoading || categories.length === 0} className={card}>{content}</button>
      </DropdownMenuTrigger>
      {categories.length > 0 && (
        <DropdownMenuContent align="start" className="w-[var(--radix-dropdown-menu-trigger-width)]">
          <DropdownMenuRadioGroup
            value={selectedId ? String(selectedId) : ''}
            onValueChange={(value) => choose(Number(value))}
          >
            {categories.map((c) => (
              <DropdownMenuRadioItem key={c.id} value={String(c.id)} className="min-h-11 text-base font-semibold">
                <LicenceIcon code={c.code} className="me-2.5 size-5 shrink-0 text-primary" />
                <span className="min-w-0">
                  <span className="block">{c.name}</span>
                  {c.description && (
                    <span className="line-clamp-2 text-xs font-normal text-muted-foreground">{c.description}</span>
                  )}
                </span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      )}
    </DropdownMenu>
  )
}
