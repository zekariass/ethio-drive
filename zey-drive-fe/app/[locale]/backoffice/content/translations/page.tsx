'use client';

import * as React from 'react';
import { AlertTriangle, CheckCircle2, ChevronRight, Info, Languages, Save, Search, SkipForward, Trash2 } from 'lucide-react';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toaster';
import { MarkdownView } from '@/components/content/markdown-view';
import { adminApi, errorText } from '@/lib/admin/api';
import { flattenTopics, useBookTree, useTopics } from '@/lib/admin/ref-data';
import type { LanguageAdmin, QuestionAdmin, TranslationEntity, TranslationStatus, TranslationView } from '@/lib/admin/types';
import { CONTENT_LANGS } from '@/lib/admin/types';
import { ENTITY_FIELDS, mapLimit, type FieldDef } from '@/lib/admin/content-tools';
import { useAuthStore } from '@/lib/store';
import {
  AInput, ASelect, ATextarea, ConfirmDialog, Empty, ErrorBox, Kbd, LoadingBlock, PageHeader, Panel, Pager, Spinner, StatusPill, am,
  useDebounced, useLoad, useSaveShortcut,
} from '@/components/backoffice/kit';
import { Chip } from '@/components/backoffice/pickers';
import { MarkdownEditor } from '@/components/backoffice/markdown-editor';

/** Entities offered in the workbench. Options and explanations are edited inside their question. */
type WorkEntity = Exclude<TranslationEntity, 'options' | 'explanations' | 'tips'>;

const ENTITIES: { key: WorkEntity; label: string }[] = [
  { key: 'questions', label: 'Questions (+ options, explanation)' },
  { key: 'categories', label: 'Topics' },
  { key: 'books', label: 'Chapters' },
  { key: 'book-sections', label: 'Book sections' },
  { key: 'traffic-sign-categories', label: 'Sign categories' },
  { key: 'traffic-signs', label: 'Traffic signs' },
  { key: 'licence-categories', label: 'Licence categories' },
  { key: 'subscription-packages', label: 'Packages' },
];
const ENTITY_LABEL: Record<string, string> = {
  questions: 'Questions',
  options: 'Options',
  explanations: 'Explanations',
  tips: 'Tips',
  categories: 'Topics',
  books: 'Chapters',
  'book-sections': 'Book sections',
  'traffic-sign-categories': 'Sign categories',
  'traffic-signs': 'Traffic signs',
  'licence-categories': 'Licence categories',
  'subscription-packages': 'Packages',
};
const TARGETS = CONTENT_LANGS.filter((l) => l.code !== 'am');
const STATUSES: TranslationStatus[] = ['draft', 'machine', 'reviewed', 'published'];
type Filter = 'missing' | 'stale' | 'draft' | 'all';
type ItemState = 'missing' | 'stale' | 'draft' | 'published' | 'unknown';

interface Item {
  id: number;
  label: string;
  sub?: string;
}

const PAGE = 40;
/** Items whose translation state is scanned per view. The backend allows ~100 API requests/min per IP, so keep this small. */
const SCAN_LIMIT = 60;

export default function TranslationsPage() {
  const role = useAuthStore((s) => s.user?.role?.toLowerCase());
  if (role && role !== 'admin') return <Empty title="Admins only" description="The translation API is limited to admins." />;
  return <Workbench />;
}

function Workbench() {
  const coverage = useLoad(() => adminApi.translationCoverage(), []);
  const languages = useLoad(() => adminApi.languages().catch(() => [] as LanguageAdmin[]), []);
  const [lang, setLang] = React.useState('om');
  const [entity, setEntity] = React.useState<WorkEntity>('categories');
  const [filter, setFilter] = React.useState<Filter>('missing');
  const [q, setQ] = React.useState('');
  const dq = useDebounced(q, 300);
  const [page, setPage] = React.useState(0);
  const [selected, setSelected] = React.useState<number | null>(null);
  const [states, setStates] = React.useState<Record<string, TranslationView[]>>({});
  const [scanning, setScanning] = React.useState(false);

  const { topics } = useTopics();
  const { books, sections } = useBookTree();

  // Items per entity -------------------------------------------------------------------
  const items = useLoad<{ items: Item[]; totalPages?: number; total?: number }>(async () => {
    switch (entity) {
      case 'questions': {
        const p = await adminApi.questions({ q: dq || undefined, page, size: PAGE });
        return {
          items: p.items.map((x) => ({ id: x.id, label: x.text || x.code, sub: `${x.code} · ${x.topicCode ?? ''} · ${x.status}` })),
          totalPages: p.totalPages,
          total: p.totalElements,
        };
      }
      case 'traffic-sign-categories':
        return { items: (await adminApi.signCategories()).map((c) => ({ id: c.id, label: am(c.name) || c.code, sub: c.code })) };
      case 'traffic-signs':
        return { items: (await adminApi.signs()).map((s) => ({ id: s.id, label: am(s.name) || am(s.description) || s.code, sub: `${s.code}${s.sectionNumber ? ` · §${s.sectionNumber}` : ''}` })) };
      case 'licence-categories':
        return { items: (await adminApi.licenceCategories()).map((l) => ({ id: l.id, label: l.name, sub: l.code })) };
      case 'subscription-packages':
        return { items: (await adminApi.packages()).map((p) => ({ id: p.id, label: p.name || p.code, sub: p.code })) };
      default:
        return { items: [] };
    }
  }, [entity, dq, page]);

  const list: Item[] = React.useMemo(() => {
    if (entity === 'categories') return flattenTopics(topics).map((t) => ({ id: t.id, label: t.label, sub: t.code }));
    if (entity === 'books') return books.map((b) => ({ id: b.id, label: `${b.number}. ${am(b.title)}`, sub: b.code }));
    if (entity === 'book-sections') return sections.map((s) => ({ id: s.id, label: `${s.number} ${s.title}`, sub: `chapter ${s.bookNumber}` }));
    return items.data?.items ?? [];
  }, [entity, topics, books, sections, items.data]);

  const searched = React.useMemo(() => {
    if (entity === 'questions') return list; // server-side search
    const n = dq.trim().toLowerCase();
    return n ? list.filter((i) => i.label.toLowerCase().includes(n) || i.sub?.toLowerCase().includes(n)) : list;
  }, [list, dq, entity]);

  // Translation states for the visible items (concurrency-limited) ----------------------------
  const key = React.useCallback((id: number, e: string = entity) => `${e}:${id}`, [entity]);
  const toScan = React.useMemo(() => searched.slice(0, SCAN_LIMIT).filter((i) => !states[key(i.id)]).map((i) => i.id), [searched, states, key]);
  const scanKey = `${entity}|${toScan.join(',')}`;
  React.useEffect(() => {
    if (!toScan.length) return;
    let cancelled = false;
    const ent = entity;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- progress flag for an async scan
    setScanning(true);
    const batch: Record<string, TranslationView[]> = {};
    let n = 0;
    void mapLimit(toScan, 2, (id) => adminApi.translations(ent, id), (id, views) => {
      if (cancelled || !views) return;
      batch[`${ent}:${id}`] = views;
      if (++n % 12 === 0) {
        const flush = { ...batch };
        setStates((s) => ({ ...s, ...flush }));
      }
    }).then(() => {
      if (cancelled) return;
      setStates((s) => ({ ...s, ...batch }));
      setScanning(false);
    });
    return () => {
      cancelled = true;
      setScanning(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanKey]);

  const stateOf = React.useCallback(
    (id: number): ItemState => {
      const v = states[key(id)]?.find((x) => x.lang === lang);
      if (!v) return 'unknown';
      if (!v.exists) return 'missing';
      if (v.isStale) return 'stale';
      if (v.status !== 'published') return 'draft';
      return 'published';
    },
    [states, key, lang],
  );

  const visible = React.useMemo(
    () =>
      searched.filter((i) => {
        if (filter === 'all') return true;
        const s = stateOf(i.id);
        return s === 'unknown' || s === filter;
      }),
    [searched, filter, stateOf],
  );

  const counts = React.useMemo(() => {
    const c = { missing: 0, stale: 0, draft: 0, published: 0, unknown: 0 };
    for (const i of searched) c[stateOf(i.id)]++;
    return c;
  }, [searched, stateOf]);

  const move = React.useCallback(
    (dir: 1 | -1, onlyOpen = false) => {
      const idx = visible.findIndex((i) => i.id === selected);
      for (let k = idx + dir; k >= 0 && k < visible.length; k += dir) {
        const s = stateOf(visible[k].id);
        if (!onlyOpen || s === 'missing' || s === 'stale' || s === 'draft' || s === 'unknown') {
          setSelected(visible[k].id);
          return;
        }
      }
      if (onlyOpen) toast.info('Nothing left to translate in this list');
    },
    [visible, selected, stateOf],
  );

  React.useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (!e.altKey) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        move(1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        move(-1);
      } else if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        move(1, true);
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [move]);

  const onSaved = (ent: string, id: number, views: TranslationView[]) => {
    setStates((s) => ({ ...s, [`${ent}:${id}`]: views }));
    coverage.reload();
  };

  const langMeta = languages.data?.find((l) => l.code === lang);
  const chooseEntity = (e: string) => {
    const mapped = (e === 'options' || e === 'explanations' ? 'questions' : e) as WorkEntity;
    if (!ENTITIES.some((x) => x.key === mapped)) return;
    setEntity(mapped);
    setSelected(null);
    setPage(0);
  };

  return (
    <div>
      <PageHeader
        title="Translations"
        description="Translate Amharic content into Afaan Oromoo, Tigrinya and English, side by side. Learners see a translation only when it is published and the language is enabled for content."
      />

      {/* Coverage ----------------------------------------------------------------------- */}
      <Panel title="Coverage (published %)" className="mb-4" bodyClassName="p-0">
        {coverage.error ? (
          <div className="p-4">
            <ErrorBox error={coverage.error} onRetry={coverage.reload} />
          </div>
        ) : !coverage.data ? (
          <div className="p-4">
            <LoadingBlock rows={3} />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-semibold">Content</th>
                  <th className="px-2 py-2 font-semibold">Items</th>
                  {TARGETS.map((l) => {
                    const meta = coverage.data!.languages.find((x) => x.code === l.code);
                    return (
                      <th key={l.code} className="px-2 py-2 font-semibold">
                        {l.native}
                        {meta && !meta.isContentEnabled && <span className="ms-1 font-normal text-subtle-foreground">(off)</span>}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {coverage.data.entities
                  .filter((e) => e.entity !== 'tips')
                  .map((e) => (
                    <tr key={e.entity}>
                      <td className="px-4 py-1.5 font-medium">{ENTITY_LABEL[e.entity] ?? e.entity}</td>
                      <td className="px-2 py-1.5 tabular-nums text-muted-foreground">{e.total}</td>
                      {TARGETS.map((l) => {
                        const c = e.byLanguage[l.code];
                        const pct = Math.round(c?.percentPublished ?? 0);
                        const active = entity === (e.entity === 'options' || e.entity === 'explanations' ? 'questions' : e.entity) && lang === l.code;
                        return (
                          <td key={l.code} className="px-2 py-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                chooseEntity(e.entity);
                                setLang(l.code);
                              }}
                              className={cn('flex w-full min-w-[130px] items-center gap-2 rounded-md px-1.5 py-1 hover:bg-accent', active && 'bg-primary-soft')}
                              title={c ? `${c.published} published · ${c.translated} translated · ${c.missing} missing · ${c.stale} stale` : ''}
                            >
                              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                                <span className={cn('block h-full rounded-full', pct >= 100 ? 'bg-success' : pct >= 50 ? 'bg-highlight' : 'bg-primary')} style={{ width: `${pct}%` }} />
                              </span>
                              <span className="w-9 text-end text-xs tabular-nums">{pct}%</span>
                              {!!c?.stale && <span className="rounded bg-destructive-soft px-1 text-[10px] font-semibold text-destructive-soft-foreground">{c.stale} stale</span>}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {langMeta && !langMeta.isContentEnabled && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-highlight/30 bg-highlight-soft px-3 py-2 text-sm text-highlight-soft-foreground">
          <Info className="mt-0.5 size-4 shrink-0" />
          <span>
            {langMeta.nativeName} is not enabled for content yet, so learners still get Amharic. Enable it in{' '}
            <Link href="/backoffice/settings" className="font-semibold underline">
              Settings
            </Link>{' '}
            when enough is published, then publish a content release.
          </span>
        </div>
      )}

      {/* Workbench -------------------------------------------------------------------------- */}
      <div className="grid gap-4 xl:grid-cols-[minmax(320px,400px)_1fr]">
        <Panel
          bodyClassName="p-2"
          title={
            <div className="flex flex-wrap items-center gap-2">
              <ASelect value={lang} onChange={(e) => setLang(e.target.value)} className="h-8 w-auto">
                {TARGETS.map((l) => (
                  <option key={l.code} value={l.code}>
                    → {l.native}
                  </option>
                ))}
              </ASelect>
              <ASelect value={entity} onChange={(e) => chooseEntity(e.target.value)} className="h-8 w-auto">
                {ENTITIES.map((e) => (
                  <option key={e.key} value={e.key}>
                    {e.label}
                  </option>
                ))}
              </ASelect>
            </div>
          }
        >
          <div className="mb-2 flex flex-wrap gap-1 px-1">
            {(['missing', 'stale', 'draft', 'all'] as const).map((f) => (
              <Chip key={f} active={filter === f} onClick={() => setFilter(f)}>
                {f === 'all' ? `All · ${searched.length}` : `${f[0].toUpperCase()}${f.slice(1)} · ${counts[f]}`}
              </Chip>
            ))}
            {scanning && <Spinner className="ms-auto self-center text-muted-foreground" />}
          </div>
          <div className="relative mb-2 px-1">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-subtle-foreground" />
            <AInput
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(0);
              }}
              placeholder={entity === 'questions' ? 'Search code or question text' : 'Filter'}
              className="ps-8"
            />
          </div>
          {items.error ? (
            <ErrorBox error={items.error} onRetry={items.reload} />
          ) : items.loading && !list.length ? (
            <LoadingBlock rows={8} />
          ) : visible.length === 0 ? (
            <Empty icon={CheckCircle2} title={filter === 'all' ? 'No items' : `No ${filter} items`} description={filter === 'missing' ? 'Everything here has a translation.' : undefined} />
          ) : (
            <div className="max-h-[calc(100dvh-330px)] min-h-[200px] space-y-0.5 overflow-y-auto">
              {visible.map((i) => {
                const s = stateOf(i.id);
                return (
                  <button
                    key={i.id}
                    type="button"
                    onClick={() => setSelected(i.id)}
                    className={cn('flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-start', selected === i.id ? 'bg-primary-soft text-primary-soft-foreground' : 'hover:bg-accent')}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm" lang="am">{i.label}</span>
                      {i.sub && <span className="block truncate font-mono text-[11px] text-muted-foreground">{i.sub}</span>}
                    </span>
                    {s === 'unknown' ? <span className="size-2 rounded-full bg-border" /> : <StatusPill status={s === 'missing' ? 'missing' : s === 'stale' ? 'stale' : s === 'draft' ? 'draft' : 'published'} />}
                  </button>
                );
              })}
            </div>
          )}
          {entity === 'questions' && items.data?.totalPages !== undefined && (
            <Pager page={page} totalPages={items.data.totalPages} total={items.data.total} onPage={setPage} />
          )}
          <p className="mt-2 px-1 text-[11px] text-subtle-foreground">
            <Kbd>Alt ↓</Kbd> <Kbd>Alt ↑</Kbd> move · <Kbd>Alt N</Kbd> next untranslated · <Kbd>Ctrl S</Kbd> save
          </p>
        </Panel>

        {selected == null ? (
          <Empty icon={Languages} title="Pick an item" description="Choose a language and a content type, then an item on the left. Amharic is on the left of the editor, your translation on the right." />
        ) : entity === 'questions' ? (
          <QuestionEditor key={`${selected}-${lang}`} id={selected} lang={lang} onSaved={(views) => onSaved('questions', selected, views)} onNext={() => move(1, true)} />
        ) : (
          <EntityEditor key={`${entity}-${selected}-${lang}`} entity={entity} id={selected} lang={lang} onSaved={(views) => onSaved(entity, selected, views)} onNext={() => move(1, true)} />
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ shared field rendering

function SourceValue({ field, value }: { field: FieldDef; value: string | null | undefined }) {
  if (!value) return <p className="text-sm italic text-subtle-foreground">— empty in Amharic —</p>;
  if (field.markdown)
    return (
      <div className="max-h-[420px] overflow-y-auto rounded-lg border border-border bg-background/60 p-3">
        <MarkdownView source={value} size="sm" />
      </div>
    );
  return (
    <p className="whitespace-pre-wrap rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm" lang="am">
      {value}
    </p>
  );
}

function TargetInput({ field, value, onChange, lang }: { field: FieldDef; value: string; onChange: (v: string) => void; lang: string }) {
  if (field.markdown) return <MarkdownEditor value={value} onChange={onChange} minHeight={220} defaultMode="write" previewSize="sm" />;
  if (field.multiline) return <ATextarea value={value} lang={lang} onChange={(e) => onChange(e.target.value)} rows={3} />;
  return <AInput value={value} lang={lang} onChange={(e) => onChange(e.target.value)} />;
}

function Row({ label, source, children, stale }: { label: string; source: React.ReactNode; children: React.ReactNode; stale?: boolean }) {
  return (
    <div className="grid gap-3 border-b border-border py-3 last:border-0 lg:grid-cols-2">
      <div className="space-y-1">
        <p className="text-xs font-semibold text-muted-foreground">{label} · አማርኛ</p>
        {source}
      </div>
      <div className="space-y-1">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          {label} · translation
          {stale && (
            <span className="inline-flex items-center gap-0.5 rounded bg-destructive-soft px-1 text-[10px] text-destructive-soft-foreground">
              <AlertTriangle className="size-3" /> Amharic changed since
            </span>
          )}
        </p>
        {children}
      </div>
    </div>
  );
}

function StatusSelect({ value, onChange }: { value: TranslationStatus; onChange: (s: TranslationStatus) => void }) {
  return (
    <ASelect value={value} onChange={(e) => onChange(e.target.value as TranslationStatus)} className="h-8 w-36">
      {STATUSES.map((s) => (
        <option key={s} value={s}>
          {s}
        </option>
      ))}
    </ASelect>
  );
}

// ------------------------------------------------------------------ generic entity editor

function EntityEditor({ entity, id, lang, onSaved, onNext }: { entity: WorkEntity; id: number; lang: string; onSaved: (v: TranslationView[]) => void; onNext: () => void }) {
  const fields = ENTITY_FIELDS[entity];
  const data = useLoad(() => adminApi.translations(entity, id), [entity, id]);
  const src = data.data?.find((v) => v.lang === 'am');
  const cur = data.data?.find((v) => v.lang === lang);
  const [values, setValues] = React.useState<Record<string, string> | null>(null);
  const [status, setStatus] = React.useState<TranslationStatus>('draft');
  const [saving, setSaving] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);

  React.useEffect(() => {
    if (!data.data || values) return;
    const c = data.data.find((v) => v.lang === lang);
    const init: Record<string, string> = {};
    for (const f of fields) init[f.key] = (c?.exists ? c.fields?.[f.key] : '') ?? '';
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initialise the form once loaded
    setValues(init);
    setStatus((c?.exists && c.status) || 'reviewed');
  }, [data.data, values, lang, fields]);

  const dirty = !!values && (fields.some((f) => (values[f.key] ?? '') !== ((cur?.exists ? cur.fields?.[f.key] : '') ?? '')) || (cur?.exists && (cur.status !== status || cur.isStale)));
  const missingRequired = !!values && fields.some((f) => !f.optional && !(values[f.key] ?? '').trim() && !!src?.fields?.[f.key]);

  const save = async (next = false) => {
    if (!values || saving) return;
    const empty = fields.every((f) => !(values[f.key] ?? '').trim());
    if (empty) {
      toast.error('Nothing to save', 'Type a translation first (or delete it).');
      return;
    }
    if (missingRequired) {
      toast.error('Fill the required fields', fields.filter((f) => !f.optional).map((f) => f.label).join(', '));
      return;
    }
    setSaving(true);
    try {
      const payload: Record<string, string | null> = {};
      for (const f of fields) payload[f.key] = (values[f.key] ?? '').trim() ? values[f.key] : null;
      await adminApi.putTranslation(entity, id, lang, { status, fields: payload });
      const views = await adminApi.translations(entity, id);
      data.setData(() => views);
      onSaved(views);
      toast.success('Translation saved', `${status}`);
      if (next) onNext();
    } catch (e) {
      toast.error('Could not save', errorText(e));
    } finally {
      setSaving(false);
    }
  };
  useSaveShortcut(() => void save(false), !!values);

  if (data.error) return <ErrorBox error={data.error} onRetry={data.reload} />;
  if (!data.data || !values) return <LoadingBlock rows={6} />;

  return (
    <Panel
      title={<span>{ENTITY_LABEL[entity]} #{id}</span>}
      description={cur?.exists ? `Last updated ${cur.updatedAt ? new Date(cur.updatedAt).toLocaleString('en-GB') : '—'}` : 'Not translated yet'}
      actions={
        <>
          <StatusSelect value={status} onChange={setStatus} />
          {cur?.exists && (
            <Button size="icon-sm" variant="ghost" className="text-destructive" onClick={() => setConfirmDelete(true)} aria-label="Delete translation" title="Delete translation">
              <Trash2 />
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => void save(true)} disabled={saving || !dirty}>
            <SkipForward /> Save & next
          </Button>
          <Button size="sm" onClick={() => void save(false)} disabled={saving || !dirty}>
            {saving ? <Spinner /> : <Save />} Save <Kbd>Ctrl S</Kbd>
          </Button>
        </>
      }
    >
      {cur?.isStale && (
        <div className="mb-2 flex items-start gap-2 rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive-soft-foreground">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" /> The Amharic source changed after this translation was saved. Compare and update it, then save to clear the warning.
        </div>
      )}
      {fields.map((f) => (
        <Row key={f.key} label={f.label + (f.optional ? ' (optional)' : '')} stale={cur?.isStale} source={<SourceValue field={f} value={src?.fields?.[f.key]} />}>
          <TargetInput field={f} lang={lang} value={values[f.key] ?? ''} onChange={(v) => setValues((s) => ({ ...(s ?? {}), [f.key]: v }))} />
        </Row>
      ))}
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this translation?"
        description="Learners fall back to Amharic for this item."
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          try {
            await adminApi.deleteTranslation(entity, id, lang);
            const views = await adminApi.translations(entity, id);
            data.setData(() => views);
            onSaved(views);
            setValues(Object.fromEntries(fields.map((f) => [f.key, ''])));
            toast.success('Translation deleted');
          } catch (e) {
            toast.error('Could not delete', errorText(e));
          }
        }}
      />
    </Panel>
  );
}

// ------------------------------------------------------------------ question editor (question + options + explanation)

interface QState {
  question: QuestionAdmin;
  qViews: TranslationView[];
  optViews: Record<number, TranslationView[]>;
  explViews: TranslationView[];
}

function QuestionEditor({ id, lang, onSaved, onNext }: { id: number; lang: string; onSaved: (v: TranslationView[]) => void; onNext: () => void }) {
  const data = useLoad<QState>(async () => {
    const [question, qViews] = await Promise.all([adminApi.question(id), adminApi.translations('questions', id)]);
    const optViews: Record<number, TranslationView[]> = {};
    const [explViews] = await Promise.all([
      question.explanationId != null ? adminApi.translations('explanations', question.explanationId) : Promise.resolve([]),
      ...question.options.filter((o) => o.id != null).map(async (o) => {
        optViews[o.id!] = await adminApi.translations('options', o.id!);
      }),
    ]);
    return { question, qViews, optViews, explViews };
  }, [id]);

  const [text, setText] = React.useState<string | null>(null);
  const [opts, setOpts] = React.useState<Record<number, string>>({});
  const [expl, setExpl] = React.useState('');
  const [status, setStatus] = React.useState<TranslationStatus>('reviewed');
  const [saving, setSaving] = React.useState(false);

  const init = React.useCallback(
    (d: QState) => {
      const qv = d.qViews.find((v) => v.lang === lang);
      setText((qv?.exists ? qv.fields?.question : '') ?? '');
      const o: Record<number, string> = {};
      for (const [oid, views] of Object.entries(d.optViews)) {
        const v = views.find((x) => x.lang === lang);
        o[Number(oid)] = (v?.exists ? v.fields?.text : '') ?? '';
      }
      setOpts(o);
      const ev = d.explViews.find((v) => v.lang === lang);
      setExpl((ev?.exists ? ev.fields?.text : '') ?? '');
      setStatus((qv?.exists && qv.status) || 'reviewed');
    },
    [lang],
  );

  React.useEffect(() => {
    if (data.data && text === null) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- initialise the form once loaded
      init(data.data);
    }
  }, [data.data, text, init]);

  const d = data.data;
  const qv = d?.qViews.find((v) => v.lang === lang);
  const ev = d?.explViews.find((v) => v.lang === lang);
  /** Send when the text or status changed, or to confirm that a stale translation is still right. */
  const needsSave = (v: TranslationView | undefined, value: string, original: string) =>
    !v?.exists || value !== original || v.status !== status || !!v.isStale;
  const origOpt = (oid: number) => {
    const v = d?.optViews[oid]?.find((x) => x.lang === lang);
    return (v?.exists ? v.fields?.text : '') ?? '';
  };

  const save = async (next = false) => {
    if (!d || text === null || saving) return;
    setSaving(true);
    const tasks: Promise<unknown>[] = [];
    try {
      const qOrig = (qv?.exists ? qv.fields?.question : '') ?? '';
      if (text.trim() && needsSave(qv, text, qOrig)) {
        tasks.push(adminApi.putTranslation('questions', id, lang, { status, fields: { question: text } }));
      } else if (!text.trim() && qv?.exists) {
        tasks.push(adminApi.deleteTranslation('questions', id, lang));
      }
      for (const o of d.question.options) {
        if (o.id == null) continue;
        const v = opts[o.id] ?? '';
        const ov = d.optViews[o.id]?.find((x) => x.lang === lang);
        if (v.trim() && needsSave(ov, v, origOpt(o.id))) {
          tasks.push(adminApi.putTranslation('options', o.id, lang, { status, fields: { text: v } }));
        } else if (!v.trim() && ov?.exists) {
          tasks.push(adminApi.deleteTranslation('options', o.id, lang));
        }
      }
      const explId = d.question.explanationId;
      if (explId != null) {
        const explOrig = (ev?.exists ? ev.fields?.text : '') ?? '';
        if (expl.trim() && needsSave(ev, expl, explOrig)) {
          tasks.push(adminApi.putTranslation('explanations', explId, lang, { status, fields: { text: expl } }));
        } else if (!expl.trim() && ev?.exists) {
          tasks.push(adminApi.deleteTranslation('explanations', explId, lang));
        }
      }
      if (!tasks.length) {
        toast.info('No changes');
        if (next) onNext();
        return;
      }
      await Promise.all(tasks);
      toast.success('Translation saved');
      const fresh = await adminApi.translations('questions', id);
      onSaved(fresh);
      data.reload();
      setText(null);
      if (next) onNext();
    } catch (e) {
      toast.error('Could not save', errorText(e));
    } finally {
      setSaving(false);
    }
  };
  useSaveShortcut(() => void save(false), !!d);

  if (data.error) return <ErrorBox error={data.error} onRetry={data.reload} />;
  if (!d || text === null) return <LoadingBlock rows={8} />;

  const q = d.question;
  const anyStale = qv?.isStale || ev?.isStale || q.options.some((o) => o.id != null && d.optViews[o.id]?.find((x) => x.lang === lang)?.isStale);

  return (
    <Panel
      title={
        <span className="flex items-center gap-2">
          {q.code} <StatusPill status={q.status} />
        </span>
      }
      description={`${q.type === 'TRUE_FALSE' ? 'True/false' : 'Single choice'} · topic ${q.topicCode ?? '—'} · sections ${(q.sectionNumbers ?? []).join(', ') || '—'}`}
      actions={
        <>
          <StatusSelect value={status} onChange={setStatus} />
          <Button size="sm" variant="outline" onClick={() => void save(true)} disabled={saving}>
            <SkipForward /> Save & next
          </Button>
          <Button size="sm" onClick={() => void save(false)} disabled={saving}>
            {saving ? <Spinner /> : <Save />} Save <Kbd>Ctrl S</Kbd>
          </Button>
        </>
      }
    >
      {anyStale && (
        <div className="mb-2 flex items-start gap-2 rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive-soft-foreground">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" /> Some Amharic text changed after it was translated (marked below). Compare and correct it, then save to clear the warning.
        </div>
      )}
      <Row label="Question" stale={qv?.isStale} source={<SourceValue field={{ key: 'question', label: 'Question', multiline: true }} value={q.text?.am} />}>
        <ATextarea value={text} lang={lang} onChange={(e) => setText(e.target.value)} rows={3} />
      </Row>
      {q.options.map((o, i) => {
        if (o.id == null) return null;
        const ov = d.optViews[o.id]?.find((x) => x.lang === lang);
        return (
          <Row
            key={o.id}
            label={`Option ${['ሀ', 'ለ', 'ሐ', 'መ', 'ሠ'][i] ?? i + 1}${o.correct ? ' ✓' : ''}`}
            stale={ov?.isStale}
            source={<SourceValue field={{ key: 'text', label: 'Option' }} value={o.text?.am} />}
          >
            <AInput value={opts[o.id] ?? ''} lang={lang} onChange={(e) => setOpts((s) => ({ ...s, [o.id!]: e.target.value }))} />
          </Row>
        );
      })}
      {q.explanation?.am ? (
        <Row label="Explanation" stale={ev?.isStale} source={<SourceValue field={{ key: 'text', label: 'Explanation', markdown: true }} value={q.explanation.am} />}>
          <MarkdownEditor value={expl} onChange={setExpl} minHeight={200} defaultMode="write" previewSize="sm" />
        </Row>
      ) : (
        <p className="pt-3 text-sm text-muted-foreground">This question has no Amharic explanation yet.</p>
      )}
      <div className="pt-2 text-end">
        <Link href={`/backoffice/content/questions/${id}`} className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
          Open in the question editor <ChevronRight className="size-3" />
        </Link>
      </div>
    </Panel>
  );
}

