'use client';

import * as React from 'react';
import { BookOpen, FileQuestion, Gauge, Image as ImageIcon, Pencil, Plus, Search, Table2, Type } from 'lucide-react';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { adminApi } from '@/lib/admin/api';
import { useBookTree } from '@/lib/admin/ref-data';
import type { CoverageStatus } from '@/lib/admin/types';
import { AInput, ASelect, Empty, ErrorBox, LoadingBlock, PageHeader, Panel, Stat, StatusPill, am, useLoad } from '@/components/backoffice/kit';
import { Chip } from '@/components/backoffice/pickers';

const BAR: Record<CoverageStatus, string> = { green: 'bg-success', amber: 'bg-highlight', red: 'bg-destructive' };

function Bar({ value, target, status }: { value: number; target: number; status: CoverageStatus }) {
  const pct = target > 0 ? Math.min(100, (value / target) * 100) : value > 0 ? 100 : 0;
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-full min-w-[80px] overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={value} aria-valuemax={target}>
        <div className={cn('h-full rounded-full transition-[width]', BAR[status] ?? 'bg-muted-foreground')} style={{ width: `${pct}%` }} />
      </div>
      <span className="w-16 shrink-0 text-end text-xs tabular-nums">
        <span className="font-semibold">{value}</span>
        <span className="text-muted-foreground"> / {target}</span>
      </span>
    </div>
  );
}

export default function CoveragePage() {
  const { books } = useBookTree();
  const [bookId, setBookId] = React.useState<number | undefined>(undefined);
  const report = useLoad(() => adminApi.coverage(bookId), [bookId]);
  const [statuses, setStatuses] = React.useState<CoverageStatus[]>([]);
  const [q, setQ] = React.useState('');
  const [tab, setTab] = React.useState<'sections' | 'topics'>('sections');

  const sections = React.useMemo(() => {
    const n = q.trim().toLowerCase();
    return (report.data?.sections ?? [])
      .filter((s) => !statuses.length || statuses.includes(s.status))
      .filter((s) => !n || s.number.startsWith(n) || s.title.toLowerCase().includes(n))
      .sort((a, b) => a.number.localeCompare(b.number, undefined, { numeric: true }));
  }, [report.data, statuses, q]);

  const topics = React.useMemo(() => {
    const all = report.data?.topics ?? [];
    const n = q.trim().toLowerCase();
    const byParent = new Map<number | null, typeof all>();
    for (const t of all) {
      const k = t.parentId ?? null;
      byParent.set(k, [...(byParent.get(k) ?? []), t]);
    }
    const out: ((typeof all)[number] & { depth: number })[] = [];
    for (const t of byParent.get(null) ?? []) {
      out.push({ ...t, depth: 0 });
      for (const c of byParent.get(t.topicId) ?? []) out.push({ ...c, depth: 1 });
    }
    return out
      .filter((t) => !statuses.length || statuses.includes(t.status))
      .filter((t) => !n || t.code.toLowerCase().includes(n) || t.name.toLowerCase().includes(n));
  }, [report.data, statuses, q]);

  const toggle = (s: CoverageStatus) => setStatuses((xs) => (xs.includes(s) ? xs.filter((x) => x !== s) : [...xs, s]));
  const totals = report.data?.totals;
  const pct = totals && totals.target > 0 ? Math.round((totals.published / totals.target) * 100) : 0;

  return (
    <div>
      <PageHeader
        title="Coverage"
        description="Published questions per book section against a target: max(3, prose/400 chars) + max(table rows, linked signs), or the section's own override. Green ≥ target, amber ≥ 50 %, red below."
        actions={
          <ASelect value={bookId ?? ''} onChange={(e) => setBookId(e.target.value ? Number(e.target.value) : undefined)} className="w-64">
            <option value="">All chapters</option>
            {books.map((b) => (
              <option key={b.id} value={b.id}>
                {b.number}. {am(b.title) || b.code}
              </option>
            ))}
          </ASelect>
        }
      />

      {report.error ? (
        <ErrorBox error={report.error} onRetry={report.reload} />
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-5">
            <Stat label="Published / target" value={totals ? `${totals.published} / ${totals.target}` : '—'} hint={totals ? `${pct}% of the target` : undefined} tone="primary" />
            <Stat label="Sections" value={totals?.sections ?? '—'} />
            <Stat label="Green" value={totals?.green ?? '—'} tone="success" />
            <Stat label="Amber" value={totals?.amber ?? '—'} tone="warning" />
            <Stat label="Red" value={totals?.red ?? '—'} tone="danger" />
          </div>

          <Panel
            title={
              <div className="inline-flex rounded-lg border border-border bg-muted/50 p-0.5">
                {(['sections', 'topics'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTab(t)}
                    className={cn('h-7 rounded-md px-3 text-xs font-semibold capitalize', tab === t ? 'bg-card shadow-sm' : 'text-muted-foreground')}
                  >
                    {t}
                  </button>
                ))}
              </div>
            }
            actions={
              <div className="flex flex-wrap items-center gap-1.5">
                <Chip active={statuses.length === 1 && statuses[0] === 'red'} onClick={() => setStatuses(statuses.length === 1 && statuses[0] === 'red' ? [] : ['red'])}>
                  Red only
                </Chip>
                <Chip active={statuses.includes('amber')} onClick={() => toggle('amber')}>
                  Amber
                </Chip>
                <Chip active={statuses.includes('green')} onClick={() => toggle('green')}>
                  Green
                </Chip>
                <div className="relative w-56">
                  <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-subtle-foreground" />
                  <AInput value={q} onChange={(e) => setQ(e.target.value)} placeholder={tab === 'sections' ? 'Number or title' : 'Code or name'} className="ps-8" />
                </div>
              </div>
            }
            bodyClassName="p-0"
          >
            {report.loading && !report.data ? (
              <div className="p-4">
                <LoadingBlock rows={8} />
              </div>
            ) : tab === 'sections' ? (
              sections.length === 0 ? (
                <div className="p-4">
                  <Empty icon={Gauge} title={statuses.length || q ? 'Nothing matches the filters' : 'No sections yet'} description={statuses.length || q ? undefined : 'Write or import book sections first.'} />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
                      <tr>
                        <th className="px-4 py-2 font-semibold">Section</th>
                        <th className="w-[32%] px-2 py-2 font-semibold">Published / target</th>
                        <th className="px-2 py-2 font-semibold">Status</th>
                        <th className="px-2 py-2 font-semibold" title="Draft or in review">Unpublished</th>
                        <th className="px-2 py-2 font-semibold">Body</th>
                        <th className="px-4 py-2" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {sections.map((s) => (
                        <tr key={s.id} className="group hover:bg-accent/40">
                          <td className="px-4 py-2" style={{ paddingInlineStart: 16 + Math.max(0, s.depth - 1) * 16 }}>
                            <div className="flex items-baseline gap-2">
                              <span className="font-semibold tabular-nums">{s.number}</span>
                              <span className="line-clamp-1" lang="am">{s.title}</span>
                            </div>
                          </td>
                          <td className="px-2 py-2">
                            <Bar value={s.published} target={s.target} status={s.status} />
                            {s.targetOverride != null && <span className="text-[10px] text-muted-foreground">target set manually</span>}
                          </td>
                          <td className="px-2 py-2">
                            <StatusPill status={s.status} />
                          </td>
                          <td className="px-2 py-2 text-xs tabular-nums text-muted-foreground">{s.unpublished || '—'}</td>
                          <td className="px-2 py-2">
                            <div className="flex gap-2 text-[11px] text-muted-foreground">
                              <span className="inline-flex items-center gap-0.5" title="Prose characters"><Type className="size-3" />{s.proseLength}</span>
                              <span className="inline-flex items-center gap-0.5" title="Table rows"><Table2 className="size-3" />{s.tableRows}</span>
                              <span className="inline-flex items-center gap-0.5" title="Linked signs"><ImageIcon className="size-3" />{s.signs}</span>
                            </div>
                          </td>
                          <td className="px-4 py-2">
                            <div className="flex justify-end gap-1">
                              <Button asChild size="sm" variant={s.status === 'green' ? 'ghost' : 'soft'}>
                                <Link href={`/backoffice/content/questions/new?sectionId=${s.id}`} title="New question linked to this section">
                                  <Plus /> Question
                                </Link>
                              </Button>
                              <Button asChild size="icon-sm" variant="ghost">
                                <Link href={`/backoffice/content/questions?sectionId=${s.id}`} title="Questions of this section" aria-label="Questions of this section">
                                  <FileQuestion />
                                </Link>
                              </Button>
                              <Button asChild size="icon-sm" variant="ghost">
                                <Link href={`/backoffice/content/book?section=${s.id}`} title="Edit section" aria-label="Edit section">
                                  <Pencil />
                                </Link>
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : topics.length === 0 ? (
              <div className="p-4">
                <Empty icon={BookOpen} title="Nothing matches the filters" />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2 font-semibold">Topic</th>
                      <th className="w-[36%] px-2 py-2 font-semibold">Published / target (linked sections)</th>
                      <th className="px-2 py-2 font-semibold">Status</th>
                      <th className="px-4 py-2" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {topics.map((t) => (
                      <tr key={t.topicId} className="hover:bg-accent/40">
                        <td className="px-4 py-2" style={{ paddingInlineStart: 16 + t.depth * 20 }}>
                          <span className={cn(t.depth === 0 && 'font-semibold')} lang="am">{t.name}</span>
                          <span className="ms-2 font-mono text-[11px] text-muted-foreground">{t.code}</span>
                        </td>
                        <td className="px-2 py-2">
                          <Bar value={t.published} target={t.target} status={t.status} />
                        </td>
                        <td className="px-2 py-2">
                          <StatusPill status={t.status} />
                        </td>
                        <td className="px-4 py-2 text-end">
                          <Button asChild size="sm" variant="ghost">
                            <Link href={`/backoffice/content/questions?topicId=${t.topicId}`}>
                              <FileQuestion /> Questions
                            </Link>
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}
