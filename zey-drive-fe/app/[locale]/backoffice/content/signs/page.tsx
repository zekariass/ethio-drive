'use client';

import * as React from 'react';
import { OctagonAlert, Pencil, Plus, Save, Search, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/components/ui/toaster';
import { adminApi, errorText } from '@/lib/admin/api';
import type { LangMap, SignAdmin, SignCategoryAdmin } from '@/lib/admin/types';
import {
  AInput, ASelect, ConfirmDialog, Empty, ErrorBox, Field, Kbd, LoadingBlock, PageHeader, Panel, Spinner, Toggle, am,
  useLoad, useSaveShortcut,
} from '@/components/backoffice/kit';
import { MediaField, MediaThumb, SectionPicker } from '@/components/backoffice/pickers';
import { LangMapFields, compactMap } from '@/components/backoffice/tools/lang-fields';

const CODE_RE = /^[a-z0-9]+([._-][a-z0-9]+)*$/i;

export default function SignsPage() {
  const cats = useLoad(() => adminApi.signCategories(), []);
  const signs = useLoad(() => adminApi.signs(), []);
  const [catId, setCatId] = React.useState<number | null>(null);
  const [q, setQ] = React.useState('');
  const [showInactive, setShowInactive] = React.useState(false);
  const [catEdit, setCatEdit] = React.useState<SignCategoryAdmin | 'new' | null>(null);
  const [signEdit, setSignEdit] = React.useState<SignAdmin | 'new' | null>(null);

  const categories = React.useMemo(() => (cats.data ?? []).slice().sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0)), [cats.data]);
  const selected = categories.find((c) => c.id === catId) ?? categories[0];
  const list = React.useMemo(() => {
    const n = q.trim().toLowerCase();
    return (signs.data ?? [])
      .filter((s) => (n ? true : s.categoryId === selected?.id))
      .filter((s) => showInactive || s.active !== false)
      .filter(
        (s) =>
          !n ||
          s.code.toLowerCase().includes(n) ||
          (s.sectionNumber ?? '').startsWith(n) ||
          Object.values(s.name ?? {}).some((v) => v?.toLowerCase().includes(n)) ||
          Object.values(s.description ?? {}).some((v) => v?.toLowerCase().includes(n)),
      )
      .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || a.code.localeCompare(b.code, undefined, { numeric: true }));
  }, [signs.data, selected, q, showInactive]);

  const reloadAll = () => {
    cats.reload();
    signs.reload();
  };

  return (
    <div>
      <PageHeader
        title="Traffic signs"
        description="Sign categories and signs shown in the learner sign catalogue. Link each sign to the book section that explains it."
        actions={
          <>
            <Button size="sm" variant="outline" onClick={() => setCatEdit('new')}>
              <Plus /> Category
            </Button>
            <Button size="sm" onClick={() => setSignEdit('new')} disabled={!categories.length}>
              <Plus /> Sign
            </Button>
          </>
        }
      />
      {cats.error ? (
        <ErrorBox error={cats.error} onRetry={reloadAll} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
          <Panel title="Categories" bodyClassName="p-2">
            {cats.loading && !cats.data ? (
              <LoadingBlock rows={5} />
            ) : categories.length === 0 ? (
              <Empty title="No categories" action={<Button size="sm" onClick={() => setCatEdit('new')}>Create one</Button>} />
            ) : (
              <div className="space-y-0.5">
                {categories.map((c) => (
                  <div
                    key={c.id}
                    className={cn(
                      'group flex items-center gap-2 rounded-lg px-2 py-1.5',
                      selected?.id === c.id ? 'bg-primary-soft text-primary-soft-foreground' : 'hover:bg-accent',
                      c.active === false && 'opacity-55',
                    )}
                  >
                    <button type="button" onClick={() => setCatId(c.id)} className="flex min-w-0 flex-1 items-center gap-2 text-start">
                      <MediaThumb url={c.mediaUrl} className="size-8 shrink-0 p-0.5" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold" lang="am">{am(c.name) || c.code}</span>
                        <span className="block font-mono text-[11px] text-muted-foreground">{c.code}</span>
                      </span>
                      <span className="text-xs tabular-nums text-muted-foreground">{c.signCount ?? 0}</span>
                    </button>
                    <button type="button" onClick={() => setCatEdit(c)} className="rounded p-1 opacity-0 hover:bg-card group-hover:opacity-100" aria-label="Edit category">
                      <Pencil className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Panel>

          <Panel
            title={q.trim() ? `Search results · ${list.length}` : selected ? <span lang="am">{am(selected.name) || selected.code} · {list.length}</span> : 'Signs'}
            actions={<Toggle checked={showInactive} onChange={setShowInactive} label={<span className="text-xs">Inactive</span>} />}
          >
            <div className="relative mb-3">
              <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-subtle-foreground" />
              <AInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search all signs by code, name, description or section" className="ps-8" />
            </div>
            {signs.error ? (
              <ErrorBox error={signs.error} onRetry={signs.reload} />
            ) : signs.loading && !signs.data ? (
              <LoadingBlock rows={6} />
            ) : list.length === 0 ? (
              <Empty icon={OctagonAlert} title="No signs here" description={q ? 'Nothing matches the search.' : 'Add the first sign of this category.'} />
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5 2xl:grid-cols-6">
                {list.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSignEdit(s)}
                    className={cn('flex flex-col gap-1.5 rounded-xl border border-border p-2 text-start transition-colors hover:border-primary hover:bg-primary-soft/30', s.active === false && 'opacity-55')}
                  >
                    <MediaThumb url={s.mediaUrl} className="aspect-square w-full p-1.5" />
                    <span className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[11px] font-semibold">{s.code}</span>
                      {s.sectionNumber && <span className="rounded bg-muted px-1 text-[10px] tabular-nums text-muted-foreground">§{s.sectionNumber}</span>}
                    </span>
                    <span className="line-clamp-2 text-xs text-muted-foreground" lang="am">
                      {am(s.name) || am(s.description) || '—'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </Panel>
        </div>
      )}

      {catEdit && <CategoryDialog cat={catEdit === 'new' ? null : catEdit} onClose={() => setCatEdit(null)} onSaved={reloadAll} />}
      {signEdit && (
        <SignDialog
          sign={signEdit === 'new' ? null : signEdit}
          categories={categories}
          defaultCategoryId={selected?.id}
          onClose={() => setSignEdit(null)}
          onSaved={reloadAll}
        />
      )}
    </div>
  );
}

// ------------------------------------------------------------------ category dialog

function CategoryDialog({ cat, onClose, onSaved }: { cat: SignCategoryAdmin | null; onClose: () => void; onSaved: () => void }) {
  const [code, setCode] = React.useState(cat?.code ?? '');
  const [name, setName] = React.useState<LangMap>({ ...(cat?.name ?? {}) });
  const [description, setDescription] = React.useState<LangMap>({ ...(cat?.description ?? {}) });
  const [sort, setSort] = React.useState(cat?.sort ?? 10);
  const [media, setMedia] = React.useState<{ key: string | null; url?: string | null }>({ key: cat?.media ?? null, url: cat?.mediaUrl });
  const [active, setActive] = React.useState(cat?.active !== false);
  const [saving, setSaving] = React.useState(false);
  const [confirm, setConfirm] = React.useState(false);

  const codeErr = !cat && (!code.trim() ? 'Required' : !CODE_RE.test(code.trim()) ? 'Letters, digits and . _ -' : undefined);
  const nameErr = !name.am?.trim() ? 'Amharic name is required' : undefined;

  const save = async () => {
    if (codeErr || nameErr || saving) return;
    setSaving(true);
    // '' clears the image (null would mean "unchanged")
    const body = { name: compactMap(name), description: compactMap(description), sort, media: media.key ?? '', active };
    try {
      if (cat) await adminApi.updateSignCategory(cat.id, body);
      else await adminApi.createSignCategory({ ...body, code: code.trim() });
      toast.success(cat ? 'Category saved' : 'Category created');
      onSaved();
      onClose();
    } catch (e) {
      toast.error('Could not save category', errorText(e));
    } finally {
      setSaving(false);
    }
  };
  useSaveShortcut(() => void save());

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{cat ? 'Edit sign category' : 'New sign category'}</DialogTitle>
        </DialogHeader>
        <div className="max-h-[65vh] space-y-4 overflow-y-auto pe-1">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Code" required={!cat} error={codeErr || undefined}>
              <AInput value={code} disabled={!!cat} onChange={(e) => setCode(e.target.value)} className="font-mono" placeholder="warning" autoFocus={!cat} />
            </Field>
            <Field label="Sort">
              <AInput type="number" value={sort} onChange={(e) => setSort(Number(e.target.value) || 0)} />
            </Field>
          </div>
          <LangMapFields
            fields={[
              { key: 'name', label: 'Name', required: true },
              { key: 'description', label: 'Description', multiline: true },
            ]}
            values={{ name, description }}
            errors={{ name: nameErr }}
            onChange={(f, l, v) => (f === 'name' ? setName((m) => ({ ...m, [l]: v })) : setDescription((m) => ({ ...m, [l]: v })))}
          />
          <Field label="Image">
            <MediaField value={media.key} url={media.url} prefix="signs/" onChange={(key, url) => setMedia({ key, url })} />
          </Field>
          <Toggle checked={active} onChange={setActive} label="Active" />
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          {cat && cat.active !== false ? (
            <Button variant="ghost" className="text-destructive" onClick={() => setConfirm(true)}>
              <Trash2 /> Deactivate
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button onClick={() => void save()} disabled={!!codeErr || !!nameErr || saving}>
              {saving ? <Spinner /> : <Save />} Save <Kbd>Ctrl S</Kbd>
            </Button>
          </div>
        </DialogFooter>
        <ConfirmDialog
          open={confirm}
          onOpenChange={setConfirm}
          title="Deactivate this category?"
          description="It is hidden from learners on the next release. Its signs stay in the database."
          confirmLabel="Deactivate"
          destructive
          onConfirm={async () => {
            try {
              await adminApi.deactivateSignCategory(cat!.id);
              toast.success('Category deactivated');
              onSaved();
              onClose();
            } catch (e) {
              toast.error('Could not deactivate', errorText(e));
            }
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

// ------------------------------------------------------------------ sign dialog

function SignDialog({
  sign,
  categories,
  defaultCategoryId,
  onClose,
  onSaved,
}: {
  sign: SignAdmin | null;
  categories: SignCategoryAdmin[];
  defaultCategoryId?: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [code, setCode] = React.useState(sign?.code ?? '');
  const [categoryId, setCategoryId] = React.useState<number | undefined>(sign?.categoryId ?? defaultCategoryId);
  const [name, setName] = React.useState<LangMap>({ ...(sign?.name ?? {}) });
  const [description, setDescription] = React.useState<LangMap>({ ...(sign?.description ?? {}) });
  const [media, setMedia] = React.useState<{ key: string | null; url?: string | null }>({ key: sign?.media ?? null, url: sign?.mediaUrl });
  const [sectionIds, setSectionIds] = React.useState<number[]>(sign?.sectionId ? [sign.sectionId] : []);
  const [sort, setSort] = React.useState(sign?.sort ?? 10);
  const [active, setActive] = React.useState(sign?.active !== false);
  const [saving, setSaving] = React.useState(false);
  const [confirm, setConfirm] = React.useState(false);

  const codeErr = !sign && (!code.trim() ? 'Required' : !CODE_RE.test(code.trim()) ? 'Letters, digits and . _ -' : undefined);
  const descErr = !description.am?.trim() ? 'Amharic description is required' : undefined;
  const catErr = !categoryId ? 'Pick a category' : undefined;
  const invalid = !!codeErr || !!descErr || !!catErr;

  const save = async () => {
    if (invalid || saving) {
      if (invalid) toast.error('Fix the highlighted fields', codeErr || descErr || catErr || undefined);
      return;
    }
    setSaving(true);
    const body = {
      categoryId,
      name: compactMap(name),
      description: compactMap(description),
      media: media.key ?? '', // '' clears the image
      sectionId: sectionIds[0] ?? null,
      sort,
      active,
    };
    try {
      if (sign) await adminApi.updateSign(sign.id, body);
      else await adminApi.createSign({ ...body, code: code.trim() });
      toast.success(sign ? 'Sign saved' : 'Sign created');
      onSaved();
      onClose();
    } catch (e) {
      toast.error('Could not save sign', errorText(e));
    } finally {
      setSaving(false);
    }
  };
  useSaveShortcut(() => void save());

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{sign ? `Edit sign ${sign.code}` : 'New sign'}</DialogTitle>
        </DialogHeader>
        <div className="max-h-[68vh] space-y-4 overflow-y-auto pe-1">
          <div className="grid grid-cols-3 gap-3">
            <Field label="Code" required={!sign} error={codeErr || undefined}>
              <AInput value={code} disabled={!!sign} onChange={(e) => setCode(e.target.value)} className="font-mono" placeholder="w-54" autoFocus={!sign} />
            </Field>
            <Field label="Category" required error={catErr}>
              <ASelect value={categoryId ?? ''} onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : undefined)}>
                <option value="">—</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {am(c.name) || c.code}
                  </option>
                ))}
              </ASelect>
            </Field>
            <Field label="Sort">
              <AInput type="number" value={sort} onChange={(e) => setSort(Number(e.target.value) || 0)} />
            </Field>
          </div>
          <Field label="Image">
            <MediaField value={media.key} url={media.url} prefix="signs/" onChange={(key, url) => setMedia({ key, url })} />
          </Field>
          <LangMapFields
            fields={[
              { key: 'name', label: 'Name (optional)' },
              { key: 'description', label: 'Description', multiline: true, required: true },
            ]}
            values={{ name, description }}
            errors={{ description: descErr }}
            onChange={(f, l, v) => (f === 'name' ? setName((m) => ({ ...m, [l]: v })) : setDescription((m) => ({ ...m, [l]: v })))}
          />
          <Field label="Book section" hint="The section that explains this sign (e.g. 1.1.1). The server cannot unlink a section yet; pick another one instead.">
            <SectionPicker single value={sectionIds} onChange={setSectionIds} />
          </Field>
          <Toggle checked={active} onChange={setActive} label="Active" />
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          {sign && sign.active !== false ? (
            <Button variant="ghost" className="text-destructive" onClick={() => setConfirm(true)}>
              <Trash2 /> Deactivate
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button onClick={() => void save()} disabled={invalid || saving}>
              {saving ? <Spinner /> : <Save />} Save <Kbd>Ctrl S</Kbd>
            </Button>
          </div>
        </DialogFooter>
        <ConfirmDialog
          open={confirm}
          onOpenChange={setConfirm}
          title="Deactivate this sign?"
          confirmLabel="Deactivate"
          destructive
          onConfirm={async () => {
            try {
              await adminApi.deactivateSign(sign!.id);
              toast.success('Sign deactivated');
              onSaved();
              onClose();
            } catch (e) {
              toast.error('Could not deactivate', errorText(e));
            }
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
