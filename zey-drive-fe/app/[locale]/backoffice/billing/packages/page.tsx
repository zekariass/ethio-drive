"use client"

import * as React from 'react'
import { ArrowDown, ArrowUp, CreditCard, GripVertical, Infinity as InfinityIcon, MonitorSmartphone, Pencil, Plus, Trash2, WifiOff } from 'lucide-react'
import { adminApi, errorText } from '@/lib/admin/api'
import { formatBirr } from '@/lib/billing/money'
import type { PackageAdmin } from '@/lib/admin/types'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/toaster'
import { ConfirmDialog, Empty, ErrorBox, LoadingBlock, PageHeader, Toggle, fmtDate, useLoad } from '@/components/backoffice/kit'
import { PackageEditor } from '@/components/backoffice/ops/package-editor'
import { cn } from '@/lib/utils'

const sortPkgs = (xs: PackageAdmin[]) => [...xs].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.payableMinor - b.payableMinor)

export default function PackagesPage() {
  const list = useLoad(() => adminApi.packages().then(sortPkgs), [])
  const [editing, setEditing] = React.useState<{ pkg: PackageAdmin | null } | null>(null)
  const [deleting, setDeleting] = React.useState<PackageAdmin | null>(null)
  const [dragId, setDragId] = React.useState<number | null>(null)
  const [overId, setOverId] = React.useState<number | null>(null)
  const [busy, setBusy] = React.useState<number | null>(null)

  const pkgs = list.data ?? []

  const persistOrder = async (ordered: PackageAdmin[]) => {
    const prev = list.data
    list.setData(() => ordered.map((p, i) => ({ ...p, sortOrder: (i + 1) * 10 })))
    try {
      const saved = await adminApi.reorderPackages(ordered.map((p) => p.id))
      if (Array.isArray(saved) && saved.length) list.setData(() => sortPkgs(saved))
      toast.success('Order saved')
    } catch (e) {
      list.setData(() => prev)
      toast.error('Could not reorder', errorText(e))
    }
  }

  const move = (id: number, delta: number) => {
    const i = pkgs.findIndex((p) => p.id === id)
    const j = i + delta
    if (i < 0 || j < 0 || j >= pkgs.length) return
    const next = [...pkgs]
    ;[next[i], next[j]] = [next[j], next[i]]
    void persistOrder(next)
  }

  const drop = (targetId: number) => {
    if (dragId == null || dragId === targetId) return
    const next = pkgs.filter((p) => p.id !== dragId)
    const idx = next.findIndex((p) => p.id === targetId)
    const dragged = pkgs.find((p) => p.id === dragId)!
    const fromIdx = pkgs.findIndex((p) => p.id === dragId)
    const toIdx = pkgs.findIndex((p) => p.id === targetId)
    next.splice(fromIdx < toIdx ? idx + 1 : idx, 0, dragged)
    void persistOrder(next)
  }

  const toggleActive = async (p: PackageAdmin, active: boolean) => {
    setBusy(p.id)
    try {
      const saved = await adminApi.setPackageActive(p.id, active)
      list.setData((xs) => (xs ?? []).map((x) => (x.id === p.id ? { ...x, ...saved } : x)))
      toast.success(active ? 'Package activated' : 'Package deactivated', p.code)
    } catch (e) {
      toast.error('Could not change status', errorText(e))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div>
      <PageHeader
        title="Packages"
        description="What learners can buy. Drag to reorder (or use the arrows); the order is the order on the pricing page and in the app."
        actions={<Button size="sm" onClick={() => setEditing({ pkg: null })}><Plus /> New package</Button>}
      />

      {list.error ? (
        <ErrorBox error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <LoadingBlock rows={4} />
      ) : pkgs.length === 0 ? (
        <Empty icon={CreditCard} title="No packages" description="Create the first package learners can buy." action={<Button size="sm" onClick={() => setEditing({ pkg: null })}><Plus /> New package</Button>} />
      ) : (
        <ul className="space-y-2">
          {pkgs.map((p, i) => {
            const onSale = p.salePriceMinor != null
            return (
              <li
                key={p.id}
                draggable
                onDragStart={(e) => { setDragId(p.id); e.dataTransfer.effectAllowed = 'move' }}
                onDragOver={(e) => { e.preventDefault(); setOverId(p.id) }}
                onDragLeave={() => setOverId((o) => (o === p.id ? null : o))}
                onDrop={(e) => { e.preventDefault(); drop(p.id); setDragId(null); setOverId(null) }}
                onDragEnd={() => { setDragId(null); setOverId(null) }}
                className={cn(
                  'flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-3 shadow-card transition-colors',
                  overId === p.id && dragId !== p.id ? 'border-primary' : 'border-border',
                  dragId === p.id && 'opacity-50',
                  !p.isActive && 'bg-muted/40',
                )}
              >
                <span className="cursor-grab text-subtle-foreground active:cursor-grabbing" title="Drag to reorder"><GripVertical className="size-5" /></span>
                <div className="flex flex-col">
                  <Button size="icon-sm" variant="ghost" className="size-6" disabled={i === 0} onClick={() => move(p.id, -1)} aria-label={`Move ${p.code} up`}><ArrowUp /></Button>
                  <Button size="icon-sm" variant="ghost" className="size-6" disabled={i === pkgs.length - 1} onClick={() => move(p.id, 1)} aria-label={`Move ${p.code} down`}><ArrowDown /></Button>
                </div>

                <div className="min-w-[14rem] flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold">{p.name || p.code}</span>
                    <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">{p.code}</span>
                    {p.badge && <span className="rounded-full bg-highlight-soft px-2 py-0.5 text-[11px] font-semibold text-highlight-soft-foreground">{p.badge.replace(/_/g, ' ')}</span>}
                    {p.isLifetime && <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-semibold text-primary-soft-foreground"><InfinityIcon className="size-3" /> lifetime</span>}
                    {!p.isActive && <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">inactive</span>}
                  </div>
                  <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{p.description || '—'}</p>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[11px] text-subtle-foreground">
                    <span>{p.isLifetime ? 'No expiry' : p.durationDays ? `${p.durationDays} day${p.durationDays === 1 ? '' : 's'}` : `${p.durationMonths} month${p.durationMonths === 1 ? '' : 's'}`}</span>
                    <span className="inline-flex items-center gap-1"><MonitorSmartphone className="size-3" />{p.maxDevices ?? 'default'} devices</span>
                    <span className="inline-flex items-center gap-1"><WifiOff className="size-3" />{p.offlineLeaseDays ?? 'default'} days offline</span>
                    <span>{p.licenceCategoryScope?.length ? p.licenceCategoryScope.join(', ') : 'All licences'}</span>
                    {(p.availableFrom || p.availableUntil) && <span>Available {fmtDate(p.availableFrom, false)} → {fmtDate(p.availableUntil, false)}</span>}
                    {onSale && p.saleEndsAt && <span>Sale ends {fmtDate(p.saleEndsAt)}</span>}
                  </div>
                </div>

                <div className="text-right">
                  {onSale && <p className="text-xs text-muted-foreground line-through">{formatBirr(p.amountMinor, 'en')}</p>}
                  <p className={cn('text-lg font-bold tabular-nums', onSale && 'text-primary')}>{formatBirr(p.payableMinor, 'en')}</p>
                  {p.configuredSalePriceMinor != null && !onSale && <p className="text-[11px] text-subtle-foreground">sale set, not active</p>}
                </div>

                <div className="flex items-center gap-2 border-s border-border ps-3">
                  <Toggle checked={p.isActive} disabled={busy === p.id} onChange={(v) => void toggleActive(p, v)} label={<span className="sr-only">Active</span>} />
                  <Button size="icon-sm" variant="ghost" onClick={() => setEditing({ pkg: p })} aria-label={`Edit ${p.code}`}><Pencil /></Button>
                  <Button size="icon-sm" variant="ghost" className="text-destructive" onClick={() => setDeleting(p)} aria-label={`Delete ${p.code}`}><Trash2 /></Button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {editing && (
        <PackageEditor
          key={editing.pkg?.id ?? 'new'}
          open
          onOpenChange={(v) => !v && setEditing(null)}
          pkg={editing.pkg}
          nextSort={((pkgs[pkgs.length - 1]?.sortOrder ?? 0) || pkgs.length * 10) + 10}
          onSaved={(saved) => list.setData((xs) => sortPkgs([...(xs ?? []).filter((x) => x.id !== saved.id), saved]))}
        />
      )}

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(v) => !v && setDeleting(null)}
        title={`Delete ${deleting?.code}?`}
        description="Prefer deactivating: payments and entitlements keep a reference to the package. Deleting fails when it is in use."
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (!deleting) return
          try {
            await adminApi.deletePackage(deleting.id)
            list.setData((xs) => (xs ?? []).filter((x) => x.id !== deleting.id))
            toast.success('Package deleted', deleting.code)
          } catch (e) {
            toast.error('Could not delete', errorText(e))

          }
        }}
      />
    </div>
  )
}
