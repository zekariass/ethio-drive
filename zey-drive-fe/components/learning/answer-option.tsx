import * as React from 'react'
import { Check, X } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Ge'ez answer letters used across the app: ሀ ለ ሐ መ ሠ (CONTRACT §9). */
export const ANSWER_LETTERS = ['ሀ', 'ለ', 'ሐ', 'መ', 'ሠ'] as const

export function answerLetter(index: number) {
  return ANSWER_LETTERS[index] ?? String(index + 1)
}

export type AnswerState = 'idle' | 'selected' | 'correct' | 'incorrect' | 'missed' | 'dimmed'

interface AnswerOptionProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  index: number
  label: React.ReactNode
  state?: AnswerState
  /** Optional image shown under the label (sign images, diagrams). */
  media?: React.ReactNode
}

const stateStyles: Record<AnswerState, { card: string; badge: string }> = {
  idle: {
    card: 'border-border bg-card hover:border-primary/40 hover:bg-primary-soft/40',
    badge: 'border-input bg-background text-foreground',
  },
  selected: {
    card: 'border-primary bg-primary-soft/70 ring-2 ring-primary/15',
    badge: 'border-primary bg-primary text-primary-foreground',
  },
  correct: {
    card: 'border-success bg-success-soft ring-2 ring-success/15',
    badge: 'border-success bg-success text-success-foreground',
  },
  incorrect: {
    card: 'border-destructive bg-destructive-soft ring-2 ring-destructive/15',
    badge: 'border-destructive bg-destructive text-destructive-foreground',
  },
  missed: {
    card: 'border-success/60 border-dashed bg-card',
    badge: 'border-success text-success bg-background',
  },
  dimmed: {
    card: 'border-border bg-card opacity-60',
    badge: 'border-input bg-background text-muted-foreground',
  },
}

/**
 * Full-width answer card with the circled Ge'ez letter badge.
 * Minimum 56px tall (touch target >= 48dp), keyboard accessible, state conveyed by icon + colour.
 */
export const AnswerOption = React.forwardRef<HTMLButtonElement, AnswerOptionProps>(
  ({ index, label, state = 'idle', media, className, disabled, ...props }, ref) => {
    const styles = stateStyles[state]
    return (
      <button
        ref={ref}
        type="button"
        disabled={disabled}
        aria-pressed={state === 'selected' || undefined}
        className={cn(
          'group flex min-h-14 w-full items-center gap-3.5 rounded-2xl border px-3.5 py-3 text-left transition-[background-color,border-color,box-shadow] duration-150',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
          'disabled:cursor-default',
          styles.card,
          className
        )}
        {...props}
      >
        <span
          aria-hidden
          className={cn('flex size-9 shrink-0 items-center justify-center rounded-full border-2 text-base font-bold transition-colors', styles.badge)}
        >
          {state === 'correct' ? <Check className="size-4" strokeWidth={3} /> : state === 'incorrect' ? <X className="size-4" strokeWidth={3} /> : answerLetter(index)}
        </span>
        <span className="min-w-0 flex-1">
          {label && <span className="block text-[15px] font-semibold leading-relaxed text-foreground sm:text-base">{label}</span>}
          {media && <span className={cn('block', label && 'mt-2')}>{media}</span>}
        </span>
      </button>
    )
  }
)
AnswerOption.displayName = 'AnswerOption'
