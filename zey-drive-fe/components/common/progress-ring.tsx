import { cn } from '@/lib/utils'

interface ProgressRingProps {
  value: number // 0..100
  size?: number
  stroke?: number
  className?: string
  /** Tailwind text colour class for the progress arc (uses currentColor). */
  tone?: string
  children?: React.ReactNode
}

/** Circular progress indicator (readiness, completion). */
export function ProgressRing({ value, size = 56, stroke = 6, className, tone = 'text-primary', children }: ProgressRingProps) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const clamped = Math.max(0, Math.min(100, value))
  return (
    <div className={cn('relative inline-flex shrink-0 items-center justify-center', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-muted" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          stroke="currentColor"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - clamped / 100)}
          className={cn('transition-[stroke-dashoffset] duration-500 ease-out', tone)}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-xs font-bold tabular-nums">{children ?? `${Math.round(clamped)}%`}</span>
    </div>
  )
}
