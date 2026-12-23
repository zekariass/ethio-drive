"use client"

import * as React from 'react'
import { BadgePercent, Plus, Search, Wallet } from 'lucide-react'
import { adminApi, errorText } from '@/lib/admin/api'
import { formatBirr } from '@/lib/billing/money'
import type {
  CommissionStatus, PartnerStatus, PartnerType, ReferralCommissionAdmin, ReferralPartnerAdmin, ReferralPartnerWrite,
} from '@/lib/admin/types'
import {
  AInput, ASelect, ATextarea, ConfirmDialog, Empty, ErrorBox, Field, LoadingBlock, PageHeader, Panel, Spinner, Stat,
  StatusPill, fmtDate, useDebounced, useLoad,
} from '@/components/backoffice/kit'
import { DHead, DTable, FilterChips, KV, Td, Th, Tr } from '@/components/backoffice/ops/table'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { toast } from '@/components/ui/toaster'

const TYPES: { value: PartnerType; label: string }[] = [
  { value: 'instructor', label: 'Driving instructor' },
  { value: 'school', label: 'Driving school' },
  { value: 'influencer', label: 'Social media creator' },
  { value: 'other', label: 'Other' },
]
const typeLabel = (t: string) => TYPES.find((x) => x.value === t)?.label ?? t

const PARTNER_FILTERS = [
  { value: 'pending', label: 'Applications' },
  { value: 'approved', label: 'Approved' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'all', label: 'All' },
] as const
type PartnerFilter = (typeof PARTNER_FILTERS)[number]['value']

const COMMISSION_FILTERS = [
  { value: 'owed', label: 'Owed' },
  { value: 'paid', label: 'Paid' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'all', label: 'All' },
] as const
type CommissionFilter = (typeof COMMISSION_FILTERS)[number]['value']

const birr = (minor: number) => formatBirr(minor, 'en')

/**
 * Referral partners (instructors, schools, creators…) and their commissions. A code works only while the
 * partner is approved; learners get the partner's discount on their first purchase and the partner earns
 * their rate of what was received. Commissions are paid out by hand and recorded here.
 */
export default function ReferralsPage() {
  const [tab, setTab] = React.useState<'partners' | 'commissions'>('partners')
  const [partnerFilter, setPartnerFilter] = React.useState<PartnerFilter>('pending')
  const [commissionFilter, setCommissionFilter] = React.useState<CommissionFilter>('owed')
  const [partnerForCommissions, setPartnerForCommissions] = React.useState<ReferralPartnerAdmin | null>(null)
  const [editing, setEditing] = React.useState<ReferralPartnerAdmin | 'new' | null>(null)

  const partners = useLoad(() => adminApi.referralPartners(), [])
  const all = partners.data ?? []
  const counts = {
    pending: all.filter((p) => p.status === 'pending').length,
    approved: all.filter((p) => p.status === 'approved').length,
    suspended: all.filter((p) => p.status === 'suspended').length,
    rejected: all.filter((p) => p.status === 'rejected').length,
    all: all.length,
  }
  const owedTotal = all.reduce((s, p) => s + p.stats.owedMinor, 0)
  const paidTotal = all.reduce((s, p) => s + p.stats.paidMinor, 0)
  const students = all.reduce((s, p) => s + p.stats.students, 0)

  const showCommissions = (p: ReferralPartnerAdmin) => {
    setPartnerForCommissions(p)
    setCommissionFilter('all')
    setTab('commissions')
  }

  const saved = (p: ReferralPartnerAdmin) => {
    partners.setData((d) => (d ? (d.some((x) => x.id === p.id) ? d.map((x) => (x.id === p.id ? p : x)) : [p, ...d]) : [p]))
  }

  return (
    <div>
      <PageHeader
        title="Referrals"
        description="Partners share a code. Learners get the partner's discount on their first purchase; when the payment succeeds the partner earns a commission, which you pay out by hand and record here."
        actions={<Button onClick={() => setEditing('new')}><Plus />Add partner</Button>}
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-4">
        <Stat label="Applications waiting" value={counts.pending} tone={counts.pending > 0 ? 'warning' : undefined} />
        <Stat label="Learners referred" value={students} />
        <Stat label="Commission owed" value={birr(owedTotal)} tone={owedTotal > 0 ? 'primary' : undefined} />
        <Stat label="Commission paid" value={birr(paidTotal)} tone="success" />
      </div>

      <div className="mb-4">
        <FilterChips
          value={tab}
          onChange={(v) => { setTab(v); if (v === 'partners') setPartnerForCommissions(null) }}
          options={[{ value: 'partners', label: 'Partners' }, { value: 'commissions', label: 'Commissions' }]}
        />
      </div>

      {tab === 'partners' ? (
        <PartnersList
          load={partners}
          filter={partnerFilter}
          onFilter={setPartnerFilter}
          counts={counts}
          onOpen={(p) => setEditing(p)}
          onCommissions={showCommissions}
        />
      ) : (
        <CommissionsList
          partner={partnerForCommissions}
          onClearPartner={() => setPartnerForCommissions(null)}
          filter={commissionFilter}
          onFilter={setCommissionFilter}
          onChanged={partners.reload}
        />
      )}

      <PartnerDialog
        partner={editing}
        onOpenChange={(v) => !v && setEditing(null)}
        onSaved={(p) => { saved(p); setEditing(p) }}
      />
    </div>
  )
}

// ------------------------------------------------------------------ partners

function PartnersList({
  load, filter, onFilter, counts, onOpen, onCommissions,
}: {
  load: ReturnType<typeof useLoad<ReferralPartnerAdmin[]>>
  filter: PartnerFilter
  onFilter: (f: PartnerFilter) => void
  counts: Record<PartnerFilter, number>
  onOpen: (p: ReferralPartnerAdmin) => void
  onCommissions: (p: ReferralPartnerAdmin) => void
}) {
  const [q, setQ] = React.useState('')
  const query = useDebounced(q.trim().toLowerCase(), 200)
  const rows = (load.data ?? [])
    .filter((p) => filter === 'all' || p.status === filter)
    .filter((p) => !query || [p.code, p.displayName, p.phone, p.email, p.userEmail].some((v) => (v ?? '').toLowerCase().includes(query)))

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <FilterChips value={filter} onChange={onFilter} options={PARTNER_FILTERS.map((f) => ({ value: f.value, label: f.label, count: counts[f.value] }))} />
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-subtle-foreground" />
          <AInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Code, name, phone or email" className="ps-8" aria-label="Search partners" />
        </div>
      </div>
      {load.error ? (
        <ErrorBox error={load.error} onRetry={load.reload} />
      ) : !load.data ? (
        <LoadingBlock rows={6} />
      ) : rows.length === 0 ? (
        <Empty icon={BadgePercent} title={filter === 'pending' ? 'No applications waiting' : 'No partners'} description={filter === 'pending' ? 'People apply from the website (zeydrive.com/partner), or you add them with “Add partner”.' : undefined} />
      ) : (
        <DTable className={load.loading ? 'opacity-60' : undefined}>
          <DHead>
            <Th>Code</Th>
            <Th>Partner</Th>
            <Th>Type</Th>
            <Th align="right">Discount</Th>
            <Th align="right">Commission</Th>
            <Th align="right">Learners</Th>
            <Th align="right">Owed</Th>
            <Th>Status</Th>
            <Th>Since</Th>
            <Th />
          </DHead>
          <tbody>
            {rows.map((p) => (
              <Tr key={p.id} onClick={() => onOpen(p)}>
                <Td className="font-mono text-xs font-semibold">{p.code}</Td>
                <Td className="max-w-[16rem]">
                  <span className="block truncate font-medium">{p.displayName}</span>
                  <span className="block truncate text-xs text-muted-foreground">{p.phone || p.email || p.userEmail || '—'}</span>
                </Td>
                <Td className="text-xs text-muted-foreground">{typeLabel(p.partnerType)}</Td>
                <Td align="right">{Number(p.discountPercent)}%</Td>
                <Td align="right">{Number(p.commissionPercent)}%</Td>
                <Td align="right">{p.stats.students}</Td>
                <Td align="right" className="font-semibold">{p.stats.owedMinor ? birr(p.stats.owedMinor) : '—'}</Td>
                <Td><StatusPill status={p.status} /></Td>
                <Td className="whitespace-nowrap text-muted-foreground">{fmtDate(p.createdAt, false)}</Td>
                <Td>
                  <Button size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); onCommissions(p) }}>Commissions</Button>
                </Td>
              </Tr>
            ))}
          </tbody>
        </DTable>
      )}
    </>
  )
}

const emptyWrite: ReferralPartnerWrite = {
  displayName: '', partnerType: 'instructor', code: '', commissionPercent: 10, discountPercent: 10,
  phone: '', email: '', socialLink: '', payoutDetails: '', adminNote: '', userEmail: '', status: 'pending',
}

function toWrite(p: ReferralPartnerAdmin): ReferralPartnerWrite {
  return {
    displayName: p.displayName, partnerType: p.partnerType, code: p.code,
    commissionPercent: Number(p.commissionPercent), discountPercent: Number(p.discountPercent),
    phone: p.phone ?? '', email: p.email ?? '', socialLink: p.socialLink ?? '', payoutDetails: p.payoutDetails ?? '',
    adminNote: p.adminNote ?? '', userEmail: p.userEmail ?? '',
  }
}

function PartnerDialog({
  partner, onOpenChange, onSaved,
}: { partner: ReferralPartnerAdmin | 'new' | null; onOpenChange: (v: boolean) => void; onSaved: (p: ReferralPartnerAdmin) => void }) {
  const isNew = partner === 'new'
  const existing = partner && partner !== 'new' ? partner : null
  const [form, setForm] = React.useState<ReferralPartnerWrite>(emptyWrite)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [confirm, setConfirm] = React.useState<PartnerStatus | null>(null)

  // Reset the form when another partner (or "new") is opened.
  const key = partner === 'new' ? 'new' : partner?.id ?? null
  const [prevKey, setPrevKey] = React.useState<typeof key>(null)
  if (key !== prevKey) {
    setPrevKey(key)
    setForm(existing ? toWrite(existing) : emptyWrite)
    setError(null)
  }

  const set = <K extends keyof ReferralPartnerWrite>(k: K, v: ReferralPartnerWrite[K]) => setForm((f) => ({ ...f, [k]: v }))
  const codeLocked = !!existing && existing.referredPayments > 0

  const save = async () => {
    if (!form.displayName.trim()) { setError('A name is required.'); return }
    setBusy(true)
    setError(null)
    try {
      const body: ReferralPartnerWrite = {
        ...form,
        code: form.code?.trim() || undefined,
        status: isNew ? form.status : undefined,
        // An existing partner keeps their account unless the field was changed.
        userEmail: existing && (form.userEmail ?? '') === (existing.userEmail ?? '') ? undefined : form.userEmail?.trim() ?? '',
      }
      const savedPartner = isNew ? await adminApi.createReferralPartner(body) : await adminApi.updateReferralPartner(existing!.id, body)
      toast.success(isNew ? `Partner ${savedPartner.code} added` : 'Saved')
      onSaved(savedPartner)
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  const setStatus = async (status: PartnerStatus) => {
    if (!existing) return
    try {
      const p = await adminApi.setReferralPartnerStatus(existing.id, status)
      toast.success(`${p.code} is ${status}`)
      onSaved(p)
    } catch (e) {
      toast.error('Could not change the status', errorText(e))
    }
  }

  const statusActions: { status: PartnerStatus; label: string; destructive?: boolean; text: string }[] = !existing ? [] : [
    ...(existing.status !== 'approved' ? [{ status: 'approved' as const, label: existing.status === 'suspended' ? 'Resume' : 'Approve', text: `The code ${existing.code} starts working at checkout at once.` }] : []),
    ...(existing.status === 'approved' ? [{ status: 'suspended' as const, label: 'Suspend', destructive: true, text: `The code ${existing.code} stops working at once. Payments already started keep their price, but they earn no commission while the partner is suspended.` }] : []),
    ...(existing.status === 'pending' ? [{ status: 'rejected' as const, label: 'Reject', destructive: true, text: 'The applicant sees that the application was not approved and may apply again.' }] : []),
  ]
  const chosen = statusActions.find((a) => a.status === confirm)

  return (
    <Dialog open={!!partner} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent className="max-h-[92dvh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isNew ? 'Add partner' : `${existing?.displayName} · ${existing?.code}`}</DialogTitle>
          <DialogDescription>
            {isNew ? 'Leave the code empty to make one from the name. Rates: the learner discount applies to the list price, rounded down to whole birr, and never on top of a bigger sale.'
              : <span className="inline-flex items-center gap-2"><StatusPill status={existing?.status} /> since {fmtDate(existing?.createdAt)}</span>}
          </DialogDescription>
        </DialogHeader>

        {existing && (
          <div className="space-y-3">
            <KV items={[
              ['Learners', existing.stats.students],
              ['Owed', birr(existing.stats.owedMinor)],
              ['Paid', birr(existing.stats.paidMinor)],
              ['Payments with the code', existing.referredPayments],
              ['Account', existing.userEmail || existing.userName || (existing.userId ? existing.userId.slice(0, 8) : 'none linked')],
              ['Approved', existing.approvedAt ? fmtDate(existing.approvedAt) : '—'],
            ]} />
            {existing.applicationNote && (
              <Panel title="Application" bodyClassName="text-sm whitespace-pre-wrap">{existing.applicationNote}</Panel>
            )}
            {statusActions.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {statusActions.map((a) => (
                  <Button key={a.status} size="sm" variant={a.destructive ? 'outline' : 'default'} onClick={() => setConfirm(a.status)}>{a.label}</Button>
                ))}
              </div>
            )}
          </div>
        )}

        <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); void save() }} noValidate>
          <Field label="Name learners see" required htmlFor="rp-name" className="sm:col-span-2">
            <AInput id="rp-name" value={form.displayName} onChange={(e) => set('displayName', e.target.value)} maxLength={120} />
          </Field>
          <Field label="Type" htmlFor="rp-type">
            <ASelect id="rp-type" value={form.partnerType} onChange={(e) => set('partnerType', e.target.value as PartnerType)}>
              {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </ASelect>
          </Field>
          <Field label="Code" htmlFor="rp-code" hint={codeLocked ? 'Fixed: payments already used it.' : '3–20 letters A–Z and digits.'}>
            <AInput id="rp-code" value={form.code ?? ''} disabled={codeLocked} onChange={(e) => set('code', e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} maxLength={20} className="font-mono" />
          </Field>
          <Field label="Learner discount (%)" htmlFor="rp-discount" hint="0–90. Off the list price, first purchase only.">
            <AInput id="rp-discount" type="number" min={0} max={90} step="0.5" value={form.discountPercent ?? ''} onChange={(e) => set('discountPercent', e.target.value === '' ? undefined : Number(e.target.value))} />
          </Field>
          <Field label="Commission (%)" htmlFor="rp-commission" hint="0–100. Of what was received. A change applies to new checkouts.">
            <AInput id="rp-commission" type="number" min={0} max={100} step="0.5" value={form.commissionPercent ?? ''} onChange={(e) => set('commissionPercent', e.target.value === '' ? undefined : Number(e.target.value))} />
          </Field>
          <Field label="Phone" htmlFor="rp-phone">
            <AInput id="rp-phone" value={form.phone ?? ''} onChange={(e) => set('phone', e.target.value)} maxLength={30} />
          </Field>
          <Field label="Email" htmlFor="rp-email">
            <AInput id="rp-email" value={form.email ?? ''} onChange={(e) => set('email', e.target.value)} maxLength={255} />
          </Field>
          <Field label="Social media or website" htmlFor="rp-social" className="sm:col-span-2">
            <AInput id="rp-social" value={form.socialLink ?? ''} onChange={(e) => set('socialLink', e.target.value)} maxLength={500} />
          </Field>
          <Field label="Payout details" htmlFor="rp-payout" hint="Telebirr number, or bank, account name and number." className="sm:col-span-2">
            <AInput id="rp-payout" value={form.payoutDetails ?? ''} onChange={(e) => set('payoutDetails', e.target.value)} maxLength={1000} />
          </Field>
          <Field label="Linked account (email)" htmlFor="rp-user" hint="The partner's Zey Drive account, for their partner page. Empty = none." className="sm:col-span-2">
            <AInput id="rp-user" value={form.userEmail ?? ''} onChange={(e) => set('userEmail', e.target.value)} maxLength={255} />
          </Field>
          <Field label="Admin note" htmlFor="rp-note" hint="Only admins see this." className="sm:col-span-2">
            <ATextarea id="rp-note" value={form.adminNote ?? ''} onChange={(e) => set('adminNote', e.target.value)} maxLength={2000} />
          </Field>
          {isNew && (
            <Field label="Status" htmlFor="rp-status" hint="Approved: the code works at once.">
              <ASelect id="rp-status" value={form.status} onChange={(e) => set('status', e.target.value as 'pending' | 'approved')}>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
              </ASelect>
            </Field>
          )}
          {error && <p className="text-sm font-medium text-destructive sm:col-span-2">{error}</p>}
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Close</Button>
            <Button type="submit" disabled={busy}>{busy && <Spinner />}{isNew ? 'Add partner' : 'Save'}</Button>
          </DialogFooter>
        </form>

        <ConfirmDialog
          open={!!chosen}
          onOpenChange={(v) => !v && setConfirm(null)}
          title={`${chosen?.label} ${existing?.displayName ?? ''}?`}
          description={chosen?.text}
          confirmLabel={chosen?.label}
          destructive={chosen?.destructive}
          onConfirm={() => (chosen ? setStatus(chosen.status) : undefined)}
        />
      </DialogContent>
    </Dialog>
  )
}

// ------------------------------------------------------------------ commissions

function CommissionsList({
  partner, onClearPartner, filter, onFilter, onChanged,
}: {
  partner: ReferralPartnerAdmin | null
  onClearPartner: () => void
  filter: CommissionFilter
  onFilter: (f: CommissionFilter) => void
  onChanged: () => void
}) {
  const list = useLoad(
    () => adminApi.referralCommissions({ partnerId: partner?.id, status: filter === 'all' ? undefined : (filter as CommissionStatus) }),
    [partner?.id, filter],
  )
  const [selected, setSelected] = React.useState<Set<number>>(new Set())
  const [payOpen, setPayOpen] = React.useState(false)
  const [cancelling, setCancelling] = React.useState<ReferralCommissionAdmin | null>(null)

  // Selection belongs to one list: clear it when the list changes.
  const listKey = `${partner?.id ?? ''}|${filter}`
  const [prevListKey, setPrevListKey] = React.useState(listKey)
  if (listKey !== prevListKey) { setPrevListKey(listKey); setSelected(new Set()) }

  const rows = list.data ?? []
  const owedRows = rows.filter((c) => c.status === 'owed')
  const chosen = owedRows.filter((c) => selected.has(c.id))
  const chosenTotal = chosen.reduce((s, c) => s + c.commissionMinor, 0)
  const chosenPartners = new Set(chosen.map((c) => c.partnerId))
  const toggle = (id: number) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const allChosen = owedRows.length > 0 && chosen.length === owedRows.length

  const afterChange = (updated: ReferralCommissionAdmin[]) => {
    const byId = new Map(updated.map((c) => [c.id, c]))
    list.setData((d) => d?.map((c) => byId.get(c.id) ?? c))
    setSelected(new Set())
    list.reload()
    onChanged()
  }

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <FilterChips value={filter} onChange={onFilter} options={COMMISSION_FILTERS.map((f) => ({ value: f.value, label: f.label }))} />
          {partner && (
            <span className="inline-flex items-center gap-2 rounded-full bg-muted px-3 py-1 text-xs font-semibold">
              {partner.displayName} · {partner.code}
              <button type="button" className="text-muted-foreground hover:text-foreground" onClick={onClearPartner} aria-label="Show all partners">✕</button>
            </span>
          )}
        </div>
        {chosen.length > 0 && (
          <Button onClick={() => setPayOpen(true)}>
            <Wallet />Mark {chosen.length} paid · {birr(chosenTotal)}
          </Button>
        )}
      </div>

      {list.error ? (
        <ErrorBox error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <LoadingBlock rows={6} />
      ) : rows.length === 0 ? (
        <Empty icon={Wallet} title={filter === 'owed' ? 'Nothing owed' : 'No commissions'} description="A commission appears when a payment that used a partner's code succeeds." />
      ) : (
        <DTable className={list.loading ? 'opacity-60' : undefined}>
          <DHead>
            <Th>
              {owedRows.length > 0 && (
                <input
                  type="checkbox"
                  aria-label="Select all owed"
                  checked={allChosen}
                  onChange={() => setSelected(allChosen ? new Set() : new Set(owedRows.map((c) => c.id)))}
                />
              )}
            </Th>
            <Th>Date</Th>
            <Th>Partner</Th>
            <Th>Learner</Th>
            <Th>Payment</Th>
            <Th align="right">Received</Th>
            <Th align="right">Rate</Th>
            <Th align="right">Commission</Th>
            <Th>Status</Th>
            <Th />
          </DHead>
          <tbody>
            {rows.map((c) => (
              <Tr key={c.id} selected={selected.has(c.id)}>
                <Td>
                  {c.status === 'owed' && (
                    <input type="checkbox" aria-label={`Select commission ${c.id}`} checked={selected.has(c.id)} onChange={() => toggle(c.id)} />
                  )}
                </Td>
                <Td className="whitespace-nowrap text-muted-foreground">{fmtDate(c.createdAt)}</Td>
                <Td><span className="font-medium">{c.partnerName}</span> <span className="font-mono text-xs text-muted-foreground">{c.partnerCode}</span></Td>
                <Td className="max-w-[12rem] truncate text-xs">{c.learnerName || c.learnerEmail || c.learnerUserId.slice(0, 8)}</Td>
                <Td className="font-mono text-xs">{c.paymentReference ?? c.paymentId}</Td>
                <Td align="right">{birr(c.baseAmountMinor)}</Td>
                <Td align="right">{Number(c.commissionPercent)}%</Td>
                <Td align="right" className="font-semibold">{birr(c.commissionMinor)}</Td>
                <Td>
                  <StatusPill status={c.status === 'owed' ? 'pending' : c.status === 'paid' ? 'succeeded' : 'inactive'} label={c.status} />
                  {c.payoutReference && <span className="block text-[11px] text-muted-foreground">{c.payoutReference} · {fmtDate(c.paidAt, false)}</span>}
                  {c.cancelReason && <span className="block max-w-[12rem] truncate text-[11px] text-muted-foreground" title={c.cancelReason}>{c.cancelReason}</span>}
                </Td>
                <Td>{c.status === 'owed' && <Button size="sm" variant="ghost" onClick={() => setCancelling(c)}>Cancel</Button>}</Td>
              </Tr>
            ))}
          </tbody>
        </DTable>
      )}

      <PayoutDialog
        open={payOpen}
        onOpenChange={setPayOpen}
        count={chosen.length}
        total={chosenTotal}
        severalPartners={chosenPartners.size > 1}
        onConfirm={async (ref) => afterChange(await adminApi.markCommissionsPaid(chosen.map((c) => c.id), ref))}
      />
      <CancelDialog
        commission={cancelling}
        onOpenChange={(v) => !v && setCancelling(null)}
        onConfirm={async (reason) => { if (cancelling) afterChange([await adminApi.cancelCommission(cancelling.id, reason)]) }}
      />
    </>
  )
}

function PayoutDialog({
  open, onOpenChange, count, total, severalPartners, onConfirm,
}: { open: boolean; onOpenChange: (v: boolean) => void; count: number; total: number; severalPartners: boolean; onConfirm: (ref: string) => Promise<void> }) {
  const [ref, setRef] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const submit = async () => {
    if (!ref.trim()) { setError('Enter the transfer reference.'); return }
    setBusy(true)
    setError(null)
    try {
      await onConfirm(ref.trim())
      toast.success(`${count} commission${count === 1 ? '' : 's'} marked paid`)
      setRef('')
      onOpenChange(false)
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Record a payout of {birr(total)}</DialogTitle>
          <DialogDescription>
            Send the money first (Telebirr or bank), then enter the transfer reference. {count} commission{count === 1 ? '' : 's'} will be marked paid.
            {severalPartners && ' These belong to more than one partner: use one reference only if it was one transfer.'}
          </DialogDescription>
        </DialogHeader>
        <Field label="Transfer reference" htmlFor="payout-ref" error={error}>
          <AInput id="payout-ref" value={ref} onChange={(e) => setRef(e.target.value)} maxLength={120} autoFocus />
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button>
          <Button onClick={() => void submit()} disabled={busy}>{busy && <Spinner />}Mark paid</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function CancelDialog({
  commission, onOpenChange, onConfirm,
}: { commission: ReferralCommissionAdmin | null; onOpenChange: (v: boolean) => void; onConfirm: (reason: string) => Promise<void> }) {
  const [reason, setReason] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const submit = async () => {
    if (!reason.trim()) { setError('Say why.'); return }
    setBusy(true)
    setError(null)
    try {
      await onConfirm(reason.trim())
      toast.success('Commission cancelled')
      setReason('')
      onOpenChange(false)
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog open={!!commission} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Cancel {commission ? birr(commission.commissionMinor) : ''} for {commission?.partnerName}?</DialogTitle>
          <DialogDescription>For example after a refund, or a self-referral found later. The partner sees it as cancelled.</DialogDescription>
        </DialogHeader>
        <Field label="Reason" htmlFor="cancel-reason" error={error}>
          <ATextarea id="cancel-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={1000} autoFocus />
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Keep it</Button>
          <Button variant="destructive" onClick={() => void submit()} disabled={busy}>{busy && <Spinner />}Cancel commission</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
