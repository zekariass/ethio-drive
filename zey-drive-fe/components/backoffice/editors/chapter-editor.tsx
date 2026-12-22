'use client';

import * as React from 'react';
import { AlertTriangle, Info, Plus, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/components/ui/toaster';
import { adminApi, errorText, validationIssues } from '@/lib/admin/api';
import { invalidateRef, type FlatSection } from '@/lib/admin/ref-data';
import { SECTION_NUMBER_RE, parentNumber, trimMap } from '@/lib/admin/editors';
import { useStaffRole } from '@/lib/admin/staff';
import type { BookAdmin, BookDraft, LangMap, SectionAdmin } from '@/lib/admin/types';
import { CONTENT_LANGS } from '@/lib/admin/types';
import {
  AInput, ASelect, ATextarea, Field, Kbd, Panel, Spinner, StatusPill, Toggle, am, useSaveShortcut, useUnsavedGuard,
} from '@/components/backoffice/kit';
import { LangTabs, LicenceScopePicker } from '@/components/backoffice/pickers';

interface ChapterForm {
  title: LangMap;
  description: LangMap;
  sort: string;
  isFree: boolean;
  licenceCategoryIds: number[];
  active: boolean;
}

const toForm = (b: BookAdmin): ChapterForm => ({
  title: { am: '', ...b.title },
  description: { am: '', ...(b.description ?? {}) },
  sort: b.sort != null ? String(b.sort) : '',
  isFree: !!b.isFree,
  licenceCategoryIds: b.licenceCategoryIds ?? [],
  active: b.active !== false,
});

const toDraft = (f: ChapterForm): BookDraft => ({
  title: trimMap(f.title),
  description: trimMap(f.description),
  ...(f.sort.trim() ? { sort: Number(f.sort) } : {}),
  isFree: f.isFree,
  licenceCategoryIds: f.licenceCategoryIds,
  active: f.active,
});

/** Chapter (book) editor: titles, description, free flag, licence scope, order and active. Read only for content staff. */
export function ChapterEditor({
  book,
  onDirtyChange,
  onNewSection,
  onOpenSection,
}: {
  book: BookAdmin;
  onDirtyChange: (d: boolean) => void;
  onNewSection: (bookId: number) => void;
  onOpenSection: (id: number) => void;
}) {
  const [form, setForm] = React.useState<ChapterForm>(() => toForm(book));
  const [baseline, setBaseline] = React.useState(() => JSON.stringify(toDraft(toForm(book))));
  const [lang, setLang] = React.useState('am');
  const [saving, setSaving] = React.useState(false);
  const [issues, setIssues] = React.useState<string[]>([]);
  const { isAdmin } = useStaffRole();
  const readOnly = !isAdmin;
  const dirty = JSON.stringify(toDraft(form)) !== baseline;
  useUnsavedGuard(dirty);
  React.useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);
  React.useEffect(() => () => onDirtyChange(false), [onDirtyChange]);

  const set = (p: Partial<ChapterForm>) => {
    setForm((f) => ({ ...f, ...p }));
    setIssues([]);
  };

  const save = async () => {
    if (saving || !dirty || readOnly) return;
    if (!form.title.am?.trim()) {
      toast.error('Cannot save', 'Amharic title is required');
      return;
    }
    setSaving(true);
    try {
      const saved = await adminApi.updateBook(book.id, toDraft(form));
      const f = toForm(saved);
      setForm(f);
      setBaseline(JSON.stringify(toDraft(f)));
      toast.success(`Saved chapter ${saved.number}`);
      void invalidateRef('books');
    } catch (e) {
      const vi = validationIssues(e);
      setIssues(vi.length ? vi.map((i) => i.reason) : [errorText(e)]);
      toast.error('Save failed', errorText(e));
    } finally {
      setSaving(false);
    }
  };
  useSaveShortcut(() => void save());

  const langName = CONTENT_LANGS.find((l) => l.code === lang)?.native;
  const top = book.sections ?? [];

  return (
    <div className="space-y-4 pb-10">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-muted-foreground">Chapter · {book.code}</p>
          <h1 className="flex flex-wrap items-center gap-2 text-xl font-bold">
            <span className="text-primary tabular-nums">{book.number}.</span> {form.title.am || '—'}
            {form.isFree ? <StatusPill status="published" label="free" /> : <StatusPill status="draft" label="paid" />}
            {!form.active && <StatusPill status="inactive" />}
            {dirty && <span className="rounded-full bg-highlight-soft px-2 py-0.5 text-[11px] font-semibold text-highlight-soft-foreground">unsaved</span>}
          </h1>
        </div>
        {!readOnly && (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => onNewSection(book.id)}><Plus /> New section</Button>
            <Button size="sm" onClick={() => void save()} disabled={saving || !dirty}>
              {saving ? <Spinner /> : <Save />} Save <Kbd>Ctrl S</Kbd>
            </Button>
          </div>
        )}
      </div>

      {readOnly && (
        <div role="note" className="flex items-start gap-2 rounded-xl border border-border bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
          <Info className="mt-0.5 size-4 shrink-0" />
          <span>Chapters are changed by an admin. Open a section below or in the tree to edit its text.</span>
        </div>
      )}

      {issues.length > 0 && (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive-soft p-3 text-sm text-destructive-soft-foreground">
          {issues.map((m, i) => <p key={i} className="flex items-center gap-2"><AlertTriangle className="size-4" />{m}</p>)}
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Panel title="Title and description" actions={<LangTabs value={lang} onChange={setLang} filled={(l) => !!form.title[l]?.trim()} />}>
          <div className="space-y-3">
            {lang !== 'am' && <p className="rounded-lg bg-muted/60 px-3 py-2 text-sm">{form.title.am}</p>}
            <Field label={`Title (${langName})`} required={lang === 'am'}>
              <AInput value={form.title[lang] ?? ''} readOnly={readOnly} onChange={(e) => set({ title: { ...form.title, [lang]: e.target.value } })} className="h-10 text-base font-semibold" />
            </Field>
            {lang !== 'am' && form.description.am && <p className="whitespace-pre-wrap rounded-lg bg-muted/60 px-3 py-2 text-sm">{form.description.am}</p>}
            <Field label={`Description (${langName})`} hint="Shown on the chapter card in the reader.">
              <ATextarea rows={4} value={form.description[lang] ?? ''} readOnly={readOnly} onChange={(e) => set({ description: { ...form.description, [lang]: e.target.value } })} />
            </Field>
          </div>
        </Panel>
        <div className="space-y-4">
          <Panel title="Access and order">
            <div className="space-y-4">
              <Toggle checked={form.isFree} onChange={(v) => set({ isFree: v })} disabled={readOnly} label="Free chapter" hint="Sections inherit this unless they set their own value." />
              <Field label="Licence categories" hint="Empty = every licence category.">
                <LicenceScopePicker value={form.licenceCategoryIds} onChange={(ids) => set({ licenceCategoryIds: ids })} disabled={readOnly} />
              </Field>
              <Field label="Sort">
                <AInput inputMode="numeric" value={form.sort} readOnly={readOnly} onChange={(e) => set({ sort: e.target.value })} />
              </Field>
              <Toggle checked={form.active} onChange={(v) => set({ active: v })} disabled={readOnly} label="Active" hint="Inactive chapters are hidden from learners." />
            </div>
          </Panel>
          <Panel title={`Sections (${book.sectionCount ?? top.length})`}>
            {top.length === 0 ? (
              <p className="text-sm text-muted-foreground">No sections yet.</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {top.map((s: SectionAdmin) => (
                  <li key={s.id}>
                    <button type="button" onClick={() => onOpenSection(s.id)} className="flex w-full gap-2 rounded-lg px-2 py-1 text-start hover:bg-accent">
                      <span className="font-semibold tabular-nums text-muted-foreground">{s.number}</span>
                      <span className="truncate">{am(s.title)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ create dialogs

export function NewChapterDialog({
  open,
  onOpenChange,
  books,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  books: BookAdmin[];
  onCreated: (b: BookAdmin) => void;
}) {
  const nextNo = React.useMemo(() => Math.max(0, ...books.map((b) => Number(b.number) || 0)) + 1, [books]);
  const [number, setNumber] = React.useState('');
  const [code, setCode] = React.useState('');
  const [title, setTitle] = React.useState('');
  const [isFree, setIsFree] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => {
      setNumber(String(nextNo));
      setCode(`ch${String(nextNo).padStart(2, '0')}`);
      setTitle('');
      setIsFree(false);
      setErr(null);
    });
    return () => window.clearTimeout(t);
  }, [open, nextNo]);

  const problems: string[] = [];
  if (!/^\d+$/.test(number)) problems.push('Number must be a whole number like 11');
  else if (books.some((b) => b.number === number)) problems.push(`Chapter ${number} already exists`);
  if (!/^[a-z0-9_-]+$/i.test(code)) problems.push('Code: letters, digits, - and _ only');
  else if (books.some((b) => b.code === code)) problems.push(`Code ${code} already exists`);
  if (!title.trim()) problems.push('Amharic title is required');

  const create = async () => {
    if (problems.length || busy) return;
    setBusy(true);
    setErr(null);
    try {
      const b = await adminApi.createBook({ code, number, title: { am: title.trim() }, isFree, sort: Number(number) * 10, licenceCategoryIds: [] });
      toast.success(`Created chapter ${b.number}`);
      await invalidateRef('books');
      onCreated(b);
      onOpenChange(false);
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>New chapter</DialogTitle>
          <DialogDescription>A chapter is a top-level book (its sections are numbered {number || 'N'}.1, {number || 'N'}.2…).</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void create();
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <Field label="Number" required><AInput value={number} onChange={(e) => setNumber(e.target.value.trim())} /></Field>
            <Field label="Code" required><AInput value={code} onChange={(e) => setCode(e.target.value.trim())} className="font-mono" /></Field>
          </div>
          <Field label="Title (Amharic)" required><AInput autoFocus value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
          <Toggle checked={isFree} onChange={setIsFree} label="Free chapter" />
          {(err || (problems.length > 0 && title)) && <p className="text-xs font-medium text-destructive">{err ?? problems[0]}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={busy || problems.length > 0}>{busy && <Spinner />} Create</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function NewSectionDialog({
  open,
  onOpenChange,
  books,
  sections,
  defaults,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  books: BookAdmin[];
  sections: FlatSection[];
  defaults: { bookId?: number; number?: string };
  onCreated: (s: SectionAdmin) => void;
}) {
  const [bookId, setBookId] = React.useState<number | undefined>();
  const [number, setNumber] = React.useState('');
  const [title, setTitle] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState<string | null>(null);

  const suggest = React.useCallback(
    (bId?: number) => {
      const b = books.find((x) => x.id === bId);
      if (!b) return '';
      const top = sections.filter((s) => s.bookId === b.id && s.depth === 0).map((s) => Number(s.number.split('.')[1]) || 0);
      return `${b.number}.${Math.max(0, ...top) + 1}`;
    },
    [books, sections],
  );

  React.useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => {
      const bId = defaults.bookId ?? books[0]?.id;
      setBookId(bId);
      setNumber(defaults.number ?? suggest(bId));
      setTitle('');
      setErr(null);
    });
    return () => window.clearTimeout(t);
  }, [open, defaults, books, suggest]);

  const book = books.find((b) => b.id === bookId);
  const problems: string[] = [];
  const warnings: string[] = [];
  if (!book) problems.push('Choose a chapter');
  if (!SECTION_NUMBER_RE.test(number)) problems.push('Number must look like 1.2 or 1.2.3');
  else if (book && !number.startsWith(`${book.number}.`)) problems.push(`Sections of chapter ${book.number} start with ${book.number}.`);
  else if (sections.some((s) => s.number === number)) problems.push(`Section ${number} already exists`);
  else {
    const parent = parentNumber(number);
    if (parent && book && parent !== book.number && !sections.some((s) => s.number === parent)) {
      problems.push(`Parent section ${parent} does not exist yet; create it first`);
    }
  }
  if (!title.trim()) problems.push('Amharic title is required');
  if (number && SECTION_NUMBER_RE.test(number) && number.split('.').length > 4) warnings.push('Deep nesting: readers handle up to 4 levels best.');

  const create = async () => {
    if (problems.length || busy || !book) return;
    setBusy(true);
    setErr(null);
    try {
      const s = await adminApi.createSection({ number, bookId: book.id, title: { am: title.trim() } });
      toast.success(`Created section ${s.number}`);
      await invalidateRef('books');
      onCreated(s);
      onOpenChange(false);
    } catch (e) {
      const vi = validationIssues(e);
      setErr(vi.length ? vi.map((i) => i.reason).join(' · ') : errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>New section</DialogTitle>
          <DialogDescription>The parent is derived from the number: 1.1.2 goes under 1.1. Write the body after creating it.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void create();
          }}
        >
          <Field label="Chapter" required>
            <ASelect
              value={bookId ?? ''}
              onChange={(e) => {
                const id = Number(e.target.value) || undefined;
                setBookId(id);
                setNumber(suggest(id));
              }}
            >
              {books.map((b) => <option key={b.id} value={b.id}>{b.number}. {am(b.title)}</option>)}
            </ASelect>
          </Field>
          <Field label="Number" required>
            <AInput value={number} onChange={(e) => setNumber(e.target.value.trim())} className="font-mono" placeholder="1.1.2" />
          </Field>
          <Field label="Title (Amharic)" required>
            <AInput autoFocus value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          {(err || (problems.length > 0 && (title || number !== suggest(bookId)))) && <p className="text-xs font-medium text-destructive">{err ?? problems[0]}</p>}
          {warnings.map((w) => <p key={w} className="text-xs text-warning">{w}</p>)}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={busy || problems.length > 0}>{busy && <Spinner />} Create</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
