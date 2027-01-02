'use client';

import * as React from 'react';
import { ExternalLink, Folder, FolderOpen, Grid3X3, ImageIcon, Info, List, Plus, Search, Upload, X } from 'lucide-react';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/components/ui/toaster';
import { adminApi, errorText } from '@/lib/admin/api';
import { useStaffRole } from '@/lib/admin/staff';
import type { MediaAdmin } from '@/lib/admin/types';
import { AInput, Empty, ErrorBox, Field, LoadingBlock, PageHeader, Panel, Spinner, StatusPill, Toggle, fmtBytes, fmtDate, useLoad } from '@/components/backoffice/kit';
import { CopyButton, MediaThumb } from '@/components/backoffice/pickers';

const folderOf = (key: string) => (key.includes('/') ? key.slice(0, key.lastIndexOf('/')) : '');

/** Content staff upload new raster pictures only (no SVG, no replacing an existing key). */
const STAFF_ACCEPT = '.png,.jpg,.jpeg,.webp,.gif';
const STAFF_FILE_RE = /\.(png|jpe?g|webp|gif)$/i;
const STAFF_RULE = 'Only an admin can replace a picture or upload SVG.';

export default function MediaPage() {
  const media = useLoad(() => adminApi.media(), []);
  const [folder, setFolder] = React.useState<string>('');
  const [q, setQ] = React.useState('');
  const [view, setView] = React.useState<'grid' | 'list'>('grid');
  const [target, setTarget] = React.useState('');
  const [uploads, setUploads] = React.useState<{ name: string; state: 'queued' | 'uploading' | 'done' | 'error'; message?: string }[]>([]);
  const [drag, setDrag] = React.useState(false);
  const [detail, setDetail] = React.useState<MediaAdmin | null>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const [unusedOnly, setUnusedOnly] = React.useState(false);
  const { isAdmin, isCoOwner } = useStaffRole();

  const items = React.useMemo(() => media.data ?? [], [media.data]);
  const unusedCount = React.useMemo(() => items.filter((m) => m.used === false).length, [items]);
  const folders = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of items) {
      const f = folderOf(m.key);
      // count under every ancestor so parent folders show totals
      const parts = f ? f.split('/') : [];
      for (let i = 1; i <= parts.length; i++) {
        const p = parts.slice(0, i).join('/');
        counts.set(p, (counts.get(p) ?? 0) + 1);
      }
    }
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }));
  }, [items]);

  const list = React.useMemo(() => {
    const n = q.trim().toLowerCase();
    return items
      .filter((m) => !folder || m.key.startsWith(folder + '/'))
      .filter((m) => !unusedOnly || m.used === false)
      .filter((m) => !n || m.key.toLowerCase().includes(n))
      .sort((a, b) => a.key.localeCompare(b.key, undefined, { numeric: true }));
  }, [items, folder, q, unusedOnly]);

  const uploadFiles = async (files: File[]) => {
    if (!files.length) return;
    const t = target.trim();
    // A target ending in an extension is a full key (only valid for a single file); otherwise it's a folder.
    const isKey = files.length === 1 && /\.[a-z0-9]{2,5}$/i.test(t);
    const dir = (t || folder || 'uploads').replace(/^\/+|\/+$/g, '');
    setUploads(files.map((f) => ({ name: f.name, state: 'queued' })));
    let ok = 0;
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const key = isKey ? t.replace(/^\/+/, '') : `${dir}/${f.name}`;
      if (!isAdmin && (!STAFF_FILE_RE.test(key) || items.some((m) => m.key === key))) {
        const message = items.some((m) => m.key === key) ? `${key} already exists. Upload it under a new name. ${STAFF_RULE}` : `Use PNG, JPG, WebP or GIF. ${STAFF_RULE}`;
        setUploads((u) => u.map((x, j) => (j === i ? { ...x, name: key, state: 'error', message } : x)));
        continue;
      }
      setUploads((u) => u.map((x, j) => (j === i ? { ...x, name: key, state: 'uploading' } : x)));
      try {
        const m = await adminApi.uploadMedia(f, key);
        ok++;
        setUploads((u) => u.map((x, j) => (j === i ? { ...x, state: 'done' } : x)));
        media.setData((d) => [m, ...(d ?? []).filter((x) => x.key !== m.key)]);
      } catch (e) {
        setUploads((u) => u.map((x, j) => (j === i ? { ...x, state: 'error', message: errorText(e) } : x)));
      }
    }
    if (ok) toast.success(`Uploaded ${ok} of ${files.length}`, files.length === 1 ? undefined : `into ${isKey ? t : dir}/`);
    if (ok < files.length) toast.error(`${files.length - ok} upload(s) failed`, 'See the list below the drop zone.');
  };

  return (
    <div>
      <PageHeader
        title="Media library"
        description={
          isAdmin
            ? 'Images referenced by media keys (questions, signs, and ![alt](media:key) in Markdown). Uploading under an existing key replaces the file.'
            : `Images referenced by media keys (questions, signs, and ![alt](media:key) in Markdown). Upload new pictures under a new name. ${STAFF_RULE}`
        }
        actions={
          <div className="inline-flex rounded-lg border border-border bg-card p-0.5">
            {(
              [
                ['grid', Grid3X3],
                ['list', List],
              ] as const
            ).map(([v, Icon]) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                aria-pressed={view === v}
                className={cn('inline-flex h-7 items-center gap-1 rounded-md px-2.5 text-xs font-semibold', view === v ? 'bg-primary-soft text-primary-soft-foreground' : 'text-muted-foreground')}
              >
                <Icon className="size-3.5" /> {v === 'grid' ? 'Grid' : 'List'}
              </button>
            ))}
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
        <Panel title="Folders" bodyClassName="p-2">
          <button
            type="button"
            onClick={() => setFolder('')}
            className={cn('flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm', !folder ? 'bg-primary-soft font-semibold text-primary-soft-foreground' : 'hover:bg-accent')}
          >
            <FolderOpen className="size-4" /> All files <span className="ms-auto text-xs tabular-nums text-muted-foreground">{items.length}</span>
          </button>
          <div className="mt-1 max-h-[60vh] space-y-0.5 overflow-y-auto">
            {folders.map(([f, n]) => {
              const depth = f.split('/').length - 1;
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFolder(f)}
                  className={cn('flex w-full items-center gap-2 rounded-lg py-1.5 pe-2 text-sm', folder === f ? 'bg-primary-soft font-semibold text-primary-soft-foreground' : 'hover:bg-accent')}
                  style={{ paddingInlineStart: 8 + depth * 14 }}
                >
                  <Folder className="size-4 shrink-0 text-muted-foreground" />
                  <span className="truncate">{f.split('/').pop()}</span>
                  <span className="ms-auto text-xs tabular-nums text-muted-foreground">{n}</span>
                </button>
              );
            })}
          </div>
        </Panel>

        <div className="space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              void uploadFiles(Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith('image/') || /\.(svg|webp)$/i.test(f.name)));
            }}
            className={cn('rounded-2xl border-2 border-dashed p-4 transition-colors', drag ? 'border-primary bg-primary-soft/40' : 'border-border bg-card')}
          >
            <div className="flex flex-wrap items-end gap-3">
              <Field label="Upload to (folder, or a full key for one file)" className="min-w-[260px] flex-1" hint={`Files go to ${(target.trim() || folder || 'uploads').replace(/\/+$/, '')}/<file name> unless you give a full key like signs/1.1.1/54.png.`}>
                <AInput value={target} onChange={(e) => setTarget(e.target.value)} placeholder={folder || 'signs/1.1.1'} className="font-mono" />
              </Field>
              <input
                ref={fileRef}
                type="file"
                multiple
                accept={isAdmin ? 'image/png,image/jpeg,image/webp,image/gif,image/svg+xml' : STAFF_ACCEPT}
                hidden
                onChange={(e) => {
                  void uploadFiles(Array.from(e.target.files ?? []));
                  e.target.value = '';
                }}
              />
              <Button size="sm" className="h-9" onClick={() => fileRef.current?.click()}>
                <Upload /> Choose files
              </Button>
              <p className="w-full text-xs text-muted-foreground">
                {isAdmin ? '…or drop images here. PNG, JPG, WebP, GIF or SVG up to 10 MB.' : `…or drop images here. PNG, JPG, WebP or GIF up to 10 MB. ${STAFF_RULE}`}
              </p>
            </div>
            {uploads.length > 0 && (
              <ul className="mt-3 space-y-1 text-xs">
                {uploads.map((u, i) => (
                  <li key={i} className="flex items-center gap-2">
                    {u.state === 'uploading' ? <Spinner className="size-3" /> : <span className={cn('size-2 rounded-full', u.state === 'done' ? 'bg-success' : u.state === 'error' ? 'bg-destructive' : 'bg-border')} />}
                    <span className="font-mono">{u.name}</span>
                    {u.message && <span className="text-destructive">{u.message}</span>}
                  </li>
                ))}
                <li>
                  <button type="button" className="text-muted-foreground underline" onClick={() => setUploads([])}>
                    Clear
                  </button>
                </li>
              </ul>
            )}
            {uploads.some((u) => u.state === 'done' && items.some((m) => m.key === u.name && m.used === false)) && (
              <p role="status" className="mt-3 flex items-start gap-2 rounded-xl border border-highlight/30 bg-highlight-soft px-3 py-2 text-sm text-highlight-soft-foreground">
                <Info className="mt-0.5 size-4 shrink-0" />
                <span>
                  <b>Uploaded, but learners do not see it yet.</b> A picture appears only when a sign, question or book page uses it. Open the
                  picture below to {isAdmin || isCoOwner ? 'make a sign with it, or ' : ''}copy its key for a question or book page.
                </span>
              </p>
            )}
          </div>

          <Panel
            title={`${folder || 'All files'} · ${list.length}`}
            actions={
              <div className="flex flex-wrap items-center justify-end gap-3">
              <Toggle checked={unusedOnly} onChange={setUnusedOnly} label={<span className="text-xs">Not used yet · {unusedCount}</span>} />
              <div className="relative w-64">
                <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-subtle-foreground" />
                <AInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search keys" className="ps-8" />
              </div>
              </div>
            }
          >
            {media.error ? (
              <ErrorBox error={media.error} onRetry={media.reload} />
            ) : media.loading && !media.data ? (
              <LoadingBlock rows={6} />
            ) : list.length === 0 ? (
              <Empty icon={ImageIcon} title="No media" description={q ? 'Nothing matches the search.' : unusedOnly ? 'Every picture here is used.' : 'Upload images above.'} />
            ) : view === 'grid' ? (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-6 2xl:grid-cols-8">
                {list.map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => setDetail(m)}
                    title={m.key}
                    className="flex flex-col gap-1 rounded-xl border border-border p-1.5 text-start hover:border-primary hover:bg-primary-soft/30"
                  >
                    <MediaThumb url={m.url} className="aspect-square w-full p-1" />
                    <span className="truncate font-mono text-[11px]">{m.key.split('/').pop()}</span>
                    <span className="text-[10px] text-muted-foreground">
                      {m.width && m.height ? `${m.width}×${m.height} · ` : ''}
                      {fmtBytes(m.size)}
                    </span>
                    {m.used === false && <StatusPill status="pending" label="Not used yet" className="self-start" />}
                  </button>
                ))}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs text-muted-foreground">
                    <tr className="border-b border-border">
                      <th className="py-2 pe-2 font-semibold" />
                      <th className="py-2 pe-2 font-semibold">Key</th>
                      <th className="py-2 pe-2 font-semibold">Type</th>
                      <th className="py-2 pe-2 font-semibold">Size</th>
                      <th className="py-2 pe-2 font-semibold">Dimensions</th>
                      <th className="py-2 pe-2 font-semibold">Updated</th>
                      <th className="py-2 font-semibold" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {list.map((m) => (
                      <tr key={m.key} className="hover:bg-accent/50">
                        <td className="py-1.5 pe-2">
                          <MediaThumb url={m.url} className="size-9 p-0.5" />
                        </td>
                        <td className="py-1.5 pe-2">
                          <button type="button" className="font-mono text-xs hover:text-primary" onClick={() => setDetail(m)}>
                            {m.key}
                          </button>
                          {m.used === false && <StatusPill status="pending" label="Not used yet" className="ms-2" />}
                        </td>
                        <td className="py-1.5 pe-2 text-xs text-muted-foreground">{m.mime}</td>
                        <td className="py-1.5 pe-2 text-xs tabular-nums">{fmtBytes(m.size)}</td>
                        <td className="py-1.5 pe-2 text-xs tabular-nums">{m.width && m.height ? `${m.width}×${m.height}` : '—'}</td>
                        <td className="py-1.5 pe-2 text-xs text-muted-foreground">{fmtDate(m.updatedAt)}</td>
                        <td className="py-1.5 text-end">
                          <CopyButton text={m.key} label="Key" />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>
      </div>

      <Dialog open={!!detail} onOpenChange={(v) => !v && setDetail(null)}>
        <DialogContent className="max-w-2xl">
          {detail && (
            <>
              <DialogHeader>
                <DialogTitle className="break-all font-mono text-base">{detail.key}</DialogTitle>
              </DialogHeader>
              <div className="flex max-h-[50vh] items-center justify-center rounded-xl border border-border bg-muted/40 p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={detail.url} alt={detail.key} className="max-h-[46vh] max-w-full object-contain" />
              </div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
                <dt className="text-xs text-muted-foreground">Type</dt>
                <dd>{detail.mime ?? '—'}</dd>
                <dt className="text-xs text-muted-foreground">Size</dt>
                <dd>{fmtBytes(detail.size)}</dd>
                <dt className="text-xs text-muted-foreground">Dimensions</dt>
                <dd>{detail.width && detail.height ? `${detail.width}×${detail.height}` : '—'}</dd>
                <dt className="text-xs text-muted-foreground">Storage</dt>
                <dd>{detail.storage ?? '—'}</dd>
                <dt className="text-xs text-muted-foreground">SHA-256</dt>
                <dd className="col-span-3 truncate font-mono text-xs" title={detail.sha256}>{detail.sha256}</dd>
              </dl>
              {detail.used === false && (
                <p role="note" className="flex items-start gap-2 rounded-xl border border-highlight/30 bg-highlight-soft px-3 py-2 text-sm text-highlight-soft-foreground">
                  <Info className="mt-0.5 size-4 shrink-0" />
                  Nothing uses this picture yet, so learners do not see it. Add it to a sign, a question or a book page.
                </p>
              )}
              <div className="flex flex-wrap gap-1.5">
                {detail.used === false && (isAdmin || isCoOwner) && (
                  <Button asChild size="sm">
                    <Link href={`/backoffice/content/signs?new=${encodeURIComponent(detail.key)}`}>
                      <Plus /> New sign with this picture
                    </Link>
                  </Button>
                )}
                <CopyButton text={detail.key} label="Copy key" />
                <CopyButton text={`![${detail.key.split('/').pop()?.replace(/\.[a-z0-9]+$/i, '')}](media:${detail.key})`} label="Copy Markdown" />
                <Button asChild size="sm" variant="ghost">
                  <a href={detail.url} target="_blank" rel="noreferrer">
                    <ExternalLink /> Open original
                  </a>
                </Button>
                {isAdmin && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setTarget(detail.key);
                      setDetail(null);
                      fileRef.current?.click();
                    }}
                  >
                    <Upload /> Replace file
                  </Button>
                )}
                <Button size="sm" variant="ghost" className="ms-auto" onClick={() => setDetail(null)}>
                  <X /> Close
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
