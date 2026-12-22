'use client';

import * as React from 'react';
import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowDown, ArrowUp, ChevronRight, FileQuestion, FolderPlus, Plus, Save, Search, Trash2, Undo2 } from 'lucide-react';
import { Link, useRouter } from '@/i18n/routing';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toaster';
import { adminApi, errorText } from '@/lib/admin/api';
import { invalidateRef, useTopics } from '@/lib/admin/ref-data';
import { useStaffRole } from '@/lib/admin/staff';
import type { LangMap, TopicAdmin, TopicDraft } from '@/lib/admin/types';
import { TOPIC_ICON_SUGGESTIONS } from '@/lib/admin/content-tools';
import {
  AInput, ASelect, ConfirmDialog, Empty, ErrorBox, Field, Kbd, LoadingBlock, PageHeader, Panel, Spinner, Toggle, am,
  useSaveShortcut, useUnsavedGuard,
} from '@/components/backoffice/kit';
import { LicenceScopePicker, SectionPicker } from '@/components/backoffice/pickers';
import { LangMapFields, LucideByName, compactMap } from '@/components/backoffice/tools/lang-fields';

interface Form {
  code: string;
  parentId: number | null;
  name: LangMap;
  description: LangMap;
  isFree: boolean;
  icon: string;
  licenceCategoryIds: number[];
  sectionIds: number[];
  active: boolean;
  sort: number;
}

const blank = (parentId: number | null, sort: number): Form => ({
  code: '',
  parentId,
  name: {},
  description: {},
  isFree: false,
  icon: '',
  licenceCategoryIds: [],
  sectionIds: [],
  active: true,
  sort,
});

const toForm = (t: TopicAdmin): Form => ({
  code: t.code,
  parentId: t.parentId ?? null,
  name: { ...(t.name ?? {}) },
  description: { ...(t.description ?? {}) },
  isFree: !!t.isFree,
  icon: t.icon ?? '',
  licenceCategoryIds: t.licenceCategoryIds ?? [],
  sectionIds: t.sectionIds ?? [],
  active: t.active !== false,
  sort: t.sort ?? 0,
});

const CODE_RE = /^[a-z0-9]+([._-][a-z0-9]+)*$/;

function TopicsPage() {
  const router = useRouter();
  const params = useSearchParams();
  const { topics, loading, error, reload } = useTopics();
  const [q, setQ] = React.useState('');
  const [showInactive, setShowInactive] = React.useState(true);
  const selectedParam = params.get('id');
  const [selection, setSelection] = React.useState<{ mode: 'edit'; id: number } | { mode: 'new'; parentId: number | null } | null>(
    selectedParam ? { mode: 'edit', id: Number(selectedParam) } : null,
  );
  const [form, setForm] = React.useState<Form | null>(null);
  const [base, setBase] = React.useState<string>('');
  const [saving, setSaving] = React.useState(false);
  const [confirmDeactivate, setConfirmDeactivate] = React.useState(false);
  const [reordering, setReordering] = React.useState(false);
  // Topics decide free access and licence scope: read only for content staff.
  const { isAdmin } = useStaffRole();
  const readOnly = !isAdmin;

  const all = React.useMemo(() => topics.flatMap((t) => [t, ...(t.children ?? [])]), [topics]);
  const byId = React.useMemo(() => new Map(all.map((t) => [t.id, t])), [all]);
  const current = selection?.mode === 'edit' ? byId.get(selection.id) : undefined;
  const parent = form?.parentId != null ? byId.get(form.parentId) : undefined;
  const dirty = !!form && JSON.stringify(form) !== base;
  useUnsavedGuard(dirty);

  // Load the form when the selection (or the loaded topic) changes.
  const selKey = selection ? `${selection.mode}:${selection.mode === 'edit' ? selection.id : selection.parentId}` : '';
  const loadedFor = React.useRef('');
  React.useEffect(() => {
    if (!selection || loadedFor.current === selKey) return;
    let f: Form | null = null;
    if (selection.mode === 'edit') {
      const t = byId.get(selection.id);
      if (!t) return;
      f = toForm(t);
    } else {
      const siblings = selection.parentId == null ? topics : byId.get(selection.parentId)?.children ?? [];
      f = blank(selection.parentId, (Math.max(0, ...siblings.map((s) => s.sort ?? 0)) || 0) + 10);
    }
    loadedFor.current = selKey;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing the editor with the chosen topic
    setForm(f);
    setBase(JSON.stringify(f));
  }, [selection, selKey, byId, topics]);

  const select = (s: typeof selection) => {
    if (dirty && !window.confirm('Discard unsaved changes?')) return;
    loadedFor.current = '';
    setSelection(s);
    if (s?.mode === 'edit') router.replace(`/backoffice/content/topics?id=${s.id}`);
  };

  const filterMatch = (t: TopicAdmin) => {
    const n = q.trim().toLowerCase();
    if (!showInactive && t.active === false) return false;
    if (!n) return true;
    return t.code.toLowerCase().includes(n) || Object.values(t.name ?? {}).some((v) => v?.toLowerCase().includes(n));
  };

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));

  const nameError = form && !form.name.am?.trim() ? 'Amharic name is required' : undefined;
  const codeError =
    form && selection?.mode === 'new' && (!form.code.trim() ? 'Code is required' : !CODE_RE.test(form.code.trim()) ? 'Lowercase letters, digits and . _ - (e.g. signs.warning)' : undefined);
  const canSave = !!form && !nameError && !codeError && dirty && !saving && !readOnly;

  const save = async () => {
    if (!form || !selection) return;
    if (!canSave) {
      if (nameError || codeError) toast.error('Fix the highlighted fields', nameError || codeError || undefined);
      return;
    }
    setSaving(true);
    const draft: TopicDraft & { parentCode?: string } = {
      name: compactMap(form.name),
      description: compactMap(form.description),
      isFree: form.isFree,
      icon: form.icon.trim(), // '' clears it
      licenceCategoryIds: form.licenceCategoryIds,
      sectionIds: form.sectionIds,
      active: form.active,
      sort: form.sort,
    };
    try {
      let saved: TopicAdmin;
      if (selection.mode === 'new') {
        saved = await adminApi.createTopic({ ...draft, code: form.code.trim(), parentId: form.parentId });
        toast.success('Topic created', saved.code);
      } else {
        if (form.parentId == null) draft.parentCode = '';
        else draft.parentId = form.parentId;
        saved = await adminApi.updateTopic(selection.id, draft);
        toast.success('Saved', saved.code);
      }
      await invalidateRef('topics');
      loadedFor.current = '';
      setSelection({ mode: 'edit', id: saved.id });
      router.replace(`/backoffice/content/topics?id=${saved.id}`);
    } catch (e) {
      toast.error('Could not save topic', errorText(e));
    } finally {
      setSaving(false);
    }
  };
  useSaveShortcut(() => void save(), !!form && !readOnly);

  const move = async (t: TopicAdmin, dir: -1 | 1) => {
    const siblings = (t.parentId == null ? topics : byId.get(t.parentId)?.children ?? []).slice();
    const i = siblings.findIndex((s) => s.id === t.id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= siblings.length) return;
    [siblings[i], siblings[j]] = [siblings[j], siblings[i]];
    setReordering(true);
    try {
      await Promise.all(
        siblings.map((s, idx) => ((s.sort ?? 0) !== (idx + 1) * 10 ? adminApi.updateTopic(s.id, { sort: (idx + 1) * 10 }) : Promise.resolve(s))),
      );
      await invalidateRef('topics');
      loadedFor.current = '';
    } catch (e) {
      toast.error('Could not reorder', errorText(e));
    } finally {
      setReordering(false);
    }
  };

  const deactivate = async () => {
    if (!current) return;
    try {
      await adminApi.deactivateTopic(current.id);
      toast.success('Topic deactivated', current.code);
      await invalidateRef('topics');
      loadedFor.current = '';
    } catch (e) {
      toast.error('Could not deactivate', errorText(e));
    }
  };

  const renderRow = (t: TopicAdmin, depth: number, index: number, count: number) => {
    const active = selection?.mode === 'edit' && selection.id === t.id;
    return (
      <div
        key={t.id}
        className={cn(
          'group flex items-center gap-2 rounded-lg py-1.5 pe-1 text-sm',
          active ? 'bg-primary-soft text-primary-soft-foreground' : 'hover:bg-accent',
          t.active === false && 'opacity-55',
        )}
        style={{ paddingInlineStart: 8 + depth * 22 }}
      >
        <button type="button" className="flex min-w-0 flex-1 items-center gap-2 text-start" onClick={() => select({ mode: 'edit', id: t.id })}>
          <LucideByName name={t.icon || (depth ? 'dot' : undefined)} className={cn('size-4 shrink-0', depth ? 'text-subtle-foreground' : 'text-primary')} />
          <span className="min-w-0 flex-1">
            <span className={cn('block truncate', depth === 0 && 'font-semibold')} lang="am">
              {am(t.name) || t.code}
            </span>
            <span className="block truncate font-mono text-[11px] text-muted-foreground">{t.code}</span>
          </span>
          {t.isFree && <span className="rounded-full bg-success-soft px-1.5 text-[10px] font-semibold text-success-soft-foreground">Free</span>}
          {t.active === false && <span className="rounded-full bg-muted px-1.5 text-[10px] font-semibold">Off</span>}
          <span className="w-7 text-end text-[11px] tabular-nums text-muted-foreground" title="Questions">
            {t.questionCount ?? 0}
          </span>
        </button>
        <div className={cn('flex opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100', readOnly && 'hidden')}>
          <button type="button" disabled={index === 0 || reordering} onClick={() => move(t, -1)} className="rounded p-1 hover:bg-card disabled:opacity-30" aria-label="Move up">
            <ArrowUp className="size-3.5" />
          </button>
          <button type="button" disabled={index === count - 1 || reordering} onClick={() => move(t, 1)} className="rounded p-1 hover:bg-card disabled:opacity-30" aria-label="Move down">
            <ArrowDown className="size-3.5" />
          </button>
          {depth === 0 && (
            <button type="button" onClick={() => select({ mode: 'new', parentId: t.id })} className="rounded p-1 hover:bg-card" aria-label="Add child topic" title="Add child topic">
              <Plus className="size-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  };

  const visibleTop = topics.filter((t) => filterMatch(t) || (t.children ?? []).some(filterMatch));

  return (
    <div>
      <PageHeader
        title="Topics"
        description={
          readOnly
            ? 'The practice topic tree (two levels). Topics are managed by an admin; you can view them here.'
            : 'The practice topic tree (two levels). Questions belong to a topic; a topic is free when it or its parent is free.'
        }
        actions={
          !readOnly && (
            <Button size="sm" onClick={() => select({ mode: 'new', parentId: null })}>
              <FolderPlus /> New level-1 topic
            </Button>
          )
        }
      />
      <div className="grid gap-4 lg:grid-cols-[minmax(300px,380px)_1fr]">
        <Panel
          title={`Tree · ${all.length} topics`}
          bodyClassName="p-2"
          actions={<Toggle checked={showInactive} onChange={setShowInactive} label={<span className="text-xs">Inactive</span>} />}
        >
          <div className="relative mb-2 px-1">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-subtle-foreground" />
            <AInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by name or code" className="ps-8" />
          </div>
          {error ? (
            <ErrorBox error={error} onRetry={reload} />
          ) : loading ? (
            <LoadingBlock rows={8} />
          ) : topics.length === 0 ? (
            <Empty title="No topics yet" description="Create the first level-1 topic, or import zey-drive-content." />
          ) : (
            <div className="max-h-[calc(100dvh-260px)] space-y-0.5 overflow-y-auto">
              {visibleTop.map((t, i) => (
                <div key={t.id}>
                  {renderRow(t, 0, i, visibleTop.length)}
                  {(t.children ?? [])
                    .filter((c) => filterMatch(c) || filterMatch(t))
                    .map((c, ci, arr) => renderRow(c, 1, ci, arr.length))}
                </div>
              ))}
            </div>
          )}
        </Panel>

        {!form || !selection ? (
          <Empty
            icon={ChevronRight}
            title="Select a topic"
            description={readOnly ? 'Pick a topic on the left to see it.' : 'Pick a topic on the left to edit it, or create a new one. Hover a row to reorder it or add a child.'}
          />
        ) : (
          <Panel
            title={
              selection.mode === 'new' ? (
                <span>New {form.parentId ? 'child' : 'level-1'} topic</span>
              ) : (
                <span className="flex items-center gap-2">
                  <LucideByName name={form.icon} className="size-4 text-primary" />
                  <span lang="am">{am(current?.name) || current?.code}</span>
                </span>
              )
            }
            description={selection.mode === 'edit' ? `${current?.code} · id ${current?.id}` : undefined}
            actions={
              !readOnly && (
                <>
                  {dirty && (
                    <Button size="sm" variant="ghost" onClick={() => setForm(JSON.parse(base))}>
                      <Undo2 /> Revert
                    </Button>
                  )}
                  <Button size="sm" onClick={() => void save()} disabled={!canSave}>
                    {saving ? <Spinner /> : <Save />} Save <Kbd>Ctrl S</Kbd>
                  </Button>
                </>
              )
            }
          >
            <div className="grid gap-5 xl:grid-cols-2">
              <div className="space-y-4">
                <fieldset disabled={readOnly} className="m-0 grid min-w-0 grid-cols-2 gap-3 border-0 p-0">
                  <Field label="Code" required={selection.mode === 'new'} error={codeError || undefined} hint={selection.mode === 'edit' ? 'Codes are permanent (used by the importer).' : 'e.g. signs.warning'}>
                    <AInput value={form.code} disabled={selection.mode === 'edit'} onChange={(e) => set('code', e.target.value)} className="font-mono" autoFocus={selection.mode === 'new'} />
                  </Field>
                  <Field label="Parent" hint="Two levels only.">
                    <ASelect
                      value={form.parentId ?? ''}
                      disabled={selection.mode === 'edit' && (current?.children?.length ?? 0) > 0}
                      onChange={(e) => set('parentId', e.target.value ? Number(e.target.value) : null)}
                    >
                      <option value="">— Level 1 (no parent) —</option>
                      {topics
                        .filter((t) => t.id !== current?.id)
                        .map((t) => (
                          <option key={t.id} value={t.id}>
                            {am(t.name) || t.code} ({t.code})
                          </option>
                        ))}
                    </ASelect>
                  </Field>
                </fieldset>
                <LangMapFields
                  readOnly={readOnly}
                  fields={[
                    { key: 'name', label: 'Name', required: true },
                    { key: 'description', label: 'Description', multiline: true },
                  ]}
                  values={{ name: form.name, description: form.description }}
                  errors={{ name: nameError }}
                  onChange={(field, lang, v) => set(field as 'name' | 'description', { ...form[field as 'name' | 'description'], [lang]: v })}
                />
                <fieldset disabled={readOnly} className="m-0 grid min-w-0 grid-cols-2 gap-3 border-0 p-0">
                  <Field label="Sort" hint="Lower first. Use the arrows in the tree to reorder.">
                    <AInput type="number" value={form.sort} onChange={(e) => set('sort', Number(e.target.value) || 0)} />
                  </Field>
                  <div className="space-y-3 pt-6">
                    <Toggle checked={form.active} onChange={(v) => set('active', v)} label="Active" hint="Inactive topics are hidden from learners and packs." />
                  </div>
                </fieldset>
              </div>

              <fieldset disabled={readOnly} className="m-0 min-w-0 space-y-4 border-0 p-0">
                <div className="rounded-xl border border-border p-3">
                  <Toggle
                    checked={form.isFree}
                    onChange={(v) => set('isFree', v)}
                    label="Free topic"
                    hint={
                      !form.isFree && parent?.isFree ? (
                        <span className="font-semibold text-success">Already free: inherited from the parent “{am(parent.name) || parent.code}”.</span>
                      ) : form.parentId == null ? (
                        'Makes every child topic and their questions free.'
                      ) : (
                        'Questions of this topic are free for everyone.'
                      )
                    }
                  />
                </div>
                <Field label="Icon" hint="A lucide icon name (lucide.dev/icons).">
                  <div className="flex items-center gap-2">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-primary-soft text-primary">
                      <LucideByName name={form.icon} className="size-5" />
                    </span>
                    <AInput value={form.icon} onChange={(e) => set('icon', e.target.value)} placeholder="signpost" className="font-mono" />
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {TOPIC_ICON_SUGGESTIONS.map((n) => (
                      <button
                        key={n}
                        type="button"
                        title={n}
                        onClick={() => set('icon', n)}
                        className={cn(
                          'flex size-8 items-center justify-center rounded-md border transition-colors',
                          form.icon === n ? 'border-primary bg-primary-soft text-primary' : 'border-border text-muted-foreground hover:border-input hover:text-foreground',
                        )}
                      >
                        <LucideByName name={n} className="size-4" />
                      </button>
                    ))}
                  </div>
                </Field>
                <Field label="Licence scope" hint="Empty = every licence category. A child is also limited by its parent.">
                  <LicenceScopePicker value={form.licenceCategoryIds} onChange={(v) => set('licenceCategoryIds', v)} />
                </Field>
                <Field label="Linked book sections" hint="The sections this topic covers (used by coverage and “practice this topic”).">
                  <SectionPicker value={form.sectionIds} onChange={(v) => set('sectionIds', v)} />
                </Field>
                {selection.mode === 'edit' && current && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted/50 p-3 text-sm">
                    <span>
                      <span className="font-semibold tabular-nums">{current.questionCount ?? 0}</span> questions
                      {current.effectiveFree ? <span className="ms-2 text-success">· free</span> : null}
                    </span>
                    <div className="flex gap-1.5">
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/backoffice/content/questions?topicId=${current.id}`}>
                          <FileQuestion /> Questions
                        </Link>
                      </Button>
                      {current.active !== false && !readOnly && (
                        <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setConfirmDeactivate(true)}>
                          <Trash2 /> Deactivate
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </fieldset>
            </div>
          </Panel>
        )}
      </div>
      <ConfirmDialog
        open={confirmDeactivate}
        onOpenChange={setConfirmDeactivate}
        title="Deactivate this topic?"
        description="It disappears from the apps on the next release. Its questions stay in the database; you can re-activate it later."
        confirmLabel="Deactivate"
        destructive
        onConfirm={deactivate}
      />
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<LoadingBlock rows={8} />}>
      <TopicsPage />
    </Suspense>
  );
}
