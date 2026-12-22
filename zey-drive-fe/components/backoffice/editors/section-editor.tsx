'use client';

import * as React from 'react';
import { AlertTriangle, ExternalLink, Eye, FileQuestion, Code2, Info, Lock, Plus, Save, Unlock } from 'lucide-react';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toaster';
import { MarkdownView } from '@/components/content/markdown-view';
import { adminApi, errorText, validationIssues } from '@/lib/admin/api';
import { invalidateRef } from '@/lib/admin/ref-data';
import { trimMap } from '@/lib/admin/editors';
import { notifyReviewChanged, useStaffRole } from '@/lib/admin/staff';
import type { BookAdmin, LangMap, SectionAdmin, SectionDraft, TranslationStatus, TranslationView } from '@/lib/admin/types';
import { CONTENT_LANGS } from '@/lib/admin/types';
import {
  AInput, ASelect, ErrorBox, Field, Kbd, LoadingBlock, Panel, Spinner, StatusPill, Toggle, fmtDate, useLoad,
  useSaveShortcut, useUnsavedGuard,
} from '@/components/backoffice/kit';
import { LangTabs, LicenceScopePicker } from '@/components/backoffice/pickers';
import { MarkdownEditor } from '@/components/backoffice/markdown-editor';

type FreeMode = 'inherit' | 'free' | 'paid';

interface SectionForm {
  title: LangMap;
  bodyMd: LangMap;
  freeMode: FreeMode;
  licenceCategoryIds: number[];
  target: string;
  sort: string;
  active: boolean;
}

function toForm(s: SectionAdmin): SectionForm {
  return {
    title: { am: '', ...s.title },
    bodyMd: { am: '', ...(s.bodyMd ?? {}) },
    freeMode: s.isFree === true ? 'free' : s.isFree === false ? 'paid' : 'inherit',
    licenceCategoryIds: s.licenceCategoryIds ?? [],
    target: s.targetQuestions != null ? String(s.targetQuestions) : '',
    sort: s.sort != null ? String(s.sort) : '',
    active: s.active !== false,
  };
}

function toDraft(f: SectionForm): SectionDraft {
  const body: Record<string, string> = {};
  for (const [k, v] of Object.entries(f.bodyMd)) body[k] = (v ?? '').replace(/\s+$/, '');
  return {
    title: trimMap(f.title),
    bodyMd: body,
    ...(f.freeMode === 'inherit' ? { inheritFree: true } : { isFree: f.freeMode === 'free' }),
    licenceCategoryIds: f.licenceCategoryIds,
    ...(f.target.trim() !== '' ? { targetQuestions: Number(f.target) } : {}),
    ...(f.sort.trim() !== '' ? { sort: Number(f.sort) } : {}),
    active: f.active,
  };
}

/**
 * Content staff may change the wording, order and question target only. Free access, active, number/chapter and
 * licence categories are admin work, so they are left out of the request.
 */
function toStaffDraft(f: SectionForm): SectionDraft {
  const { title, bodyMd, targetQuestions, sort } = toDraft(f);
  return { title, bodyMd, ...(targetQuestions !== undefined ? { targetQuestions } : {}), ...(sort !== undefined ? { sort } : {}) };
}

const TR_STATUSES: TranslationStatus[] = ['draft', 'machine', 'reviewed', 'published'];

interface Props {
  id: number;
  book?: BookAdmin;
  onDirtyChange: (dirty: boolean) => void;
  onAddSubsection: (number: string, bookId?: number) => void;
}

export function SectionEditor({ id, book, onDirtyChange, onAddSubsection }: Props) {
  const { data, error, loading, reload } = useLoad(() => adminApi.section(id), [id]);
  if (error && !data) return <ErrorBox error={error} onRetry={reload} />;
  if (loading || !data || data.id !== id) return <LoadingBlock rows={10} />;
  return <SectionForm key={`${data.id}:${data.updatedAt}`} section={data} book={book} onDirtyChange={onDirtyChange} onAddSubsection={onAddSubsection} onReload={reload} />;
}

function SectionForm({
  section,
  book,
  onDirtyChange,
  onAddSubsection,
  onReload,
}: {
  section: SectionAdmin;
  book?: BookAdmin;
  onDirtyChange: (d: boolean) => void;
  onAddSubsection: (number: string, bookId?: number) => void;
  onReload: () => void;
}) {
  const [form, setForm] = React.useState<SectionForm>(() => toForm(section));
  const [baseline, setBaseline] = React.useState(() => JSON.stringify(toDraft(toForm(section))));
  const [lang, setLang] = React.useState('am');
  const [sourceView, setSourceView] = React.useState<'preview' | 'source'>('preview');
  const [saving, setSaving] = React.useState(false);
  const [issues, setIssues] = React.useState<string[]>([]);
  const [mdErrors, setMdErrors] = React.useState<string[]>([]);
  const [translations, setTranslations] = React.useState<TranslationView[] | null>(null);
  const [trTick, setTrTick] = React.useState(0);
  const { isAdmin } = useStaffRole();

  const dirty = JSON.stringify(toDraft(form)) !== baseline;
  useUnsavedGuard(dirty);
  React.useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);
  React.useEffect(() => () => onDirtyChange(false), [onDirtyChange]);

  React.useEffect(() => {
    let cancelled = false;
    adminApi
      .translations('book-sections', section.id)
      .then((t) => !cancelled && setTranslations(t))
      .catch(() => !cancelled && setTranslations(null));
    return () => {
      cancelled = true;
    };
  }, [section.id, trTick]);

  const set = (patch: Partial<SectionForm>) => {
    setForm((f) => ({ ...f, ...patch }));
    setIssues([]);
  };

  // Client checks mirroring the server.
  const localIssues: string[] = [];
  if (!form.title.am?.trim()) localIssues.push('Amharic title is required');
  for (const l of CONTENT_LANGS) {
    if (l.code === 'am') continue;
    if (form.bodyMd[l.code]?.trim() && !form.title[l.code]?.trim()) localIssues.push(`${l.native}: a translated body needs a translated title`);
  }
  if (form.target.trim() !== '' && (!/^\d+$/.test(form.target.trim()))) localIssues.push('Target questions must be a whole number ≥ 0');
  if (form.sort.trim() !== '' && !/^-?\d+$/.test(form.sort.trim())) localIssues.push('Sort must be a whole number');
  const clearedTarget = section.targetQuestions != null && form.target.trim() === '';

  const save = async () => {
    if (saving) return;
    if (localIssues.length) {
      toast.error('Cannot save', localIssues[0]);
      return;
    }
    if (!dirty) {
      toast.info('No changes to save');
      return;
    }
    setSaving(true);
    try {
      const saved = await adminApi.updateSection(section.id, isAdmin ? toDraft(form) : toStaffDraft(form));
      const f = toForm(saved);
      setForm(f);
      setBaseline(JSON.stringify(toDraft(f)));
      setIssues([]);
      setTrTick((t) => t + 1);
      toast.success(`Saved ${saved.number}`, isAdmin ? undefined : 'Live now. An admin will check the change.');
      void invalidateRef('books');
      notifyReviewChanged();
    } catch (e) {
      const vi = validationIssues(e);
      setIssues(vi.length ? vi.map((i) => i.reason) : [errorText(e)]);
      toast.error('Save failed', vi.length ? vi.map((i) => i.reason).join(' · ') : errorText(e));
    } finally {
      setSaving(false);
    }
  };
  useSaveShortcut(() => void save());

  const setTrStatus = async (l: string, status: TranslationStatus) => {
    const tr = translations?.find((t) => t.lang === l);
    if (!tr?.exists) return;
    try {
      await adminApi.putTranslation('book-sections', section.id, l, { status, fields: tr.fields });
      toast.success(`${tr.nativeName}: ${status}`, status === 'published' ? 'Learners can now read this translation.' : 'Hidden from learners until published.');
      setTrTick((t) => t + 1);
    } catch (e) {
      toast.error('Could not change the status', errorText(e));
    }
  };

  const bookFree = !!book?.isFree;
  const effective = form.freeMode === 'inherit' ? bookFree : form.freeMode === 'free';
  const tr = translations?.find((t) => t.lang === lang);
  const mediaPrefix = (form.bodyMd.am ?? '').includes('media:signs/') ? `signs/${section.number}/` : `book/${section.number}/`;
  const langName = CONTENT_LANGS.find((l) => l.code === lang)?.native ?? lang;

  return (
    <div className="space-y-4 pb-10">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-muted-foreground">
            Section · {book ? `Chapter ${book.number}` : section.bookCode}
          </p>
          <h1 className="flex flex-wrap items-center gap-2 text-xl font-bold">
            <span className="tabular-nums text-primary">{section.number}</span>
            <span className="min-w-0 break-words">{form.title.am || '—'}</span>
            {!form.active && <StatusPill status="inactive" />}
            {dirty && <span className="rounded-full bg-highlight-soft px-2 py-0.5 text-[11px] font-semibold text-highlight-soft-foreground">unsaved</span>}
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Updated {fmtDate(section.updatedAt)} · {section.questionCount ?? 0} questions · {section.signIds?.length ?? 0} linked signs ·{' '}
            {effective ? 'Free' : 'Paid'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm" variant="ghost">
            <Link href={`/practice/book/section/${encodeURIComponent(section.number)}`} target="_blank"><ExternalLink /> Reader</Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href={`/backoffice/content/questions?sectionId=${section.id}`}><FileQuestion /> Questions ({section.questionCount ?? 0})</Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href={`/backoffice/content/questions/new?sectionId=${section.id}`}><Plus /> Add question</Link>
          </Button>
          {isAdmin && (
            <Button size="sm" variant="ghost" onClick={() => onAddSubsection(`${section.number}.`, section.bookId)}>
              <Plus /> Subsection
            </Button>
          )}
          <Button size="sm" onClick={() => void save()} disabled={saving || !dirty} title="Ctrl+S">
            {saving ? <Spinner /> : <Save />} Save <Kbd>Ctrl S</Kbd>
          </Button>
        </div>
      </div>

      {!isAdmin && (
        <div role="note" className="flex items-start gap-2 rounded-xl border border-highlight/30 bg-highlight-soft px-3 py-2 text-sm text-highlight-soft-foreground">
          <Info className="mt-0.5 size-4 shrink-0" />
          <span>Your changes go live at once. An admin will check them. Free access, switching the section on or off and its licence categories are set by an admin.</span>
        </div>
      )}

      {(issues.length > 0 || localIssues.length > 0) && (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive-soft p-3 text-sm text-destructive-soft-foreground">
          <p className="flex items-center gap-2 font-semibold"><AlertTriangle className="size-4" /> Fix before saving</p>
          <ul className="mt-1 list-disc space-y-0.5 ps-6">
            {[...localIssues, ...issues].map((m, i) => <li key={i}>{m}</li>)}
          </ul>
        </div>
      )}

      <div className="grid gap-4 2xl:grid-cols-[minmax(0,1fr)_320px]">
        {/* Content */}
        <div className="min-w-0 space-y-4">
          <Panel
            title={lang === 'am' ? 'Content (Amharic source)' : `Translation · ${langName}`}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                {lang !== 'am' && tr?.exists && (
                  <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    {tr.isStale && <StatusPill status="stale" label="stale" />}
                    Status
                    <ASelect
                      value={tr.status ?? 'published'}
                      onChange={(e) => void setTrStatus(lang, e.target.value as TranslationStatus)}
                      disabled={dirty}
                      title={dirty ? 'Save first' : 'Only published translations reach learners'}
                      className="h-7 w-28 text-xs"
                    >
                      {TR_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </ASelect>
                  </label>
                )}
                <LangTabs value={lang} onChange={setLang} filled={(l) => !!form.title[l]?.trim()} />
              </div>
            }
          >
            {lang === 'am' ? (
              <div className="space-y-3">
                <Field label="Title" required>
                  <AInput value={form.title.am ?? ''} onChange={(e) => set({ title: { ...form.title, am: e.target.value } })} className="h-10 text-base font-semibold" aria-invalid={!form.title.am?.trim()} />
                </Field>
                <Field label="Body" hint="Restricted Markdown (CONTRACT §2.1). Images must be uploaded first; insert them with the image button.">
                  <MarkdownEditor
                    value={form.bodyMd.am ?? ''}
                    onChange={(v) => set({ bodyMd: { ...form.bodyMd, am: v } })}
                    minHeight={460}
                    mediaPrefix={mediaPrefix}
                    onCheck={(c) => setMdErrors(c?.errors ?? [])}
                    placeholder={'የመጀመሪያው አንቀጽ ለተቆለፉ ተጠቃሚዎችም ይታያል።\n\n## ንዑስ ርዕስ\n\n| ምልክት | ትርጉም |\n|---|---|\n| ![](media:signs/1.1.1/1.png) | … |'}
                  />
                </Field>
              </div>
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="min-w-0 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-muted-foreground">አማርኛ (source, read-only)</span>
                    <button type="button" onClick={() => setSourceView((v) => (v === 'preview' ? 'source' : 'preview'))} className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground">
                      {sourceView === 'preview' ? <><Code2 className="size-3.5" /> Source</> : <><Eye className="size-3.5" /> Preview</>}
                    </button>
                  </div>
                  <p className="rounded-lg bg-muted/60 px-3 py-2 font-semibold">{form.title.am}</p>
                  <div className="max-h-[560px] overflow-y-auto rounded-xl border border-border bg-background/60 p-3">
                    {sourceView === 'preview' ? (
                      <MarkdownView source={form.bodyMd.am} size="sm" />
                    ) : (
                      <pre className="whitespace-pre-wrap break-words font-mono text-[12px] leading-relaxed">{form.bodyMd.am}</pre>
                    )}
                  </div>
                </div>
                <div className="min-w-0 space-y-2">
                  <span className="text-xs font-semibold text-muted-foreground">
                    {langName} {tr && !tr.exists && '· not translated yet'}
                  </span>
                  <AInput
                    value={form.title[lang] ?? ''}
                    onChange={(e) => set({ title: { ...form.title, [lang]: e.target.value } })}
                    placeholder={`Title (${langName})`}
                    className="h-10 font-semibold"
                  />
                  <MarkdownEditor
                    key={lang}
                    value={form.bodyMd[lang] ?? ''}
                    onChange={(v) => set({ bodyMd: { ...form.bodyMd, [lang]: v } })}
                    minHeight={460}
                    defaultMode="write"
                    mediaPrefix={mediaPrefix}
                    previewSize="sm"
                    placeholder="Translate the Amharic body. Keep tables and media: images as they are."
                  />
                  <p className="text-xs text-subtle-foreground">Clear both title and body to remove this translation. New translations are saved as published.</p>
                </div>
              </div>
            )}
          </Panel>
        </div>

        {/* Settings */}
        <aside className="space-y-4">
          <Panel title="Access" description={isAdmin ? undefined : 'Set by an admin.'}>
            <div className="space-y-4">
              <Field label="Free to read">
                <div className={cn('grid grid-cols-3 rounded-lg border border-border bg-muted/50 p-0.5', !isAdmin && 'opacity-60')}>
                  {(
                    [
                      ['inherit', 'Inherit'],
                      ['free', 'Free'],
                      ['paid', 'Paid'],
                    ] as const
                  ).map(([m, label]) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => set({ freeMode: m })}
                      disabled={!isAdmin}
                      aria-pressed={form.freeMode === m}
                      className={cn('h-8 rounded-md text-xs font-semibold disabled:cursor-not-allowed', form.freeMode === m ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground enabled:hover:text-foreground')}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </Field>
              <div className={cn('flex items-start gap-2 rounded-lg px-3 py-2 text-xs', effective ? 'bg-success-soft text-success-soft-foreground' : 'bg-muted text-muted-foreground')}>
                {effective ? <Unlock className="mt-0.5 size-3.5 shrink-0" /> : <Lock className="mt-0.5 size-3.5 shrink-0" />}
                <span>
                  Effective: <b>{effective ? 'Free' : 'Paid'}</b>
                  {form.freeMode === 'inherit'
                    ? ` (inherited from chapter ${book?.number ?? section.bookCode}, which is ${bookFree ? 'free' : 'paid'})`
                    : ' (set on this section)'}
                  {!effective && '. Locked learners see only the first paragraph.'}
                </span>
              </div>
              <Field label="Licence categories" hint="Empty = every licence category.">
                <LicenceScopePicker value={form.licenceCategoryIds} onChange={(ids) => set({ licenceCategoryIds: ids })} disabled={!isAdmin} />
              </Field>
            </div>
          </Panel>

          <Panel title="What locked learners see">
            {form.bodyMd.am?.trim() ? (
              <div className="relative max-h-48 overflow-hidden rounded-xl border border-border bg-background/60 p-3">
                <MarkdownView source={form.bodyMd.am} teaser size="sm" />
              </div>
            ) : (
              <p className="text-xs text-subtle-foreground">The first paragraph of the body is the teaser.</p>
            )}
            {mdErrors.length > 0 && <p className="mt-2 text-xs text-destructive">{mdErrors.length} Markdown problem(s) in the body.</p>}
          </Panel>

          <Panel title="Coverage and order">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Target questions" hint={clearedTarget ? 'The server cannot clear a target yet; enter a number.' : 'Empty = automatic.'} error={clearedTarget ? 'Cannot reset to automatic' : undefined}>
                <AInput inputMode="numeric" value={form.target} onChange={(e) => set({ target: e.target.value })} placeholder="auto" />
              </Field>
              <Field label="Sort">
                <AInput inputMode="numeric" value={form.sort} onChange={(e) => set({ sort: e.target.value })} />
              </Field>
            </div>
            <div className="mt-4">
              <Toggle
                checked={form.active}
                onChange={(v) => set({ active: v })}
                disabled={!isAdmin}
                label="Active"
                hint={isAdmin ? 'Inactive sections are hidden from learners and the next release.' : 'Only an admin switches a section on or off.'}
              />
            </div>
          </Panel>

          {translations && (
            <Panel title="Translations">
              <ul className="space-y-1.5 text-sm">
                {translations.map((t) => (
                  <li key={t.lang} className="flex items-center justify-between gap-2">
                    <button type="button" onClick={() => setLang(t.lang)} className="truncate text-start hover:text-primary">{t.nativeName}</button>
                    {t.isSource ? (
                      <StatusPill status="published" label="source" />
                    ) : t.exists ? (
                      <span className="flex gap-1">
                        {t.isStale && <StatusPill status="stale" />}
                        <StatusPill status={t.status} />
                      </span>
                    ) : (
                      <StatusPill status="missing" />
                    )}
                  </li>
                ))}
              </ul>
              <button type="button" onClick={() => (!dirty || window.confirm('Discard unsaved changes?')) && onReload()} className="mt-3 text-xs font-semibold text-muted-foreground hover:text-foreground">Reload from server</button>
            </Panel>
          )}
        </aside>
      </div>
    </div>
  );
}
