'use client';

import * as React from 'react';
import { Check, Copy, ImageIcon, Search, Upload, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { adminApi, errorText } from '@/lib/admin/api';
import { useBookTree, useLicences, type FlatSection } from '@/lib/admin/ref-data';
import { useStaffRole } from '@/lib/admin/staff';
import type { MediaAdmin } from '@/lib/admin/types';
import { CONTENT_LANGS } from '@/lib/admin/types';
import { toast } from '@/components/ui/toaster';
import { AInput, Empty, LoadingBlock, Spinner, fmtBytes } from './kit';

// ------------------------------------------------------------------ licence scope

/** Multi-select of licence categories. Empty = every category. */
export function LicenceScopePicker({ value, onChange, disabled }: { value: number[]; onChange: (ids: number[]) => void; disabled?: boolean }) {
  const { licences, loading } = useLicences();
  if (loading) return <div className="h-9 animate-pulse rounded-lg bg-muted" />;
  const all = value.length === 0;
  const toggle = (id: number) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  return (
    <div className="flex flex-wrap gap-1.5">
      <Chip active={all} disabled={disabled} onClick={() => onChange([])}>
        All categories
      </Chip>
      {licences.map((l) => (
        <Chip key={l.id} active={value.includes(l.id)} disabled={disabled} onClick={() => toggle(l.id)} title={l.name}>
          {l.code}
        </Chip>
      ))}
    </div>
  );
}

/** Same as LicenceScopePicker but by code (packages store codes). */
export function LicenceCodePicker({ value, onChange }: { value: string[]; onChange: (codes: string[]) => void }) {
  const { licences } = useLicences();
  const toggle = (c: string) => onChange(value.includes(c) ? value.filter((x) => x !== c) : [...value, c]);
  return (
    <div className="flex flex-wrap gap-1.5">
      <Chip active={value.length === 0} onClick={() => onChange([])}>
        All categories
      </Chip>
      {licences.map((l) => (
        <Chip key={l.id} active={value.includes(l.code)} onClick={() => toggle(l.code)} title={l.name}>
          {l.code}
        </Chip>
      ))}
    </div>
  );
}

export function Chip({
  active,
  children,
  onClick,
  disabled,
  title,
  className,
}: {
  active?: boolean;
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  title?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-xs font-semibold transition-colors disabled:opacity-50',
        active ? 'border-primary bg-primary-soft text-primary-soft-foreground' : 'border-border bg-card text-muted-foreground hover:border-input hover:text-foreground',
        className,
      )}
    >
      {active && <Check className="size-3" />}
      {children}
    </button>
  );
}

// ------------------------------------------------------------------ language tabs

/** Language switcher for side-by-side editors. Shows a dot when the language has text. */
export function LangTabs({ value, onChange, filled, exclude }: { value: string; onChange: (l: string) => void; filled?: (l: string) => boolean; exclude?: string[] }) {
  return (
    <div className="inline-flex rounded-lg border border-border bg-muted/50 p-0.5" role="tablist">
      {CONTENT_LANGS.filter((l) => !exclude?.includes(l.code)).map((l) => (
        <button
          key={l.code}
          type="button"
          role="tab"
          aria-selected={value === l.code}
          onClick={() => onChange(l.code)}
          className={cn(
            'inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors',
            value === l.code ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {l.native}
          {filled && <span className={cn('size-1.5 rounded-full', filled(l.code) ? 'bg-success' : 'bg-border')} />}
        </button>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ sections

/** Multi-select of book sections with search by number or title. */
export function SectionPicker({ value, onChange, single, placeholder = 'Search sections by number or title…' }: { value: number[]; onChange: (ids: number[]) => void; single?: boolean; placeholder?: string }) {
  const { sections, loading } = useBookTree();
  const [q, setQ] = React.useState('');
  const [open, setOpen] = React.useState(false);
  const byId = React.useMemo(() => new Map(sections.map((s) => [s.id, s])), [sections]);
  const matches = React.useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = needle ? sections.filter((s) => s.number.startsWith(needle) || s.title.toLowerCase().includes(needle)) : sections;
    return list.slice(0, 60);
  }, [q, sections]);
  const add = (s: FlatSection) => {
    onChange(single ? [s.id] : value.includes(s.id) ? value : [...value, s.id]);
    setQ('');
    if (single) setOpen(false);
  };

  return (
    <div className="space-y-2">
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {value.map((id) => {
            const s = byId.get(id);
            return (
              <span key={id} className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-primary/30 bg-primary-soft py-0.5 pe-1 ps-2.5 text-xs font-semibold text-primary-soft-foreground">
                <span className="tabular-nums">{s?.number ?? `#${id}`}</span>
                {s && <span className="max-w-[16rem] truncate font-normal opacity-80">{s.title}</span>}
                <button type="button" onClick={() => onChange(value.filter((x) => x !== id))} className="rounded-full p-0.5 hover:bg-primary/15" aria-label="Remove">
                  <X className="size-3" />
                </button>
              </span>
            );
          })}
        </div>
      )}
      <div className="relative">
        <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-subtle-foreground" />
        <AInput
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (matches[0]) add(matches[0]);
            }
            if (e.key === 'Escape') setOpen(false);
          }}
          placeholder={loading ? 'Loading sections…' : placeholder}
          className="ps-8"
        />
        {open && matches.length > 0 && (
          <div className="absolute z-30 mt-1 max-h-72 w-full overflow-y-auto rounded-xl border border-border bg-popover p-1 shadow-raised">
            {matches.map((s) => (
              <button
                key={s.id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => add(s)}
                className={cn('flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-start text-sm hover:bg-accent', value.includes(s.id) && 'text-primary')}
                style={{ paddingInlineStart: 8 + s.depth * 12 }}
              >
                <span className="w-14 shrink-0 font-semibold tabular-nums">{s.number}</span>
                <span className="truncate">{s.title}</span>
                {value.includes(s.id) && <Check className="ms-auto size-4" />}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ media

export function MediaThumb({ url, className }: { url?: string | null; className?: string }) {
  if (!url) {
    return (
      <span className={cn('flex items-center justify-center rounded-lg border border-dashed border-border bg-muted text-subtle-foreground', className)}>
        <ImageIcon className="size-5" />
      </span>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt="" loading="lazy" className={cn('rounded-lg border border-border bg-card object-contain', className)} />;
}

/**
 * Pick (or upload) a media file. Returns the media key. `prefix` pre-filters and is the default upload folder.
 */
export function MediaPickerDialog({
  open,
  onOpenChange,
  onPick,
  prefix = '',
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onPick: (m: MediaAdmin) => void;
  prefix?: string;
}) {
  const [items, setItems] = React.useState<MediaAdmin[] | null>(null);
  const [error, setError] = React.useState<unknown>(null);
  const [q, setQ] = React.useState(prefix);
  const [uploading, setUploading] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);
  // Content staff upload new PNG/JPG/WebP/GIF files only (the server refuses SVG and replacing a key).
  const { isAdmin } = useStaffRole();

  React.useEffect(() => {
    if (!open || items !== null) return;
    let cancelled = false;
    adminApi
      .media()
      .then((xs) => !cancelled && setItems(xs))
      .catch((e) => !cancelled && setError(e));
    return () => {
      cancelled = true;
    };
  }, [open, items]);

  const filtered = React.useMemo(() => {
    const n = q.trim().toLowerCase();
    return (items ?? []).filter((m) => !n || m.key.toLowerCase().includes(n)).slice(0, 200);
  }, [items, q]);

  const upload = async (file: File) => {
    const folder = q.trim().replace(/\/?$/, '/');
    const key = q.trim() && !q.trim().includes('.') ? `${folder}${file.name}` : undefined;
    setUploading(true);
    try {
      const m = await adminApi.uploadMedia(file, key ?? `uploads/${file.name}`);
      setItems((xs) => [m, ...(xs ?? []).filter((x) => x.key !== m.key)]);
      toast.success('Uploaded', m.key);
      onPick(m);
      onOpenChange(false);
    } catch (e) {
      toast.error('Upload failed', errorText(e));
    } finally {
      setUploading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Choose media</DialogTitle>
          <DialogDescription>Filter by key. Typing a folder (e.g. signs/1.1.1) and uploading puts the file there.</DialogDescription>
        </DialogHeader>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-subtle-foreground" />
            <AInput autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="signs/1.1.1/" className="ps-8" />
          </div>
          <input
            ref={fileRef}
            type="file"
            accept={isAdmin ? 'image/*' : '.png,.jpg,.jpeg,.webp,.gif'}
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void upload(f);
              e.target.value = '';
            }}
          />
          <Button size="sm" variant="outline" className="h-9" onClick={() => fileRef.current?.click()} disabled={uploading}>
            {uploading ? <Spinner /> : <Upload />} Upload
          </Button>
        </div>
        <div className="max-h-[55vh] overflow-y-auto">
          {error ? (
            <p className="text-sm text-destructive">{errorText(error)}</p>
          ) : items === null ? (
            <LoadingBlock rows={4} />
          ) : filtered.length === 0 ? (
            <Empty title="No media found" description="Upload a file or change the filter." icon={ImageIcon} />
          ) : (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {filtered.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => {
                    onPick(m);
                    onOpenChange(false);
                  }}
                  className="group flex flex-col gap-1 rounded-xl border border-border p-1.5 text-start hover:border-primary hover:bg-primary-soft/40"
                  title={m.key}
                >
                  <MediaThumb url={m.url} className="aspect-square w-full" />
                  <span className="truncate text-[11px] text-muted-foreground group-hover:text-foreground">{m.key}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** A media key field with thumbnail, pick and clear. */
export function MediaField({ value, url, onChange, prefix }: { value?: string | null; url?: string | null; onChange: (key: string | null, url?: string | null) => void; prefix?: string }) {
  const [open, setOpen] = React.useState(false);
  return (
    <div className="flex items-center gap-3">
      <MediaThumb url={url} className="size-16 shrink-0" />
      <div className="min-w-0 flex-1 space-y-1.5">
        <p className="truncate font-mono text-xs text-muted-foreground">{value || 'No image'}</p>
        <div className="flex gap-1.5">
          <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>
            <ImageIcon /> {value ? 'Change' : 'Choose'}
          </Button>
          {value && (
            <Button type="button" size="sm" variant="ghost" onClick={() => onChange(null, null)}>
              <X /> Remove
            </Button>
          )}
        </div>
      </div>
      <MediaPickerDialog open={open} onOpenChange={setOpen} prefix={prefix} onPick={(m) => onChange(m.key, m.url)} />
    </div>
  );
}

export function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [done, setDone] = React.useState(false);
  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setDone(true);
        window.setTimeout(() => setDone(false), 1200);
      }}
    >
      {done ? <Check className="text-success" /> : <Copy />} {done ? 'Copied' : label}
    </Button>
  );
}

export { fmtBytes };
