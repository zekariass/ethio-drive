"use client"

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { ArrowLeft, FileText, Lock } from 'lucide-react'
import { Link } from '@/i18n/routing'
import { useAuthStore, useContentLanguageStore } from '@/lib/store'
import { learnApi, apiErrorText, type Book, type SectionNode } from '@/lib/api/learn'
import { LanguageSwitcher as ContentLanguageChips } from '@/components/flags/language-switcher'
import { EmptyState, ErrorState } from '@/components/common/state-views'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

function bySort(a: SectionNode, b: SectionNode) {
  return (a.sort ?? 0) - (b.sort ?? 0) || a.number.localeCompare(b.number, undefined, { numeric: true })
}

function SectionTree({ nodes, depth = 0 }: { nodes: SectionNode[]; depth?: number }) {
  return (
    <ul className={cn(depth === 0 ? 'divide-y divide-border' : 'border-l border-border ms-5')}>
      {[...nodes].sort(bySort).map((node) => (
        <li key={node.id}>
          <Link
            href={`/practice/book/section/${node.id}`}
            className="group flex items-start gap-3 px-4 py-3 hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="mt-0.5 w-14 shrink-0 text-sm font-bold tabular-nums text-muted-foreground">{node.number}</span>
            <span className={cn('flex-1 leading-relaxed', depth === 0 ? 'font-bold' : 'font-medium', node.locked && 'text-muted-foreground')}>
              {node.title}
            </span>
            {node.locked ? <Lock className="mt-1 size-4 shrink-0 text-subtle-foreground" /> : <FileText className="mt-1 size-4 shrink-0 text-subtle-foreground group-hover:text-primary" />}
          </Link>
          {node.children && node.children.length > 0 && <SectionTree nodes={node.children} depth={depth + 1} />}
        </li>
      ))}
    </ul>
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

  const load = useCallback(() => {
    learnApi.book(bookId, selectedLicenceCategoryId)
      .then((b) => { setError(null); setBook(b) })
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
          <SectionTree nodes={book.sections!} />
        </nav>
      )}
    </div>
  )
}
