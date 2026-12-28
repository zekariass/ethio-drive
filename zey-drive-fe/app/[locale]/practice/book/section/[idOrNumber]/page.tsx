"use client"

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { ArrowLeft, ArrowRight, Crown, Lock, Play } from 'lucide-react'
import { Link } from '@/i18n/routing'
import { useContentLanguageStore } from '@/lib/store'
import { learnApi, apiErrorText, type Section } from '@/lib/api/learn'
import { rememberLesson } from '@/lib/last-lesson'
import { MarkdownView } from '@/components/content/markdown-view'
import { ImageLightbox } from '@/components/mock-test/image-lightbox'
import { LanguageSwitcher as ContentLanguageChips } from '@/components/flags/language-switcher'
import { ErrorState } from '@/components/common/state-views'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'

/** Online book reader. Locked sections come back with only the teaser (first paragraph) and `locked: true`. */
export default function SectionReaderPage() {
  const params = useParams()
  const idOrNumber = decodeURIComponent(String(params.idOrNumber))
  const t = useTranslations('book')
  const tc = useTranslations('common')
  const tl = useTranslations('learn')
  const language = useContentLanguageStore((s) => s.language)
  const [section, setSection] = useState<Section | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [zoom, setZoom] = useState<string | null>(null)

  const load = useCallback(() => {
    learnApi.section(idOrNumber)
      .then((s) => { setError(null); setSection(s); rememberLesson(s.bookId, s.id); window.scrollTo({ top: 0 }) })
      .catch((e) => setError(apiErrorText(e) ?? ''))
  }, [idOrNumber])
  const retry = () => { setError(null); setSection(null); load() }

  useEffect(() => { load() }, [load, language])

  if (error !== null) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 py-6">
        <ErrorState title={tc('somethingWrong')} description={error || undefined} onRetry={retry} retryLabel={tc('retry')} />
        <Button variant="outline" asChild><Link href="/practice/book"><ArrowLeft />{t('allChapters')}</Link></Button>
      </div>
    )
  }

  if (!section) {
    return (
      <div className="mx-auto max-w-3xl space-y-4" role="status" aria-label={tc('loading')}>
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-9 w-3/4" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    )
  }

  const topicId = section.topicIds?.[0]

  return (
    <article className="mx-auto max-w-3xl space-y-6 pb-10">
      <header className="space-y-3 animate-fade-up">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href={`/practice/book/${section.bookId}`} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" />{t('contents')}
          </Link>
          <ContentLanguageChips />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="soft" className="tabular-nums">{tl('lessonRef', { chapter: section.bookNumber, lesson: section.lesson })}</Badge>
          {section.locked && <Badge variant="highlight-soft"><Lock />{t('previewOnly')}</Badge>}
          {section.fallback && <Badge variant="outline">{t('shownInAmharic')}</Badge>}
        </div>
        <h1 className="text-2xl font-bold leading-snug sm:text-3xl">{section.title}</h1>
      </header>

      <div className="relative rounded-2xl border border-border bg-card p-5 shadow-card sm:p-8">
        <MarkdownView
          source={section.bodyMd}
          mediaBaseUrl={section.mediaBaseUrl}
          teaser={section.locked}
          onImageClick={(src) => setZoom(src)}
        />
        {section.locked && (
          <>
            <div aria-hidden className="pointer-events-none mt-2 space-y-3 opacity-60 blur-[3px] select-none">
              <div className="h-4 w-full rounded bg-muted" />
              <div className="h-4 w-11/12 rounded bg-muted" />
              <div className="h-4 w-4/5 rounded bg-muted" />
            </div>
            <div className="mt-6 flex flex-col items-center gap-3 rounded-2xl border border-tip-border bg-highlight-soft p-6 text-center text-highlight-soft-foreground">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-highlight text-highlight-foreground"><Crown className="size-6" /></span>
              <p className="text-lg font-bold">{t('lockedTitle')}</p>
              <p className="max-w-md text-sm opacity-90">{t('lockedBody')}</p>
              <Button variant="highlight" size="lg" asChild>
                <Link href="/pricing?reason=subscription_required"><Lock />{tc('unlock')}</Link>
              </Button>
            </div>
          </>
        )}
      </div>

      {topicId && !section.locked && (
        <div className="flex flex-col gap-3 rounded-2xl border border-primary/25 bg-primary-soft p-4 text-primary-soft-foreground sm:flex-row sm:items-center">
          <Play className="size-5 shrink-0 text-primary" />
          <p className="flex-1 text-sm font-semibold">{t('practiceHint')}</p>
          <Button asChild size="sm"><Link href={`/revision/practice?topicId=${topicId}`}>{t('practiceTopic')}</Link></Button>
        </div>
      )}

      <nav className="grid gap-3 sm:grid-cols-2" aria-label={t('sectionNav')}>
        {section.previous ? (
          <Link href={`/practice/book/section/${section.previous.id}`} className="group flex items-center gap-3 rounded-2xl border border-border bg-card p-4 shadow-card hover:border-primary/30">
            <ArrowLeft className="size-5 shrink-0 text-subtle-foreground group-hover:text-primary" />
            <span className="min-w-0">
              <span className="block text-xs font-semibold text-muted-foreground">{tc('previous')} · {tl('lessonN', { number: section.previous.lesson })}</span>
              <span className="line-clamp-1 font-semibold">{section.previous.title}</span>
            </span>
          </Link>
        ) : <span className="hidden sm:block" />}
        {section.next && (
          <Link href={`/practice/book/section/${section.next.id}`} className="group flex items-center justify-end gap-3 rounded-2xl border border-border bg-card p-4 text-right shadow-card hover:border-primary/30">
            <span className="min-w-0">
              <span className="block text-xs font-semibold text-muted-foreground">{tc('next')} · {tl('lessonN', { number: section.next.lesson })}</span>
              <span className="line-clamp-1 font-semibold">{section.next.title}</span>
            </span>
            <ArrowRight className="size-5 shrink-0 text-subtle-foreground group-hover:text-primary" />
          </Link>
        )}
      </nav>

      <ImageLightbox src={zoom} title={t('imagePreview')} closeLabel={tc('close')} onClose={() => setZoom(null)} />
    </article>
  )
}
