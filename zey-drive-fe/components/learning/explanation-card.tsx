"use client"

import { BookOpenText } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/routing'
import { MarkdownView } from '@/components/content/markdown-view'
import type { LessonRef } from '@/lib/api/learn'
import { cn } from '@/lib/utils'

interface ExplanationCardProps {
  explanation?: string | null
  /** The back office preview knows only the internal section number. */
  sections?: (LessonRef | { id: number; number: string })[]
  className?: string
}

/** Explanation (restricted Markdown) plus "read in the book" links to the linked sections. */
export function ExplanationCard({ explanation, sections = [], className }: ExplanationCardProps) {
  const t = useTranslations('learn')
  if (!explanation && sections.length === 0) return null
  return (
    <section className={cn('rounded-2xl border border-explanation-border bg-explanation p-5 text-explanation-foreground animate-fade-in', className)}>
      <h3 className="mb-3 flex items-center gap-2 text-sm font-bold">
        <BookOpenText className="size-4" /> {t('explanation')}
      </h3>
      {explanation ? (
        <MarkdownView source={explanation} size="sm" className="text-explanation-foreground" />
      ) : (
        <p className="text-sm opacity-80">{t('noExplanation')}</p>
      )}
      {sections.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-explanation-border pt-3 text-sm">
          <span className="font-semibold">{t('readInBook')}</span>
          {sections.map((s) => (
            <Link
              key={s.id}
              href={`/practice/book/section/${s.id}`}
              className="inline-flex h-8 items-center rounded-full border border-explanation-border bg-card/60 px-3 font-semibold tabular-nums hover:bg-card"
            >
              {'lesson' in s ? t('lessonRef', { chapter: s.bookNumber, lesson: s.lesson }) : s.number}
            </Link>
          ))}
        </div>
      )}
    </section>
  )
}
