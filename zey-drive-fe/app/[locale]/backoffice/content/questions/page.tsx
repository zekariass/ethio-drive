'use client';

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AlertTriangle, Check, FileQuestion, ImageIcon, Plus, Search, X } from 'lucide-react';
import { Link, useRouter } from '@/i18n/routing';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { adminApi } from '@/lib/admin/api';
import { STATUS_LABEL, TYPE_LABEL } from '@/lib/admin/editors';
import { flattenTopics, useBookTree, useTopics } from '@/lib/admin/ref-data';
import type { QuestionStatus } from '@/lib/admin/types';
import { AInput, ASelect, Empty, ErrorBox, Kbd, LoadingBlock, PageHeader, Pager, StatusPill, fmtDate, useDebounced, useLoad } from '@/components/backoffice/kit';

const PAGE_SIZES = [20, 50, 100];

function QuestionsList() {
  const router = useRouter();
  const params = useSearchParams();
  const get = (k: string) => params.get(k) ?? '';
  const topicId = get('topicId');
  const sectionId = get('sectionId');
  const status = get('status');
  const type = get('type');
  const active = params.has('active') ? get('active') : 'true';
  const page = Number(get('page')) || 0;
  const size = Number(get('size')) || 20;
  const qParam = get('q');

  const [q, setQ] = useState(qParam);
  const debouncedQ = useDebounced(q, 350);
  const searchRef = useRef<HTMLInputElement>(null);
  const tableRef = useRef<HTMLTableSectionElement>(null);
  const [cursor, setCursor] = useState(-1);

  const { topics } = useTopics();
  const flatTopics = useMemo(() => flattenTopics(topics), [topics]);
  const topicLabel = useMemo(() => new Map(flatTopics.map((t) => [t.id, t.label])), [flatTopics]);
  const { sections } = useBookTree();

  /** Replace query params (resets the page unless `page` is given). */
  const setParams = (patch: Record<string, string | number | null>) => {
    const next = new URLSearchParams(params.toString());
    if (!('page' in patch)) next.delete('page');
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === '' || (k === 'page' && v === 0)) next.delete(k);
      else next.set(k, String(v));
    }
    const s = next.toString();
    router.replace(`/backoffice/content/questions${s ? `?${s}` : ''}`);
  };

  useEffect(() => {
    if (debouncedQ !== qParam) setParams({ q: debouncedQ || null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQ]);

  const { data, error, loading, reload } = useLoad(
    () =>
      adminApi.questions({
        topicId: topicId ? Number(topicId) : undefined,
        sectionId: sectionId ? Number(sectionId) : undefined,
        status: status || undefined,
        type: type || undefined,
        active: active === 'all' ? undefined : active === 'true',
        q: qParam || undefined,
        page,
        size,
      }),
    [topicId, sectionId, status, type, active, qParam, page, size],
  );
  const items = useMemo(() => data?.items ?? [], [data]);

  const newHref = `/backoffice/content/questions/new${sectionId || topicId ? `?${new URLSearchParams({ ...(sectionId ? { sectionId } : {}), ...(topicId ? { topicId } : {}) })}` : ''}`;

  // Keyboard: "/" search, "n" new, j/k move, Enter open
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      const typing = el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable;
      if (e.key === 'Escape' && el === searchRef.current) {
        searchRef.current?.blur();
        return;
      }
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '/') {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === 'n') {
        e.preventDefault();
        router.push(newHref);
      } else if (e.key === 'j' || e.key === 'ArrowDown') {
        e.preventDefault();
        setCursor((c) => Math.min(items.length - 1, c + 1));
      } else if (e.key === 'k' || e.key === 'ArrowUp') {
        e.preventDefault();
        setCursor((c) => Math.max(0, c - 1));
      } else if (e.key === 'Enter' && cursor >= 0 && items[cursor]) {
        router.push(`/backoffice/content/questions/${items[cursor].id}`);
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  useEffect(() => {
    tableRef.current?.querySelectorAll('tr')[cursor]?.scrollIntoView({ block: 'nearest' });
  }, [cursor]);

  const filtered = !!(topicId || sectionId || status || type || qParam || active !== 'true');

  return (
    <div>
      <PageHeader
        title="Questions"
        description={
          <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>Practice and mock-test questions. Only published questions reach learners.</span>
            <span className="hidden text-xs md:inline"><Kbd>/</Kbd> search · <Kbd>n</Kbd> new · <Kbd>j</Kbd>/<Kbd>k</Kbd> move · <Kbd>Enter</Kbd> open</span>
          </span>
        }
        actions={
          <Button asChild>
            <Link href={newHref}><Plus /> New question</Link>
          </Button>
        }
      />

      <div className="mb-4 grid gap-2 rounded-2xl border border-border bg-card p-3 shadow-card sm:grid-cols-2 lg:grid-cols-[minmax(220px,1.4fr)_repeat(5,minmax(0,1fr))]">
        <div className="relative">
          <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-subtle-foreground" />
          <AInput ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search code or text…" className="ps-8" aria-label="Search" />
        </div>
        <ASelect value={topicId} onChange={(e) => setParams({ topicId: e.target.value || null })} aria-label="Topic">
          <option value="">All topics</option>
          {flatTopics.map((t) => (
            <option key={t.id} value={t.id}>{t.depth ? '  — ' + (t.name?.am || t.code) : t.label}</option>
          ))}
        </ASelect>
        <ASelect value={sectionId} onChange={(e) => setParams({ sectionId: e.target.value || null })} aria-label="Section">
          <option value="">All sections</option>
          {sections.map((s) => (
            <option key={s.id} value={s.id}>{' '.repeat(s.depth * 2)}{s.number} {s.title}</option>
          ))}
        </ASelect>
        <ASelect value={status} onChange={(e) => setParams({ status: e.target.value || null })} aria-label="Status">
          <option value="">Any status</option>
          {(Object.keys(STATUS_LABEL) as QuestionStatus[]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </ASelect>
        <ASelect value={type} onChange={(e) => setParams({ type: e.target.value || null })} aria-label="Type">
          <option value="">Any type</option>
          <option value="SINGLE_CHOICE">Single choice</option>
          <option value="TRUE_FALSE">True / false</option>
        </ASelect>
        <ASelect value={active} onChange={(e) => setParams({ active: e.target.value === 'true' ? null : e.target.value })} aria-label="Active">
          <option value="true">Active</option>
          <option value="false">Inactive</option>
          <option value="all">Active + inactive</option>
        </ASelect>
      </div>

      {filtered && (
        <div className="mb-3 flex items-center gap-2 text-sm text-muted-foreground">
          <span>Filtered</span>
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-xs font-semibold hover:text-foreground"
            onClick={() => {
              setQ('');
              router.replace('/backoffice/content/questions');
            }}
          >
            <X className="size-3" /> Clear filters
          </button>
        </div>
      )}

      {error && !data ? (
        <ErrorBox error={error} onRetry={reload} />
      ) : loading && !data ? (
        <LoadingBlock rows={10} />
      ) : items.length === 0 ? (
        <Empty
          icon={FileQuestion}
          title={filtered ? 'No questions match these filters' : 'No questions yet'}
          description={filtered ? 'Try another topic, section or status.' : 'Create the first question, or import the content folder.'}
          action={<Button asChild><Link href={newHref}><Plus /> New question</Link></Button>}
        />
      ) : (
        <div className={cn('overflow-hidden rounded-2xl border border-border bg-card shadow-card transition-opacity', loading && 'opacity-60')}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/60 text-start text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2.5 text-start font-semibold">Code</th>
                  <th className="px-3 py-2.5 text-start font-semibold">Question</th>
                  <th className="px-3 py-2.5 text-start font-semibold">Topic</th>
                  <th className="px-3 py-2.5 text-start font-semibold">Sections</th>
                  <th className="px-3 py-2.5 text-center font-semibold" title="Difficulty">Diff.</th>
                  <th className="px-3 py-2.5 text-center font-semibold" title="Options">Opt.</th>
                  <th className="px-3 py-2.5 text-center font-semibold" title="Explanation">Expl.</th>
                  <th className="px-3 py-2.5 text-start font-semibold">Status</th>
                  <th className="px-3 py-2.5 text-start font-semibold">Updated</th>
                </tr>
              </thead>
              <tbody ref={tableRef} className="divide-y divide-border">
                {items.map((q, i) => (
                  <tr
                    key={q.id}
                    onClick={() => router.push(`/backoffice/content/questions/${q.id}`)}
                    onMouseEnter={() => setCursor(i)}
                    className={cn('cursor-pointer align-top transition-colors hover:bg-accent/60', cursor === i && 'bg-accent/60', q.active === false && 'opacity-60')}
                  >
                    <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs">
                      <Link href={`/backoffice/content/questions/${q.id}`} onClick={(e) => e.stopPropagation()} className="hover:text-primary hover:underline">
                        {q.code}
                      </Link>
                    </td>
                    <td className="min-w-[260px] max-w-[520px] px-3 py-2.5">
                      <span className="flex items-start gap-1.5">
                        {q.media && <ImageIcon className="mt-1 size-3.5 shrink-0 text-muted-foreground" aria-label="Has image" />}
                        <span className="line-clamp-2 leading-relaxed">{q.text || <span className="text-subtle-foreground">—</span>}</span>
                      </span>
                      {q.type === 'TRUE_FALSE' && <span className="mt-0.5 inline-block text-[11px] text-muted-foreground">{TYPE_LABEL.TRUE_FALSE}</span>}
                    </td>
                    <td className="max-w-[200px] px-3 py-2.5 text-xs text-muted-foreground">
                      <span className="line-clamp-2">{(q.topicId && topicLabel.get(q.topicId)) || q.topicCode || '—'}</span>
                    </td>
                    <td className="px-3 py-2.5 text-xs tabular-nums">{q.sectionNumbers?.join(', ') || <span className="text-destructive">none</span>}</td>
                    <td className="px-3 py-2.5 text-center text-xs tabular-nums">{q.difficulty ?? '—'}</td>
                    <td className="px-3 py-2.5 text-center text-xs tabular-nums">{q.optionCount ?? '—'}</td>
                    <td className="px-3 py-2.5 text-center">
                      {q.hasExplanation ? (
                        <Check className="mx-auto size-4 text-success" aria-label="Has explanation" />
                      ) : (
                        <AlertTriangle className="mx-auto size-4 text-warning" aria-label="No explanation" />
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <StatusPill status={q.status} label={STATUS_LABEL[q.status] ?? q.status} />
                      {q.active === false && <StatusPill status="inactive" className="ms-1" />}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-xs text-muted-foreground">{fmtDate(q.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {data && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 flex-1"><Pager page={data.page} totalPages={data.totalPages} total={data.totalElements} onPage={(p) => setParams({ page: p })} /></div>
          <label className="flex items-center gap-2 pt-3 text-xs text-muted-foreground">
            Per page
            <ASelect value={size} onChange={(e) => setParams({ size: e.target.value === '20' ? null : e.target.value })} className="h-8 w-20">
              {PAGE_SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
            </ASelect>
          </label>
        </div>
      )}
    </div>
  );
}

export default function QuestionsPage() {
  return (
    <Suspense fallback={<LoadingBlock rows={10} />}>
      <QuestionsList />
    </Suspense>
  );
}
