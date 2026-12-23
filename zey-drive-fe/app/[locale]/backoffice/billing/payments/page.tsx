"use client"

import * as React from 'react'
import { Receipt, Search } from 'lucide-react'
import { adminApi } from '@/lib/admin/api'
import { formatPhone, paymentsAllStatuses, phoneMatches } from '@/lib/admin/ops'
import { formatBirr } from '@/lib/billing/money'
import type { PaymentAdmin } from '@/lib/admin/types'
import { AInput, Empty, ErrorBox, LoadingBlock, PageHeader, Pager, StatusPill, fmtDate, useDebounced, useLoad } from '@/components/backoffice/kit'
import { DHead, DTable, FilterChips, Td, Th, Tr } from '@/components/backoffice/ops/table'
import { PaymentDetailDialog } from '@/components/backoffice/ops/payment-detail'

const FILTERS = [
  { value: 'all', label: 'All (recent)' },
  { value: 'verification_pending,review_required', label: 'Needs review' },
  { value: 'pending', label: 'Pending' },
  { value: 'succeeded', label: 'Succeeded' },
  { value: 'failed', label: 'Failed' },
  { value: 'expired', label: 'Expired' },
  { value: 'refunded', label: 'Refunded' },
] as const
type Filter = (typeof FILTERS)[number]['value']

const PAGE = 25

function initialFilter(): Filter {
  const review: Filter = 'verification_pending,review_required'
  if (typeof window === 'undefined') return review
  const s = new URLSearchParams(window.location.search).get('status')
  if (s === 'verification_pending' || s === 'review_required') return review // links from before the two were merged
  return (FILTERS.find((f) => f.value === s)?.value ?? review) as Filter
}

export default function PaymentsPage() {
  const [filter, setFilter] = React.useState<Filter>(initialFilter)
  const [page, setPage] = React.useState(0)
  const [q, setQ] = React.useState('')
  const query = useDebounced(q.trim().toLowerCase(), 200)
  const [selected, setSelected] = React.useState<PaymentAdmin | null>(null)

  // "All" = one request per status merged (the endpoint filters on a single exact status).
  const list = useLoad(async () => {
    if (filter === 'all') {
      const items = await paymentsAllStatuses({ size: 100 })
      return { items, page: 0, totalPages: 1, totalElements: items.length, client: true }
    }
    const r = await adminApi.payments({ status: filter, page, size: PAGE })
    return { ...r, client: false }
  }, [filter, page])

  const changeFilter = (f: Filter) => {
    setFilter(f)
    setPage(0)
    const url = new URL(window.location.href)
    url.searchParams.set('status', f)
    window.history.replaceState(null, '', url)
  }

  const items = (list.data?.items ?? []).filter(
    (p) => !query || p.paymentReference.toLowerCase().includes(query) || (p.userEmail ?? '').toLowerCase().includes(query) || phoneMatches(p.userPhone, query) || (p.providerTransactionId ?? '').toLowerCase().includes(query),
  )
  const clientPaged = list.data?.client
  const shown = clientPaged ? items.slice(page * PAGE, page * PAGE + PAGE) : items

  return (
    <div>
      <PageHeader title="Payments" description="ArifPay payments complete automatically. Manual bank or wallet transfers wait here for verification." />

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <FilterChips value={filter} onChange={changeFilter} options={FILTERS.map((f) => ({ value: f.value, label: f.label }))} />
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-subtle-foreground" />
          <AInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Reference, phone, email or transaction id" className="ps-8" aria-label="Search payments" />
        </div>
      </div>

      {list.error ? (
        <ErrorBox error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <LoadingBlock rows={8} />
      ) : shown.length === 0 ? (
        <Empty
          icon={Receipt}
          title={query ? 'No matching payments' : filter === 'verification_pending,review_required' ? 'Nothing to review' : 'No payments'}
          description={query ? 'Search covers the loaded page only.' : filter === 'verification_pending,review_required' ? 'Payments waiting for a check, and payments flagged by an automatic check, appear here.' : undefined}
        />
      ) : (
        <>
          <DTable className={list.loading ? 'opacity-60' : undefined}>
            <DHead>
              <Th>Reference</Th>
              <Th>User</Th>
              <Th>Package</Th>
              <Th align="right">Amount</Th>
              <Th>Method</Th>
              <Th>Status</Th>
              <Th>Created</Th>
            </DHead>
            <tbody>
              {shown.map((p) => (
                <Tr key={p.id} onClick={() => setSelected(p)}>
                  <Td className="font-mono text-xs">{p.paymentReference}</Td>
                  <Td className="max-w-[14rem] truncate">{formatPhone(p.userPhone) || p.userEmail || p.userId.slice(0, 8)}</Td>
                  <Td>{p.subscriptionPackageCode ?? '—'}</Td>
                  <Td align="right" className="font-semibold">{formatBirr(p.amountMinor, 'en')}</Td>
                  <Td className="text-xs text-muted-foreground">{p.paymentMethodDisplayName || p.paymentMethodCode || p.paymentChannel}</Td>
                  <Td><StatusPill status={p.status} /></Td>
                  <Td className="whitespace-nowrap text-muted-foreground">{fmtDate(p.createdAt)}</Td>
                </Tr>
              ))}
            </tbody>
          </DTable>
          {clientPaged ? (
            <Pager page={page} totalPages={Math.max(1, Math.ceil(items.length / PAGE))} total={items.length} onPage={setPage} />
          ) : (
            <Pager page={list.data.page} totalPages={list.data.totalPages} total={list.data.totalElements} onPage={setPage} />
          )}
          {clientPaged && <p className="mt-1 text-xs text-subtle-foreground">“All” shows the latest 100 payments of each status.</p>}
        </>
      )}

      <PaymentDetailDialog
        payment={selected}
        onOpenChange={(v) => !v && setSelected(null)}
        onChanged={(saved) => {
          list.setData((d) => (d ? { ...d, items: d.items.map((x) => (x.id === saved.id ? saved : x)) } : d))
          list.reload()
        }}
      />
    </div>
  )
}
