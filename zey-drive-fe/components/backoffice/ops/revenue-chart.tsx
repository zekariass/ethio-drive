'use client';

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatBirr } from '@/lib/billing/money';
import type { BillingSummary, RevenueGroup } from '@/lib/admin/types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const p2 = (n: number) => String(n).padStart(2, '0');
const isoDate = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;

/** Every period between from and to, as {key matching the API's period label, short axis label, tooltip title}. */
export function periods(from: string, to: string, group: RevenueGroup): { key: string; label: string; title: string }[] {
  const out: { key: string; label: string; title: string }[] = [];
  const d = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T00:00:00`);
  if (group === 'week') d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // back to Monday
  if (group === 'month' || group === 'year') d.setDate(1);
  if (group === 'year') d.setMonth(0);
  while (d <= end && out.length < 4000) {
    if (group === 'year') {
      out.push({ key: String(d.getFullYear()), label: String(d.getFullYear()), title: String(d.getFullYear()) });
      d.setFullYear(d.getFullYear() + 1);
    } else if (group === 'month') {
      const key = `${d.getFullYear()}-${p2(d.getMonth() + 1)}`;
      out.push({ key, label: `${MONTHS[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`, title: `${MONTHS[d.getMonth()]} ${d.getFullYear()}` });
      d.setMonth(d.getMonth() + 1);
    } else if (group === 'week') {
      const key = isoDate(d);
      const last = new Date(d);
      last.setDate(last.getDate() + 6);
      out.push({ key, label: `${p2(d.getDate())}/${p2(d.getMonth() + 1)}`, title: `Week of ${key} – ${isoDate(last)}` });
      d.setDate(d.getDate() + 7);
    } else {
      const key = isoDate(d);
      out.push({ key, label: `${p2(d.getDate())}/${p2(d.getMonth() + 1)}`, title: key });
      d.setDate(d.getDate() + 1);
    }
  }
  return out;
}

/** Revenue per day, week, month or year (Br), as the summary was grouped. Empty periods show as zero. */
export function RevenueChart({ summary, height = 220 }: { summary: BillingSummary; height?: number }) {
  const group: RevenueGroup = summary.groupBy ?? 'day';
  const rows = new Map((group === 'day' ? summary.byDay : summary.byPeriod ?? []).map((d) => [d.date, d]));
  const data = periods(summary.from, summary.to, group).slice(-400).map((per) => {
    const row = rows.get(per.key);
    return { date: per.title, label: per.label, revenue: (row?.revenueMinor ?? 0) / 100, payments: row?.payments ?? 0 };
  });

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
