"use client"

import { Flag } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface NavigatorLabels {
  answered: string
  notAnswered: string
  flagged: string
  current: string
  goTo: (number: number) => string
}

interface QuestionNavigatorProps {
  total: number
  currentIndex: number
  isAnswered: (index: number) => boolean
  isFlagged: (index: number) => boolean
  onSelect: (index: number) => void
  labels: NavigatorLabels
  className?: string
}

/** Numbered grid of every exam question with answered / flagged / current states. */
export function QuestionNavigator({ total, currentIndex, isAnswered, isFlagged, onSelect, labels, className }: QuestionNavigatorProps) {
  return (
    <div className={cn('space-y-4', className)}>
      <ol className="grid grid-cols-6 gap-2 sm:grid-cols-8 lg:grid-cols-5">
        {Array.from({ length: total }, (_, index) => {
          const current = index === currentIndex
          const answered = isAnswered(index)
          const flagged = isFlagged(index)
          const status = [answered ? labels.answered : labels.notAnswered, flagged ? labels.flagged : null, current ? labels.current : null]
            .filter(Boolean)
            .join(', ')
          return (
            <li key={index}>
              <button
                type="button"
                onClick={() => onSelect(index)}
                aria-current={current ? 'step' : undefined}
                aria-label={`${labels.goTo(index + 1)} (${status})`}
                className={cn(
                  'relative flex size-11 w-full items-center justify-center rounded-xl border text-sm font-bold tabular-nums transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card',
                  current
                    ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                    : answered
                      ? 'border-transparent bg-primary-soft text-primary-soft-foreground hover:bg-primary-soft/70'
                      : 'border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground'
                )}
              >
                {index + 1}
                {flagged && (
                  <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-highlight text-highlight-foreground ring-2 ring-card">
                    <Flag className="size-2.5 fill-current" />
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ol>

      <ul className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground">
        <li className="flex items-center gap-1.5"><span className="size-3 rounded bg-primary" aria-hidden />{labels.current}</li>
        <li className="flex items-center gap-1.5"><span className="size-3 rounded bg-primary-soft ring-1 ring-primary/30" aria-hidden />{labels.answered}</li>
        <li className="flex items-center gap-1.5"><span className="size-3 rounded border border-border bg-card" aria-hidden />{labels.notAnswered}</li>
        <li className="flex items-center gap-1.5"><span className="size-3 rounded-full bg-highlight" aria-hidden />{labels.flagged}</li>
      </ul>
    </div>
  )
}
