import type { ReactNode } from 'react'
import { getTranslations } from 'next-intl/server'
import { CalendarDays, Mail } from 'lucide-react'
import { Link } from '@/i18n/routing'
import { PublicShell } from '@/components/layout/public-shell'
import { APP_LINKS } from '@/lib/config/app-links'

/** One section of a legal document, stored as an array in the messages (read with `t.raw`). */
export type LegalSection = {
  id: string
  title: string
  paragraphs?: string[]
  items?: string[]
  closing?: string[]
}

type LegalDoc = 'terms' | 'privacy' | 'cookies'

const DOC_LINKS: { doc: LegalDoc; href: '/terms' | '/privacy' | '/cookies' }[] = [
  { doc: 'terms', href: '/terms' },
  { doc: 'privacy', href: '/privacy' },
  { doc: 'cookies', href: '/cookies' },
]

/** Inline tokens allowed in legal copy: `{email}` and `[label](/internal-path)`. */
const TOKEN_PATTERN = /(\{email\}|\[[^\]]+\]\(\/[^)]*\))/g
const LINK_PATTERN = /^\[([^\]]+)\]\((\/[^)]*)\)$/

const linkClass =
  'font-semibold text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

function renderInline(text: string): ReactNode[] {
  return text.split(TOKEN_PATTERN).map((part, i) => {
    if (part === '{email}') {
      return (
        <a key={i} href={`mailto:${APP_LINKS.supportEmail}`} className={linkClass}>
          {APP_LINKS.supportEmail}
        </a>
      )
    }
    const link = LINK_PATTERN.exec(part)
    if (link) {
      return (
        <Link key={i} href={link[2]} className={linkClass}>
          {link[1]}
        </Link>
      )
    }
    return part
  })
}

function renderParagraphs(paragraphs: string[] | undefined) {
  return paragraphs?.map((p, i) => <p key={i}>{renderInline(p)}</p>)
}

export async function LegalPage({
  doc,
  title,
  intro,
  sections,
}: {
  doc: LegalDoc
  title: string
  intro: string
  sections: LegalSection[]
}) {
  const t = await getTranslations('legal')
  const nav = await getTranslations('publicNav')

  return (
    <PublicShell>
      <div className="mx-auto w-full max-w-3xl px-5 pb-20 pt-10 sm:px-6 sm:pt-14">
        <header className="animate-fade-up border-b border-border pb-8">
          <p className="text-sm font-bold text-primary">{t('eyebrow')}</p>
          <h1 className="mt-2 text-3xl font-bold leading-tight sm:text-4xl">{title}</h1>
          <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-muted px-3 py-1 text-sm text-muted-foreground">
            <CalendarDays className="size-4" aria-hidden />
            {t('lastUpdated', { date: t('updatedDate') })}
          </p>
          <p className="mt-6 text-base leading-8 text-muted-foreground">{renderInline(intro)}</p>
        </header>

        <nav
          aria-labelledby="legal-contents"
          className="animate-fade-up delay-1 mt-8 rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-card sm:p-6"
        >
          <h2 id="legal-contents" className="text-base font-bold">{t('contents')}</h2>
          <ol className="mt-3 grid gap-1 sm:grid-cols-2 sm:gap-x-6">
            {sections.map((section, i) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="flex min-h-11 items-center gap-3 rounded-lg px-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="w-6 shrink-0 text-right font-semibold tabular-nums text-subtle-foreground">{i + 1}.</span>
                  <span>{section.title}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="mt-10 space-y-12">
          {sections.map((section, i) => (
            <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`} className="scroll-mt-24">
              <h2 id={`${section.id}-title`} className="text-xl font-bold leading-snug sm:text-2xl">
                <span className="mr-2 text-primary tabular-nums">{i + 1}.</span>
                {section.title}
              </h2>
              <div className="mt-4 space-y-4 text-base leading-8 text-foreground/85">
                {renderParagraphs(section.paragraphs)}
                {section.items && section.items.length > 0 && (
                  <ul className="space-y-2.5 pl-1">
                    {section.items.map((item, j) => (
                      <li key={j} className="flex gap-3">
                        <span className="mt-3 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden />
                        <span>{renderInline(item)}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {renderParagraphs(section.closing)}
              </div>
            </section>
          ))}
        </div>

        <aside className="mt-14 rounded-2xl border border-border bg-primary-soft/60 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-card text-primary">
              <Mail className="size-5" aria-hidden />
            </span>
            <div>
              <p className="font-bold">{t('questionsTitle')}</p>
              <p className="mt-1 text-sm leading-7 text-muted-foreground">
                {renderInline(t.raw('questionsBody') as string)}
              </p>
            </div>
          </div>
        </aside>

        <nav aria-label={t('otherDocuments')} className="mt-10 border-t border-border pt-6">
          <p className="text-sm font-bold">{t('otherDocuments')}</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {DOC_LINKS.filter((d) => d.doc !== doc).map((d) => (
              <li key={d.doc}>
                <Link
                  href={d.href}
                  className="inline-flex min-h-11 items-center rounded-xl border border-border bg-card px-4 text-sm font-semibold transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {nav(d.doc)}
                </Link>
              </li>
            ))}
            <li>
              <Link
                href="/account-deletion"
                className="inline-flex min-h-11 items-center rounded-xl border border-border bg-card px-4 text-sm font-semibold transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {nav('accountDeletion')}
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </PublicShell>
  )
}
