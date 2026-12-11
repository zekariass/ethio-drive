import { Clock } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatDuration } from './utils'

interface ExamTimerProps {
  seconds: number
  label: string
  className?: string
}

/** Countdown pill: neutral, amber under 5 minutes, destructive under 1 minute. */
export function ExamTimer({ seconds, label, className }: ExamTimerProps) {
  const critical = seconds < 60
  const low = seconds < 300
  return (
    <div
      role="timer"
      aria-label={`${label}: ${formatDuration(seconds)}`}
      className={cn(
        'inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-sm font-bold tabular-nums transition-colors duration-300',
        critical
          ? 'border-destructive/40 bg-destructive-soft text-destructive-soft-foreground animate-pulse'
          : low
            ? 'border-tip-border bg-highlight-soft text-highlight-soft-foreground'
            : 'border-border bg-card text-foreground',
        className
      )}
    >
      <Clock className={cn('size-4 shrink-0', critical ? 'text-destructive' : low ? 'text-warning' : 'text-muted-foreground')} aria-hidden />
      <span>{formatDuration(seconds)}</span>
    </div>
  )
}
