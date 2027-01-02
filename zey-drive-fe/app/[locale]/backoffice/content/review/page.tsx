'use client';

import * as React from 'react';
import { AlertTriangle, CheckCheck, CheckCircle2, ClipboardCheck, ExternalLink, FileQuestion, History, OctagonAlert, Undo2 } from 'lucide-react';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toaster';
import { adminApi, errorText, validationIssues } from '@/lib/admin/api';
import { flattenTopics, useTopics } from '@/lib/admin/ref-data';
import {
  CHANGE_ENTITY_LABEL, actionLabel, changeHref, entityLabel, notifyReviewChanged, roleLabel, useStaffRole,
} from '@/lib/admin/staff';
import type { ContentChange, QuestionListItem, SignAdmin } from '@/lib/admin/types';
import {
  ASelect, ATextarea, ConfirmDialog, Empty, ErrorBox, Field, LoadingBlock, PageHeader, Pager, Panel, Spinner, StatusPill, am, fmtDate,
  useLoad,
} from '@/components/backoffice/kit';
import { MediaThumb } from '@/components/backoffice/pickers';

const PENDING_SIZE = 50;
const HISTORY_SIZE = 20;

/** Admin review queue: questions and new signs waiting for approval, live staff edits to check, and the content change log. */
export default function ReviewPage() {
  const { isAdmin } = useStaffRole();
  const [tick, setTick] = React.useState(0);
  const refresh = React.useCallback(() => {
    setTick((t) => t + 1);
    notifyReviewChanged();
  }, []);

  if (!isAdmin) {
    return <Empty icon={ClipboardCheck} title="Admins only" description="Only an admin reviews content." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Review"
        description="Approve or send back questions from content staff and new signs from co-owners, and check staff edits to book sections and signs (those are live already)."
      />
      <QuestionsWaiting tick={tick} onChanged={refresh} />
      <SignsWaiting tick={tick} onChanged={refresh} />
      <LiveEdits tick={tick} onChanged={refresh} />
      <ChangeHistory tick={tick} />
    </div>
  );
}

// ------------------------------------------------------------------ questions waiting for approval

function QuestionsWaiting({ tick, onChanged }: { tick: number; onChanged: () => void }) {
  const { data, error, loading, reload } = useLoad(() => adminApi.questions({ status: 'in_review', active: true, size: PENDING_SIZE }), [tick]);
  const { topics } = useTopics();
  const topicLabel = React.useMemo(() => new Map(flattenTopics(topics).map((t) => [t.id, t.label])), [topics]);
  const [busy, setBusy] = React.useState<number | null>(null);
  const [problems, setProblems] = React.useState<Record<number, string[]>>({});
  const [sendBack, setSendBack] = React.useState<QuestionListItem | null>(null);
  const [note, setNote] = React.useState('');

  const approve = async (q: QuestionListItem) => {
    setBusy(q.id);
    try {
      await adminApi.setQuestionStatus(q.id, 'published');
      setProblems((p) => ({ ...p, [q.id]: [] }));
      toast.success(`${q.code} approved`, 'Live on the website now; the app gets it with the next release.');
      onChanged();
    } catch (e) {
      const vi = validationIssues(e);
      if (vi.length) {
        setProblems((p) => ({ ...p, [q.id]: vi.map((i) => i.reason) }));
        toast.error(`${q.code} cannot be published yet`, 'Open it and fix the problems listed under the question.');
      } else toast.error('Approve failed', errorText(e));
    } finally {
      setBusy(null);
    }
  };

  const doSendBack = async () => {
    if (!sendBack) return;
    try {
      await adminApi.setQuestionStatus(sendBack.id, 'draft', note);
      toast.success(`${sendBack.code} sent back`, note.trim() ? 'Your note is shown in the question editor.' : undefined);
      onChanged();
    } catch (e) {
      toast.error('Could not send it back', errorText(e));
    }
  };

  const items = data?.items ?? [];
  return (
    <Panel
      title={`Questions waiting for approval${data ? ` · ${data.totalElements}` : ''}`}
      description="Approving publishes the question. Sending it back returns it to draft with your note."
      bodyClassName="p-0"
    >
      {error && !data ? (
        <div className="p-4"><ErrorBox error={error} onRetry={reload} /></div>
      ) : loading && !data ? (
        <div className="p-4"><LoadingBlock rows={4} /></div>
      ) : items.length === 0 ? (
        <div className="p-4"><Empty icon={FileQuestion} title="No questions waiting" description="Questions submitted for review by content staff appear here." /></div>
      ) : (
        <div className={cn('overflow-x-auto transition-opacity', loading && 'opacity-60')}>
          <table className="w-full text-sm">
            <thead className="bg-muted/60 text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2.5 text-start font-semibold">Code</th>
                <th className="px-3 py-2.5 text-start font-semibold">Question</th>
                <th className="px-3 py-2.5 text-start font-semibold">Topic</th>
                <th className="px-3 py-2.5 text-start font-semibold">Sections</th>
                <th className="px-3 py-2.5 text-start font-semibold">Updated</th>
                <th className="px-3 py-2.5 text-end font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((q) => (
                <tr key={q.id} className="align-top">
                  <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs">
                    <Link href={`/backoffice/content/questions/${q.id}`} className="hover:text-primary hover:underline">{q.code}</Link>
                  </td>
                  <td className="min-w-[240px] max-w-[460px] px-3 py-2.5">
                    <span className="line-clamp-2 leading-relaxed" lang="am">{q.text || <span className="text-subtle-foreground">—</span>}</span>
                    {!q.hasExplanation && (
                      <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-warning"><AlertTriangle className="size-3" /> No explanation</span>
                    )}
                    {(problems[q.id]?.length ?? 0) > 0 && (
                      <ul role="alert" className="mt-1.5 space-y-0.5 rounded-lg bg-destructive-soft px-2.5 py-1.5 text-xs text-destructive-soft-foreground">
                        {problems[q.id].map((m, i) => <li key={i}>{m}</li>)}
                      </ul>
                    )}
                  </td>
                  <td className="max-w-[200px] px-3 py-2.5 text-xs text-muted-foreground">
                    <span className="line-clamp-2">{(q.topicId && topicLabel.get(q.topicId)) || q.topicCode || '—'}</span>
                  </td>
                  <td className="px-3 py-2.5 text-xs tabular-nums">{q.sectionNumbers?.join(', ') || <span className="text-destructive">none</span>}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-xs text-muted-foreground">{fmtDate(q.updatedAt)}</td>
                  <td className="px-3 py-2.5">
                    <div className="flex justify-end gap-1.5">
                      <Button asChild size="sm" variant="ghost">
                        <Link href={`/backoffice/content/questions/${q.id}`}><ExternalLink /> Open</Link>
                      </Button>
                      <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => { setNote(''); setSendBack(q); }}>
                        <Undo2 /> Send back
                      </Button>
                      <Button size="sm" disabled={busy !== null} onClick={() => void approve(q)}>
                        {busy === q.id ? <Spinner /> : <CheckCircle2 />} Approve
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {data && data.totalElements > items.length && (
            <p className="border-t border-border px-4 py-2 text-xs text-muted-foreground">
              Showing the first {items.length} of {data.totalElements}.{' '}
              <Link href="/backoffice/content/questions?status=in_review" className="font-semibold text-primary hover:underline">See all in Questions</Link>
            </p>
          )}
        </div>
      )}
      <ConfirmDialog
        open={!!sendBack}
        onOpenChange={(v) => !v && setSendBack(null)}
        title={`Send ${sendBack?.code ?? ''} back to draft?`}
        description="The writer sees your note in the question editor. The question stays hidden from learners."
        confirmLabel="Send back"
        onConfirm={doSendBack}
      >
        <Field label="Note for the writer (optional)">
          <ATextarea autoFocus rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What should be fixed?" maxLength={800} />
        </Field>
      </ConfirmDialog>
    </Panel>
  );
}

// ------------------------------------------------------------------ new signs waiting for approval

function SignsWaiting({ tick, onChanged }: { tick: number; onChanged: () => void }) {
  const { data, error, loading, reload } = useLoad(() => adminApi.signs(), [tick]);
  const cats = useLoad(() => adminApi.signCategories(), []);
  const [busy, setBusy] = React.useState<number | null>(null);
  const [sendBack, setSendBack] = React.useState<SignAdmin | null>(null);
  const [note, setNote] = React.useState('');
  const items = (data ?? []).filter((s) => s.approval === 'waiting');

  const approve = async (s: SignAdmin) => {
    setBusy(s.id);
    try {
      await adminApi.decideSign(s.id, true);
      toast.success(`${s.code} approved`, 'Live on the website now; the app gets it with the next release.');
      onChanged();
    } catch (e) {
      toast.error('Approve failed', errorText(e));
    } finally {
      setBusy(null);
    }
  };

  const doSendBack = async () => {
    if (!sendBack) return;
    try {
      await adminApi.decideSign(sendBack.id, false, note);
      toast.success(`${sendBack.code} sent back`, note.trim() ? 'Your note is shown when the co-owner opens the sign.' : undefined);
      onChanged();
    } catch (e) {
      toast.error('Could not send it back', errorText(e));
    }
  };

  return (
    <Panel
      title={`New signs waiting for approval${data ? ` · ${items.length}` : ''}`}
      description="Added by co-owners. Learners do not see a new sign until you approve it."
      bodyClassName="p-0"
    >
      {error && !data ? (
        <div className="p-4"><ErrorBox error={error} onRetry={reload} /></div>
      ) : loading && !data ? (
        <div className="p-4"><LoadingBlock rows={2} /></div>
      ) : items.length === 0 ? (
        <div className="p-4"><Empty icon={OctagonAlert} title="No new signs waiting" description="Signs added by co-owners appear here." /></div>
      ) : (
        <ul className={cn('divide-y divide-border transition-opacity', loading && 'opacity-60')}>
          {items.map((s) => {
            const cat = cats.data?.find((c) => c.id === s.categoryId);
            return (
              <li key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <MediaThumb url={s.mediaUrl} className="size-16 shrink-0 p-1" />
                <div className="min-w-[200px] flex-1 space-y-0.5">
                  <p className="text-sm font-semibold"><span className="font-mono text-xs">{s.code}</span> <span lang="am">{am(s.name)}</span></p>
                  <p className="line-clamp-3 text-xs text-muted-foreground" lang="am">{am(s.description) || '—'}</p>
                  <p className="text-[11px] text-muted-foreground">
                    <span lang="am">{am(cat?.name) || s.categoryCode}</span> · {s.sectionNumber ? `§${s.sectionNumber}` : 'no book section'} ·{' '}
                    {s.free ? 'free for all learners' : 'premium'}
                  </p>
                </div>
                <div className="flex gap-1.5">
                  <Button asChild size="sm" variant="ghost">
                    <Link href={`/backoffice/content/signs?sign=${s.id}`}><ExternalLink /> Open</Link>
                  </Button>
                  <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => { setNote(''); setSendBack(s); }}>
                    <Undo2 /> Send back
                  </Button>
                  <Button size="sm" disabled={busy !== null} onClick={() => void approve(s)}>
                    {busy === s.id ? <Spinner /> : <CheckCircle2 />} Approve
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <ConfirmDialog
        open={!!sendBack}
        onOpenChange={(v) => !v && setSendBack(null)}
        title={`Send sign ${sendBack?.code ?? ''} back?`}
        description="The co-owner sees your note when they open the sign. It stays hidden from learners."
        confirmLabel="Send back"
        onConfirm={doSendBack}
      >
        <Field label="Note for the co-owner (optional)">
          <ATextarea autoFocus rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What should be fixed?" maxLength={800} />
        </Field>
      </ConfirmDialog>
    </Panel>
  );
}

// ------------------------------------------------------------------ live edits to check

function ChangeItem({ c }: { c: ContentChange }) {
  const href = changeHref(c);
  const label = c.entityLabel || (c.entityId != null ? `#${c.entityId}` : '');
  return (
    <span className="flex flex-col">
      <span className="text-[11px] font-semibold text-muted-foreground">{entityLabel(c.entityType)}</span>
      {href ? (
        <Link href={href} className="font-mono text-xs font-semibold hover:text-primary hover:underline">{label || 'Open'}</Link>
      ) : (
        <span className="font-mono text-xs">{label || '—'}</span>
      )}
    </span>
  );
}

function Who({ c }: { c: ContentChange }) {
  return (
    <span className="flex flex-col">
      <span className="text-xs">{c.changedBy || '—'}</span>
      {c.changedByRole && <span className="text-[11px] text-muted-foreground">{roleLabel(c.changedByRole)}</span>}
    </span>
  );
}

function LiveEdits({ tick, onChanged }: { tick: number; onChanged: () => void }) {
  const [page, setPage] = React.useState(0);
  const { data, error, loading, reload } = useLoad(() => adminApi.reviewChanges({ pending: true, page, size: PENDING_SIZE }), [tick, page]);
  const [busy, setBusy] = React.useState<number | 'all' | null>(null);
  const items = data?.items ?? [];

  const check = async (ids: number[], which: number | 'all') => {
    if (!ids.length) return;
    setBusy(which);
    try {
      const r = await adminApi.markChangesChecked(ids);
      toast.success(r.checked === 1 ? '1 edit marked checked' : `${r.checked} edits marked checked`);
      if (which === 'all') setPage(0);
      onChanged();
    } catch (e) {
      toast.error('Could not mark checked', errorText(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Panel
      title={`Live edits to check${data ? ` · ${data.totalElements}` : ''}`}
      description="Content staff edited these book sections and signs. The changes are already live; open them to check, then mark them checked."
      actions={
        items.length > 0 && (
          <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => void check(items.map((c) => c.id), 'all')}>
            {busy === 'all' ? <Spinner /> : <CheckCheck />} Mark all checked{data && data.totalPages > 1 ? ' (this page)' : ''}
          </Button>
        )
      }
      bodyClassName="p-0"
    >
      {error && !data ? (
        <div className="p-4"><ErrorBox error={error} onRetry={reload} /></div>
      ) : loading && !data ? (
        <div className="p-4"><LoadingBlock rows={3} /></div>
      ) : items.length === 0 ? (
        <div className="p-4"><Empty icon={CheckCheck} title="Nothing to check" description="Edits by content staff to book sections and signs appear here." /></div>
      ) : (
        <div className={cn('overflow-x-auto transition-opacity', loading && 'opacity-60')}>
          <table className="w-full text-sm">
            <thead className="bg-muted/60 text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2.5 text-start font-semibold">Item</th>
                <th className="px-3 py-2.5 text-start font-semibold">Change</th>
                <th className="px-3 py-2.5 text-start font-semibold">Who</th>
                <th className="px-3 py-2.5 text-start font-semibold">When</th>
                <th className="px-3 py-2.5 text-end font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((c) => (
                <tr key={c.id} className="align-top">
                  <td className="px-3 py-2.5"><ChangeItem c={c} /></td>
                  <td className="min-w-[220px] max-w-[460px] px-3 py-2.5">
                    <span className="block text-xs font-semibold">{actionLabel(c.action)}</span>
                    {c.summary && <span className="line-clamp-3 text-xs text-muted-foreground">{c.summary}</span>}
                  </td>
                  <td className="px-3 py-2.5"><Who c={c} /></td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-xs text-muted-foreground">{fmtDate(c.changedAt)}</td>
                  <td className="px-3 py-2.5">
                    <div className="flex justify-end gap-1.5">
                      {changeHref(c) && (
                        <Button asChild size="sm" variant="ghost">
                          <Link href={changeHref(c)!}><ExternalLink /> Open</Link>
                        </Button>
                      )}
                      <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => void check([c.id], c.id)}>
                        {busy === c.id ? <Spinner /> : <CheckCheck />} Mark checked
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {data && data.totalPages > 1 && (
            <div className="border-t border-border px-4 pb-3">
              <Pager page={data.page} totalPages={data.totalPages} total={data.totalElements} onPage={setPage} />
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}

// ------------------------------------------------------------------ change history

function ChangeHistory({ tick }: { tick: number }) {
  const [type, setType] = React.useState('');
  const [page, setPage] = React.useState(0);
  const { data, error, loading, reload } = useLoad(
    () => adminApi.reviewChanges({ pending: false, entityType: type || undefined, page, size: HISTORY_SIZE }),
    [tick, type, page],
  );
  const items = data?.items ?? [];

  return (
    <Panel
      title="Change history"
      description="Every content change in the back office, newest first."
      actions={
        <ASelect
          value={type}
          onChange={(e) => {
            setType(e.target.value);
            setPage(0);
          }}
          className="h-8 w-44 text-xs"
          aria-label="Type"
        >
          <option value="">All types</option>
          {Object.entries(CHANGE_ENTITY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </ASelect>
      }
      bodyClassName="p-0"
    >
      {error && !data ? (
        <div className="p-4"><ErrorBox error={error} onRetry={reload} /></div>
      ) : loading && !data ? (
        <div className="p-4"><LoadingBlock rows={5} /></div>
      ) : items.length === 0 ? (
        <div className="p-4"><Empty icon={History} title="No changes recorded" description={type ? 'Nothing of this type yet.' : 'Content changes appear here.'} /></div>
      ) : (
        <div className={cn('overflow-x-auto transition-opacity', loading && 'opacity-60')}>
          <table className="w-full text-sm">
            <thead className="bg-muted/60 text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2.5 text-start font-semibold">When</th>
                <th className="px-3 py-2.5 text-start font-semibold">Item</th>
                <th className="px-3 py-2.5 text-start font-semibold">Change</th>
                <th className="px-3 py-2.5 text-start font-semibold">Who</th>
                <th className="px-3 py-2.5 text-start font-semibold">Check</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((c) => (
                <tr key={c.id} className="align-top">
                  <td className="whitespace-nowrap px-3 py-2.5 text-xs text-muted-foreground">{fmtDate(c.changedAt)}</td>
                  <td className="px-3 py-2.5"><ChangeItem c={c} /></td>
                  <td className="min-w-[220px] max-w-[460px] px-3 py-2.5">
                    <span className="block text-xs font-semibold">{actionLabel(c.action)}</span>
                    {c.summary && <span className="line-clamp-3 text-xs text-muted-foreground">{c.summary}</span>}
                  </td>
                  <td className="px-3 py-2.5"><Who c={c} /></td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-xs">
                    {!c.needsReview ? (
                      <span className="text-subtle-foreground">—</span>
                    ) : c.reviewedAt ? (
                      <span className="text-muted-foreground" title={fmtDate(c.reviewedAt)}>Checked{c.reviewedBy ? ` by ${c.reviewedBy}` : ''}</span>
                    ) : (
                      <StatusPill status="pending" label="to check" />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {data && (
            <div className="border-t border-border px-4 pb-3">
              <Pager page={data.page} totalPages={data.totalPages} total={data.totalElements} onPage={setPage} />
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}
