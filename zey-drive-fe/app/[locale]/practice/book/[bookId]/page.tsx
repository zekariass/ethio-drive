"use client"

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { ArrowLeft, FileText, Lock } from 'lucide-react'
import { Link } from '@/i18n/routing'
import { useAuthStore, useContentLanguageStore } from '@/lib/store'
import { learnApi, apiErrorText, type Book, type SectionNode } from '@/lib/api/learn'
import { lastLesson } from '@/lib/last-lesson'
import { LanguageSwitcher as ContentLanguageChips } from '@/components/flags/language-switcher'
import { EmptyState, ErrorState } from '@/components/common/state-views'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

function LessonRow({ node, title, level = 0 }: { node: SectionNode; title?: string; level?: number }) {
  return (
    <Link
      href={`/practice/book/section/${node.id}`}
      aria-label={title ? `${node.lesson}. ${title}: ${node.title}` : undefined}
      className="group flex items-start gap-3 py-3 pr-4 hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      style={{ paddingLeft: `${1 + Math.min(level, 3) * 1.5}rem` }}
    >
      <span className="mt-0.5 w-8 shrink-0 text-sm font-bold tabular-nums text-muted-foreground">{node.lesson}</span>
      <span className={cn('min-w-0 flex-1 font-medium leading-relaxed', node.locked ? 'text-muted-foreground' : 'text-foreground')}>
        {title ?? node.title}
      </span>
      {node.locked ? <Lock className="mt-1 size-4 shrink-0 text-subtle-foreground" /> : <FileText className="mt-1 size-4 shrink-0 text-subtle-foreground group-hover:text-primary" />}
    </Link>
  )
}

/** The lessons below a main topic, in reading order. */
function lessonsBelow(node: SectionNode, level = 0): { node: SectionNode; level: number }[] {
  return (node.children ?? []).flatMap((c) => [{ node: c, level }, ...lessonsBelow(c, level + 1)])
}

/** The main topic to show open: the one read last in this browser, else the first one that has sub-topics. */
function topicToOpen(book: Book): string[] {
  const topics = book.sections ?? []
  const last = lastLesson(book.id)
  const read = last == null ? undefined : topics.find((s) => s.id === last || lessonsBelow(s).some((l) => l.node.id === last))
  const topic = read ?? topics.find((s) => s.children?.length)
  return topic ? [String(topic.id)] : []
}

/**
 * Main topics are headings that fold; the main topic's own text is the first lesson below its heading, so every
 * lesson number is in the list. A main topic without sub-topics is one plain lesson.
 */
function ChapterContents({ topics, open, onOpenChange }: { topics: SectionNode[]; open: string[]; onOpenChange: (v: string[]) => void }) {
  const t = useTranslations('book')
  return (
    <Accordion type="multiple" value={open} onValueChange={onOpenChange} className="divide-y divide-border">
      {topics.map((topic) => {
        const below = lessonsBelow(topic)
        if (below.length === 0) return <LessonRow key={topic.id} node={topic} />
        return (
          <AccordionItem key={topic.id} value={String(topic.id)}>
            <AccordionTrigger className="min-h-14 bg-muted/50 px-4 py-3 focus-visible:ring-inset">
              <span className="min-w-0 flex-1">
                <span className="block font-bold leading-relaxed">{topic.title}</span>
                <span className="block text-sm font-medium text-muted-foreground">{t('sectionsCount', { count: below.length + 1 })}</span>
              </span>
            </AccordionTrigger>
            <AccordionContent className="p-0">
              <ul className="divide-y divide-border border-l-4 border-t border-l-primary/50 border-t-border">
                <li><LessonRow node={topic} title={t('introduction')} /></li>
                {below.map(({ node, level }) => <li key={node.id}><LessonRow node={node} level={level} /></li>)}
              </ul>
            </AccordionContent>
          </AccordionItem>
        )
      })}
    </Accordion>
  )
}

export default function BookChapterPage() {
  const params = useParams()
  const bookId = String(params.bookId)
  const t = useTranslations('book')
  const tc = useTranslations('common')
  const { selectedLicenceCategoryId } = useAuthStore()
  const language = useContentLanguageStore((s) => s.language)
  const [book, setBook] = useState<Book | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState<string[] | null>(null)

  const load = useCallback(() => {
    learnApi.book(bookId, selectedLicenceCategoryId)
      .then((b) => { setError(null); setBook(b); setOpen((o) => o ?? topicToOpen(b)) })
      .catch((e) => setError(apiErrorText(e) ?? ''))
  }, [bookId, selectedLicenceCategoryId])
  const retry = () => { setError(null); setBook(null); load() }

  useEffect(() => { load() }, [load, language])

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="space-y-2 animate-fade-up">
        <Link href="/practice/book" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" />{t('allChapters')}
        </Link>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            {book && <p className="text-sm font-semibold text-primary">{t('chapter', { number: book.number })}</p>}
            <h1 className="text-2xl font-bold sm:text-3xl">{book?.title ?? t('title')}</h1>
            {book?.description && <p className="mt-1 text-muted-foreground">{book.description}</p>}
          </div>
          <ContentLanguageChips />
        </div>
      </header>

      {error !== null ? (
        <ErrorState title={tc('somethingWrong')} description={error || undefined} onRetry={retry} retryLabel={tc('retry')} />
      ) : !book ? (
        <Skeleton className="h-96 rounded-2xl" />
      ) : (book.sections?.length ?? 0) === 0 ? (
        <EmptyState icon={FileText} title={t('noSections')} />
      ) : (
        <nav aria-label={t('contents')} className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
          <ChapterContents topics={book.sections!} open={open ?? []} onOpenChange={setOpen} />
        </nav>
      )}
    </div>
  )
}
