"use client"

import { ZoomIn } from 'lucide-react'
import { AnswerOption, answerLetter, type AnswerState } from '@/components/learning/answer-option'
import type { LearnOption } from '@/lib/api/learn'
import { cn } from '@/lib/utils'

interface QuestionBodyProps {
  text: string
  mediaUrl?: string | null
  options: LearnOption[]
  /** Visual state of each option. */
  stateOf: (option: LearnOption) => AnswerState
  onSelect?: (option: LearnOption) => void
  disabled?: boolean
  onZoom?: (src: string) => void
  zoomLabel?: string
  className?: string
  headingLevel?: 'h2' | 'h3'
}

/**
 * A question exactly as learners see it: optional image, the text, and full-width answer cards
 * with the circled ሀ ለ ሐ መ ሠ letters (CONTRACT §9). Used by practice, mock and result review.
 */
export function QuestionBody({
  text, mediaUrl, options, stateOf, onSelect, disabled, onZoom, zoomLabel, className, headingLevel = 'h2',
}: QuestionBodyProps) {
  const Heading = headingLevel
  return (
    <div className={cn('space-y-5', className)}>
      {mediaUrl && (
        <button
          type="button"
          onClick={() => onZoom?.(mediaUrl)}
          aria-label={zoomLabel}
          className="group relative mx-auto flex w-fit max-w-full items-center justify-center overflow-hidden rounded-2xl border border-border bg-white p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={mediaUrl} alt="" className="max-h-64 w-auto max-w-full object-contain" />
          {onZoom && (
            <span className="absolute bottom-2 right-2 flex size-8 items-center justify-center rounded-full bg-background/85 text-foreground opacity-0 shadow-card transition-opacity group-hover:opacity-100">
              <ZoomIn className="size-4" />
            </span>
          )}
        </button>
      )}

      <Heading className="text-lg font-bold leading-relaxed sm:text-xl">{text}</Heading>

      <div className="space-y-2.5" role="group">
        {options.map((option, index) => (
          <AnswerOption
            key={option.id}
            index={index}
            label={option.text}
            state={stateOf(option)}
            disabled={disabled}
            onClick={onSelect ? () => onSelect(option) : undefined}
            media={option.mediaUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={option.mediaUrl}
                alt={option.text || answerLetter(index)}
                className="size-20 rounded-xl border border-border bg-white object-contain p-1 sm:size-24"
              />
            ) : undefined}
          />
        ))}
      </div>
    </div>
  )
}
