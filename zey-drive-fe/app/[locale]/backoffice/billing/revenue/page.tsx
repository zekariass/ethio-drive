"use client"

import * as React from 'react'
import { adminApi } from '@/lib/admin/api'
import { isoDay } from '@/lib/admin/ops'
import { formatBirr } from '@/lib/billing/money'
import { AInput, Empty, ErrorBox, Field, LoadingBlock, PageHeader, Panel, Stat, StatusPill, useLoad } from '@/components/backoffice/kit'
import { DHead, DTable, FilterChips, Td, Th, Tr } from '@/components/backoffice/ops/table'
import { RevenueChart } from '@/components/backoffice/ops/revenue-chart'

const PRESETS = [
  { value: '7', label: '7 days' },
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
  { value: 'custom', label: 'Custom' },
] as const

export default function RevenuePage() {
  const [preset, setPreset] = React.useState<string>('30')
  const [from, setFrom] = React.useState(isoDay(29))
  const [to, setTo] = React.useState(isoDay(0))
  const summary = useLoad(() => adminApi.billingSummary(from, to), [from, to])
  const s = summary.data

  const applyPreset = (v: string) => {
    setPreset(v)
    if (v !== 'custom') {
      setFrom(isoDay(Number(v) - 1))
      setTo(isoDay(0))
    }
  }

  const share = (n: number) => (s && s.totals.revenueMinor > 0 ? `${Math.round((n / s.totals.revenueMinor) * 100)} %` : '—')

  return (
    <div className="space-y-6">
      <PageHeader title="Revenue" description="Succeeded payments counted by the day they were paid (Addis Ababa calendar days, inclusive)." />

      <div className="flex flex-wrap items-end gap-3">
        <FilterChips value={preset} onChange={applyPreset} options={PRESETS.map((p) => ({ value: p.value, label: p.label }))} />
        <Field label="From"><AInput type="date" value={from} max={to} onChange={(e) => { setPreset('custom'); setFrom(e.target.value) }} className="w-40" /></Field>
        <Field label="To"><AInput type="date" value={to} min={from} onChange={(e) => { setPreset('custom'); setTo(e.target.value) }} className="w-40" /></Field>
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
            <Stat label="Active premium users (now)" value={s.activeEntitledUsers.toLocaleString()} tone="success" />
          </div>

          <Panel title="Revenue per day" description={`${s.from} → ${s.to} · ${s.timeZone}`}>
            {s.byDay.length === 0 ? <p className="py-10 text-center text-sm text-muted-foreground">No paid payments in this period.</p> : <RevenueChart summary={s} height={260} />}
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
