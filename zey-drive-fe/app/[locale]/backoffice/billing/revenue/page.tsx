"use client"

import * as React from 'react'
import { Download } from 'lucide-react'
import { adminApi, errorText } from '@/lib/admin/api'
import { useStaffRole } from '@/lib/admin/staff'
import { isoDay } from '@/lib/admin/ops'
import { formatBirr } from '@/lib/billing/money'
import type { BillingSummary, RevenueGroup } from '@/lib/admin/types'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/toaster'
import { AInput, Empty, ErrorBox, Field, LoadingBlock, PageHeader, Panel, Spinner, Stat, StatusPill, useLoad } from '@/components/backoffice/kit'
import { DHead, DTable, FilterChips, Td, Th, Tr } from '@/components/backoffice/ops/table'
import { RevenueChart, periods } from '@/components/backoffice/ops/revenue-chart'

/** Preset ranges, each with the grouping that reads best for it. */
const PRESETS: { value: string; label: string; group?: RevenueGroup; range?: () => [string, string] }[] = [
  { value: '7', label: '7 days', group: 'day', range: () => [isoDay(6), isoDay(0)] },
  { value: '30', label: '30 days', group: 'day', range: () => [isoDay(29), isoDay(0)] },
  { value: '90', label: '90 days', group: 'week', range: () => [isoDay(89), isoDay(0)] },
  { value: 'year', label: 'This year', group: 'month', range: () => [`${new Date().getFullYear()}-01-01`, isoDay(0)] },
  { value: '12m', label: '12 months', group: 'month', range: () => [firstOfMonth(11), isoDay(0)] },
  { value: 'all', label: 'All years', group: 'year', range: () => ['2026-01-01', isoDay(0)] },
  { value: 'custom', label: 'Custom' },
]

const GROUPS: { value: RevenueGroup; label: string }[] = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
]

const PERIOD_NAME: Record<RevenueGroup, string> = { day: 'Day', week: 'Week', month: 'Month', year: 'Year' }

/** First day of the month `monthsAgo` months back, as yyyy-MM-dd. */
function firstOfMonth(monthsAgo: number): string {
  const d = new Date()
  d.setDate(1)
  d.setMonth(d.getMonth() - monthsAgo)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
}

function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** One row per period (newest first), with empty periods as zero. */
function periodRows(s: BillingSummary) {
  const group = s.groupBy ?? 'day'
  const rows = new Map((group === 'day' ? s.byDay : s.byPeriod ?? []).map((r) => [r.date, r]))
  return periods(s.from, s.to, group)
    .map((p) => ({ key: p.key, title: p.title, payments: rows.get(p.key)?.payments ?? 0, revenueMinor: rows.get(p.key)?.revenueMinor ?? 0 }))
    .reverse()
}

export default function RevenuePage() {
  // The payments CSV names learners, so only admins get it; co-owners see totals.
  const { isAdmin } = useStaffRole()
  const [preset, setPreset] = React.useState<string>('30')
  const [from, setFrom] = React.useState(isoDay(29))
  const [to, setTo] = React.useState(isoDay(0))
  const [group, setGroup] = React.useState<RevenueGroup>('day')
  const [exporting, setExporting] = React.useState(false)
  const summary = useLoad(() => adminApi.billingSummary(from, to, group), [from, to, group])
  const s = summary.data
  const rows = React.useMemo(() => (s ? periodRows(s) : []), [s])

  const applyPreset = (v: string) => {
    setPreset(v)
    const p = PRESETS.find((x) => x.value === v)
    if (p?.range) {
      const [f, t] = p.range()
      setFrom(f)
      setTo(t)
    }
    if (p?.group) setGroup(p.group)
  }

  const exportPayments = async () => {
    setExporting(true)
    try {
      saveFile(await adminApi.revenueCsv(from, to), `zey-drive-payments-${from}_${to}.csv`)
    } catch (e) {
      toast.error('Could not export', errorText(e))
    } finally {
      setExporting(false)
    }
  }

  const exportTotals = () => {
    if (!s) return
    const lines = [`${PERIOD_NAME[s.groupBy ?? 'day'].toLowerCase()},payments,revenue_birr`]
    for (const r of [...rows].reverse()) lines.push(`${r.key},${r.payments},${(r.revenueMinor / 100).toFixed(2)}`)
    lines.push(`total,${s.totals.payments},${(s.totals.revenueMinor / 100).toFixed(2)}`)
    saveFile(new Blob(['\uFEFF' + lines.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' }), `zey-drive-revenue-by-${s.groupBy ?? 'day'}-${from}_${to}.csv`)
  }

  const share = (n: number) => (s && s.totals.revenueMinor > 0 ? `${Math.round((n / s.totals.revenueMinor) * 100)} %` : '—')

  return (
    <div className="space-y-6">
      <PageHeader
        title="Revenue"
        description="Succeeded payments, counted on the date they were paid (Addis Ababa time, both dates included). The amount is what was received. Weeks start on Monday."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={exportTotals} disabled={!s}><Download /> Totals (CSV)</Button>
            {isAdmin && <Button size="sm" variant="outline" onClick={exportPayments} disabled={exporting}>{exporting ? <Spinner /> : <Download />} Payments (CSV)</Button>}
          </div>
        }
      />

      <div className="flex flex-wrap items-end gap-3">
        <FilterChips value={preset} onChange={applyPreset} options={PRESETS.map((p) => ({ value: p.value, label: p.label }))} />
        <Field label="From"><AInput type="date" value={from} max={to} onChange={(e) => { setPreset('custom'); setFrom(e.target.value) }} className="w-40" /></Field>
        <Field label="To"><AInput type="date" value={to} min={from} onChange={(e) => { setPreset('custom'); setTo(e.target.value) }} className="w-40" /></Field>
        <Field label="Group by"><FilterChips value={group} onChange={setGroup} options={GROUPS} /></Field>
      </div>

      {summary.error ? (
        <ErrorBox error={summary.error} onRetry={summary.reload} />
      ) : !s ? (
        <LoadingBlock rows={6} />
      ) : (
        <div className={summary.loading ? 'space-y-6 opacity-60' : 'space-y-6'}>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Revenue" value={formatBirr(s.totals.revenueMinor, 'en')} tone="primary" />
            <Stat label="Paid payments" value={s.totals.payments.toLocaleString()} hint={s.totals.payments ? `avg ${formatBirr(Math.round(s.totals.revenueMinor / s.totals.payments), 'en')}` : undefined} />
            <Stat label="Paying users" value={s.totals.payers.toLocaleString()} />
            <Stat
              label="Paid premium (now)"
              value={s.activePaidUsers.toLocaleString()}
              tone="success"
              hint={`plus ${s.activeFreeUsers} given free`}
            />
          </div>

          <Panel title={`Revenue per ${PERIOD_NAME[s.groupBy ?? 'day'].toLowerCase()}`} description={`${s.from} → ${s.to} · ${s.timeZone}`}>
            {s.totals.payments === 0 ? <p className="py-10 text-center text-sm text-muted-foreground">No paid payments in this period.</p> : <RevenueChart summary={s} height={260} />}
          </Panel>

          <Panel title={`Totals per ${PERIOD_NAME[s.groupBy ?? 'day'].toLowerCase()}`} description="Newest first" bodyClassName="p-0">
            <div className="max-h-[28rem] overflow-y-auto">
              <DTable className="rounded-none border-0">
                <DHead><Th>{PERIOD_NAME[s.groupBy ?? 'day']}</Th><Th align="right">Payments</Th><Th align="right">Revenue</Th></DHead>
                <tbody>
                  {rows.map((r) => (
                    <Tr key={r.key}>
                      <Td className="font-medium">{r.title}</Td>
                      <Td align="right">{r.payments}</Td>
                      <Td align="right" className={r.revenueMinor ? 'font-semibold tabular-nums' : 'text-muted-foreground tabular-nums'}>{formatBirr(r.revenueMinor, 'en')}</Td>
                    </Tr>
                  ))}
                  <Tr>
                    <Td className="font-semibold">Total</Td>
                    <Td align="right" className="font-semibold">{s.totals.payments}</Td>
                    <Td align="right" className="font-semibold tabular-nums">{formatBirr(s.totals.revenueMinor, 'en')}</Td>
                  </Tr>
                </tbody>
              </DTable>
            </div>
          </Panel>

          <div className="grid gap-6 lg:grid-cols-3">
            <Panel title="By package" bodyClassName="p-0">
              {s.byPackage.length === 0 ? (
                <div className="p-4"><Empty title="No sales" /></div>
              ) : (
                <DTable className="rounded-none border-0">
                  <DHead><Th>Package</Th><Th align="right">Payments</Th><Th align="right">Revenue</Th><Th align="right">Share</Th></DHead>
                  <tbody>
                    {[...s.byPackage].sort((a, b) => b.revenueMinor - a.revenueMinor).map((r) => (
                      <Tr key={r.packageId ?? r.code}><Td className="font-medium">{r.code}</Td><Td align="right">{r.payments}</Td><Td align="right">{formatBirr(r.revenueMinor, 'en')}</Td><Td align="right">{share(r.revenueMinor)}</Td></Tr>
                    ))}
                  </tbody>
                </DTable>
              )}
            </Panel>
            <Panel title="By method" bodyClassName="p-0">
              {s.byMethod.length === 0 ? (
                <div className="p-4"><Empty title="No sales" /></div>
              ) : (
                <DTable className="rounded-none border-0">
                  <DHead><Th>Method</Th><Th align="right">Payments</Th><Th align="right">Revenue</Th></DHead>
                  <tbody>
                    {[...s.byMethod].sort((a, b) => b.revenueMinor - a.revenueMinor).map((r) => (
                      <Tr key={`${r.method}-${r.channel}`}>
                        <Td><span className="font-medium">{r.method}</span><span className="block text-[11px] text-muted-foreground">{r.channel}</span></Td>
                        <Td align="right">{r.payments}</Td>
                        <Td align="right">{formatBirr(r.revenueMinor, 'en')}</Td>
                      </Tr>
                    ))}
                  </tbody>
                </DTable>
              )}
            </Panel>
            <Panel title="Payments created by status" description="All payments started in the period">
              {Object.keys(s.paymentsCreatedByStatus).length === 0 ? (
                <p className="text-sm text-muted-foreground">None.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {Object.entries(s.paymentsCreatedByStatus).sort((a, b) => b[1] - a[1]).map(([st, n]) => (
                    <li key={st} className="flex items-center justify-between py-2"><StatusPill status={st} /><span className="font-semibold tabular-nums">{n}</span></li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </div>
      )}
    </div>
  )
}
