'use client';

import * as React from 'react';
import { useSearchParams } from 'next/navigation';
import { Info, OctagonAlert, Pencil, Plus, Save, Search, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/components/ui/toaster';
import { adminApi, errorText } from '@/lib/admin/api';
import { changeNote, notifyReviewChanged, useStaffRole } from '@/lib/admin/staff';
import type { ContentChange, LangMap, SignAdmin, SignCategoryAdmin, SignDraft } from '@/lib/admin/types';
import {
  AInput, ASelect, ConfirmDialog, Empty, ErrorBox, Field, Kbd, LoadingBlock, PageHeader, Panel, Spinner, StatusPill, Toggle, am,
  useLoad, useSaveShortcut,
} from '@/components/backoffice/kit';
import { MediaField, MediaThumb, SectionPicker } from '@/components/backoffice/pickers';
import { LangMapFields, compactMap } from '@/components/backoffice/tools/lang-fields';

const CODE_RE = /^[a-z0-9]+([._-][a-z0-9]+)*$/i;

export default function SignsPage() {
  return (
    <React.Suspense fallback={<LoadingBlock rows={8} />}>
      <SignsWorkspace />
    </React.Suspense>
  );
}

function SignsWorkspace() {
  const params = useSearchParams();
  const cats = useLoad(() => adminApi.signCategories(), []);
  const signs = useLoad(() => adminApi.signs(), []);
  const [catId, setCatId] = React.useState<number | null>(null);
  const [q, setQ] = React.useState('');
  const [showInactive, setShowInactive] = React.useState(false);
  const [catEdit, setCatEdit] = React.useState<SignCategoryAdmin | 'new' | null>(null);
  const [signEditState, setSignEdit] = React.useState<SignAdmin | 'new' | null>(null);
  // Content staff edit existing signs (wording, picture, category, order); switching off, moving a live sign to
  // another book section and sign categories are admin work. A co-owner also adds signs, hidden until approved.
  const { isAdmin, isCoOwner } = useStaffRole();
  const canAdd = isAdmin || isCoOwner;

  // ?sign=<id> (links from the review page) opens that sign once; ?new=<media key> starts a sign with that picture.
  const [urlDismissed, setUrlDismissed] = React.useState(false);
  const signParam = Number(params.get('sign')) || null;
  const fromUrl = !urlDismissed && signParam ? signs.data?.find((s) => s.id === signParam) : undefined;
  const newMedia = params.get('new');
  const signEdit = signEditState ?? fromUrl ?? (newMedia && canAdd && !urlDismissed && cats.data ? 'new' : null);

  const categories = React.useMemo(() => (cats.data ?? []).slice().sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0)), [cats.data]);
  const selected = categories.find((c) => c.id === (catId ?? fromUrl?.categoryId)) ?? categories[0];
  const list = React.useMemo(() => {
    const n = q.trim().toLowerCase();
    return (signs.data ?? [])
      .filter((s) => (n ? true : s.categoryId === selected?.id))
      .filter((s) => showInactive || s.active !== false || !!s.approval)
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
        description={
          isAdmin
            ? 'Sign categories and signs shown in the learner sign catalogue. Link each sign to the book section that explains it.'
            : 'Signs shown in the learner sign catalogue. You can edit a sign’s name, meaning, picture, category and order; your changes go live at once and an admin checks them.' +
              (isCoOwner ? ' You can also add a new sign; learners see it after an admin approves it.' : '')
        }
        actions={
          canAdd && (
            <>
              {isAdmin && (
                <Button size="sm" variant="outline" onClick={() => setCatEdit('new')}>
                  <Plus /> Category
                </Button>
              )}
              <Button size="sm" onClick={() => setSignEdit('new')} disabled={!categories.length}>
                <Plus /> Sign
              </Button>
            </>
          )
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
              <Empty title="No categories" action={isAdmin ? <Button size="sm" onClick={() => setCatEdit('new')}>Create one</Button> : undefined} />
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
                    {isAdmin && (
                      <button type="button" onClick={() => setCatEdit(c)} className="rounded p-1 opacity-0 hover:bg-card group-hover:opacity-100" aria-label="Edit category">
                        <Pencil className="size-3.5" />
                      </button>
                    )}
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
              <Empty icon={OctagonAlert} title="No signs here" description={q ? 'Nothing matches the search.' : canAdd ? 'Add the first sign of this category.' : 'This category has no signs yet.'} />
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5 2xl:grid-cols-6">
                {list.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSignEdit(s)}
                    className={cn('flex flex-col gap-1.5 rounded-xl border border-border p-2 text-start transition-colors hover:border-primary hover:bg-primary-soft/30', s.active === false && !s.approval && 'opacity-55')}
                  >
                    <MediaThumb url={s.mediaUrl} className="aspect-square w-full p-1.5" />
                    <span className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[11px] font-semibold">{s.code}</span>
                      {s.sectionNumber && <span className="rounded bg-muted px-1 text-[10px] tabular-nums text-muted-foreground">§{s.sectionNumber}</span>}
                    </span>
                    {s.approval && <StatusPill status={s.approval === 'waiting' ? 'pending' : 'draft'} label={s.approval === 'waiting' ? 'Waiting' : 'Sent back'} className="self-start" />}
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

      {catEdit && isAdmin && <CategoryDialog cat={catEdit === 'new' ? null : catEdit} onClose={() => setCatEdit(null)} onSaved={reloadAll} />}
      {signEdit && (canAdd || signEdit !== 'new') && (
        <SignDialog
          key={signEdit === 'new' ? 'new' : signEdit.id}
          sign={signEdit === 'new' ? null : signEdit}
          categories={categories}
          defaultCategoryId={selected?.id}
          signs={signs.data ?? []}
          initialMedia={signEdit === 'new' && !signEditState ? newMedia : null}
          staff={!isAdmin}
          onClose={() => {
            setSignEdit(null);
            setUrlDismissed(true);
          }}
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
  signs,
  initialMedia,
  staff,
  onClose,
  onSaved,
}: {
  sign: SignAdmin | null;
  categories: SignCategoryAdmin[];
  defaultCategoryId?: number;
  signs: SignAdmin[];
  /** Media key for a new sign, from the media page. */
  initialMedia?: string | null;
  /** Content staff: no active or switch off, and no book section once the sign is live (admin work); not sent. */
  staff?: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [code, setCode] = React.useState(sign?.code ?? '');
  const [categoryId, setCategoryId] = React.useState<number | undefined>(sign?.categoryId ?? defaultCategoryId);
  const [name, setName] = React.useState<LangMap>({ ...(sign?.name ?? {}) });
  const [description, setDescription] = React.useState<LangMap>({ ...(sign?.description ?? {}) });
  const [media, setMedia] = React.useState<{ key: string | null; url?: string | null }>({ key: sign?.media ?? initialMedia ?? null, url: sign?.mediaUrl });
  const [sectionIds, setSectionIds] = React.useState<number[]>(sign?.sectionId ? [sign.sectionId] : []);
  const [sort, setSort] = React.useState(sign?.sort ?? 10);
  const [active, setActive] = React.useState(sign?.active !== false);
  const [saving, setSaving] = React.useState(false);
  const [confirm, setConfirm] = React.useState(false);

  const codeErr = !sign && (!code.trim() ? 'Required' : !CODE_RE.test(code.trim()) ? 'Letters, digits and . _ -' : undefined);
  const descErr = !description.am?.trim() ? 'Amharic description is required' : undefined;
  const catErr = !categoryId ? 'Pick a category' : undefined;
  const mediaErr = !sign && !media.key ? 'Choose a picture' : undefined;
  const invalid = !!codeErr || !!descErr || !!catErr || !!mediaErr;

  // A sign learners cannot see yet: a co-owner's new one, until an admin approves it.
  const hidden = staff ? !sign || !!sign.approval : !!sign?.approval;
  const lastCode = signs
    .filter((s) => s.categoryId === categoryId)
    .map((s) => s.code)
    .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))[0];

  // The picture of a key that came from the media page.
  React.useEffect(() => {
    if (!initialMedia) return;
    let cancelled = false;
    adminApi
      .media(initialMedia)
      .then((xs) => {
        const m = xs.find((x) => x.key === initialMedia);
        if (!cancelled) setMedia((cur) => (cur.key !== initialMedia ? cur : m ? { key: m.key, url: m.url } : { key: null }));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [initialMedia]);

  // Why an admin sent it back.
  const [returned, setReturned] = React.useState<ContentChange | null>(null);
  const returnedId = sign?.approval === 'returned' ? sign.id : undefined;
  React.useEffect(() => {
    if (!returnedId) return;
    let cancelled = false;
    adminApi
      .reviewHistory('sign', returnedId)
      .then((h) => !cancelled && setReturned(h.find((c) => c.action === 'return') ?? null))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [returnedId]);

  const save = async () => {
    if (invalid || saving) {
      if (invalid) toast.error('Fix the highlighted fields', codeErr || catErr || mediaErr || descErr || undefined);
      return;
    }
    setSaving(true);
    const body: SignDraft = {
      categoryId,
      name: compactMap(name),
      description: compactMap(description),
      media: media.key ?? '', // '' clears the image
      sort,
      ...(!staff || hidden ? { sectionId: sectionIds[0] ?? null } : {}),
      ...(staff ? {} : { active }),
    };
    try {
      if (sign) await adminApi.updateSign(sign.id, body);
      else await adminApi.createSign({ ...body, code: code.trim() });
      toast.success(
        sign ? 'Sign saved' : 'Sign created',
        !staff ? undefined : hidden ? 'It waits for an admin. Learners see it after it is approved.' : 'Live now. An admin will check the change.',
      );
      notifyReviewChanged();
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
          {staff && (
            <p role="note" className="flex items-start gap-2 rounded-xl border border-highlight/30 bg-highlight-soft px-3 py-2 text-sm text-highlight-soft-foreground">
              <Info className="mt-0.5 size-4 shrink-0" />
              {hidden ? 'Learners do not see this sign until an admin approves it.' : 'Your changes go live at once. An admin will check them.'}
            </p>
          )}
          {!staff && sign?.approval && (
            <p role="note" className="flex items-start gap-2 rounded-xl border border-highlight/30 bg-highlight-soft px-3 py-2 text-sm text-highlight-soft-foreground">
              <Info className="mt-0.5 size-4 shrink-0" />
              {sign.approval === 'waiting'
                ? 'A co-owner added this sign. Learners do not see it yet. Approve it on the Review page, or switch Active on here.'
                : 'This sign was sent back to the co-owner. Learners do not see it. Switch Active on to approve it after all.'}
            </p>
          )}
          {returned && (
            <p role="note" className="rounded-xl border border-border bg-muted/50 px-3 py-2 text-sm">
              <b>Sent back by {returned.changedBy || 'an admin'}</b>
              {changeNote(returned) ? <span className="whitespace-pre-wrap">: {changeNote(returned)}</span> : '.'}
              {staff && <span className="mt-1 block text-xs text-muted-foreground">Fix it and save. It then goes to the admin again.</span>}
            </p>
          )}
          <div className="grid grid-cols-3 gap-3">
            <Field label="Code" required={!sign} error={codeErr || undefined} hint={!sign && lastCode ? `Last one in this category: ${lastCode}` : undefined}>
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
          <Field label="Image" required={!sign} error={mediaErr}>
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
          {staff && !hidden ? (
            <Field label="Book section" hint="Set by an admin: the section decides whether the sign is free.">
              <p className="text-sm">{sign?.sectionNumber ? `§${sign.sectionNumber}` : <span className="text-subtle-foreground">None</span>}</p>
            </Field>
          ) : (
            <>
              <Field label="Book section" hint="The section that explains this sign (e.g. 1.1.1). It also decides who sees the sign: free section, free sign. Without a section the sign is free for all learners. A section can be changed later, but not removed.">
                <SectionPicker single value={sectionIds} onChange={setSectionIds} />
              </Field>
              {!staff && <Toggle checked={active} onChange={setActive} label="Active" />}
            </>
          )}
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          {sign && sign.active !== false && !staff ? (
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
