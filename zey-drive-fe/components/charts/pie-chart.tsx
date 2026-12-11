"use client"

import { useTranslations } from 'next-intl'
import { PieChart as RechartsPieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts'
import { PieChart as PieIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

interface PieChartProps {
  correct: number
  incorrect: number
  size?: number
}

interface Slice {
  name: string
  value: number
  color: string
  dotClass: string
}

interface ChartTooltipProps {
  active?: boolean
  payload?: Array<{ value?: number; payload?: Slice }>
  total: number
  ofLabel: (value: number, total: number) => string
}

function ChartTooltip({ active, payload, total, ofLabel }: ChartTooltipProps) {
  const slice = payload?.[0]?.payload
  if (!active || !slice) return null
  const pct = total > 0 ? Math.round((slice.value / total) * 100) : 0
  return (
    <div className="rounded-xl border border-border bg-popover px-3 py-2 text-sm shadow-raised">
      <p className="flex items-center gap-2 font-semibold">
        <span className={cn('size-2 rounded-full', slice.dotClass)} />
        {slice.name}
      </p>
      <p className="mt-0.5 text-muted-foreground">
        <span className="font-bold text-foreground tabular-nums">{pct}%</span> · {ofLabel(slice.value, total)}
      </p>
    </div>
  )
}

/** Correct vs incorrect donut with the accuracy in the centre. Colours come from the theme tokens. */
export function PieChart({ correct, incorrect, size = 280 }: PieChartProps) {
  const t = useTranslations('revisionHistoryPage')
  const total = correct + incorrect

  if (total === 0) {
    return (
      <div
        style={{ width: size, height: size }}
        className="flex flex-col items-center justify-center gap-2 rounded-full border border-dashed border-border text-muted-foreground"
      >
        <PieIcon className="size-7" />
        <p className="text-sm font-semibold">{t('noData')}</p>
      </div>
    )
  }

  const pct = Math.round((correct / total) * 100)
  const data: Slice[] = [
    { name: t('correct'), value: correct, color: 'hsl(var(--success))', dotClass: 'bg-success' },
    { name: t('incorrect'), value: incorrect, color: 'hsl(var(--destructive))', dotClass: 'bg-destructive' },
  ]

  const grade =
    pct >= 90 ? { label: t('gradeExcellent'), text: 'text-success', badge: 'success' as const }
    : pct >= 75 ? { label: t('gradeGood'), text: 'text-primary', badge: 'soft' as const }
    : pct >= 60 ? { label: t('gradeFair'), text: 'text-warning', badge: 'highlight-soft' as const }
    : { label: t('gradeNeedsWork'), text: 'text-destructive', badge: 'destructive' as const }

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <ResponsiveContainer width="100%" height="100%">
        <RechartsPieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={size * 0.3}
            outerRadius={size * 0.42}
            paddingAngle={data.every((d) => d.value > 0) ? 3 : 0}
            dataKey="value"
            startAngle={90}
            endAngle={-270}
            animationDuration={800}
            stroke="none"
          >
            {data.map((slice) => (
              <Cell key={slice.name} fill={slice.color} />
            ))}
          </Pie>
          <Tooltip
            content={<ChartTooltip total={total} ofLabel={(value, all) => t('ofTotal', { value, total: all })} />}
          />
        </RechartsPieChart>
      </ResponsiveContainer>

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className={cn('text-3xl font-extrabold tabular-nums leading-none sm:text-4xl', grade.text)}>{pct}%</span>
        <span className="mt-1 text-xs font-semibold text-muted-foreground">{t('accuracyLabel')}</span>
        <Badge variant={grade.badge} className="mt-2">{grade.label}</Badge>
      </div>
    </div>
  )
}
