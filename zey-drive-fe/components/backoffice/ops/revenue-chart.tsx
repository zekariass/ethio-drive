'use client';

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatBirr } from '@/lib/billing/money';
import type { BillingSummary } from '@/lib/admin/types';

/** Revenue per day (Br). Fills missing days between from and to with zero. */
export function RevenueChart({ summary, height = 220 }: { summary: BillingSummary; height?: number }) {
  const byDay = new Map(summary.byDay.map((d) => [d.date, d]));
  const data: { date: string; label: string; revenue: number; payments: number }[] = [];
  const start = new Date(`${summary.from}T00:00:00`);
  const end = new Date(`${summary.to}T00:00:00`);
  for (let d = new Date(start); d <= end && data.length < 400; d.setDate(d.getDate() + 1)) {
    const p = (n: number) => String(n).padStart(2, '0');
    const key = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
    const row = byDay.get(key);
    data.push({
      date: key,
      label: `${p(d.getDate())}/${p(d.getMonth() + 1)}`,
      revenue: (row?.revenueMinor ?? 0) / 100,
      payments: row?.payments ?? 0,
    });
  }

  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} interval="preserveStartEnd" minTickGap={16} />
          <YAxis tickLine={false} axisLine={false} width={56} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))} />
          <Tooltip
            cursor={{ fill: 'hsl(var(--muted))' }}
            contentStyle={{
              background: 'hsl(var(--popover))',
              border: '1px solid hsl(var(--border))',
              borderRadius: 12,
              fontSize: 12,
              color: 'hsl(var(--popover-foreground))',
            }}
            formatter={(v, _n, item) => [`${formatBirr(Number(v) * 100, 'en')} · ${(item?.payload as { payments: number })?.payments ?? 0} payments`, 'Revenue']}
            labelFormatter={(_l, p) => (p?.[0]?.payload as { date?: string })?.date ?? ''}
          />
          <Bar dataKey="revenue" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
