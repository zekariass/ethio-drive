'use client';

import * as React from 'react';
import {
  Bold, Columns2, Eye, Heading2, Heading3, ImageIcon, Info, Italic, List, ListOrdered, Minus, PencilLine, Quote, Table2,
  CheckCircle2, AlertTriangle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { MarkdownView } from '@/components/content/markdown-view';
import { adminApi } from '@/lib/admin/api';
import type { MarkdownCheck } from '@/lib/admin/types';
import { MediaPickerDialog } from './pickers';
import { useDebounced } from './kit';

type Mode = 'split' | 'write' | 'preview';

interface Props {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  /** Min editor height in px. */
  minHeight?: number;
  /** Validate against the server dialect rules (debounced). */
  validate?: boolean;
  /** Media folder suggested by the image picker. */
  mediaPrefix?: string;
  /** Initial layout. */
  defaultMode?: Mode;
  /** Called with the server check result. */
  onCheck?: (c: MarkdownCheck | null) => void;
  readOnly?: boolean;
  dir?: 'ltr';
  className?: string;
  /** Font size of the preview. */
  previewSize?: 'sm' | 'md';
}

/**
 * Markdown editor for the restricted dialect (CONTRACT §2.1): toolbar, Ctrl+B / Ctrl+I, live preview with the
 * learner renderer, and server-side validation (`POST /admin/content/markdown/validate`).
 */
export function MarkdownEditor({
  value,
  onChange,
  placeholder,
  minHeight = 320,
  validate = true,
  mediaPrefix,
  defaultMode = 'split',
  onCheck,
  readOnly,
  className,
  previewSize = 'md',
}: Props) {
  const ref = React.useRef<HTMLTextAreaElement>(null);
  const [mode, setMode] = React.useState<Mode>(defaultMode);
  const [pickOpen, setPickOpen] = React.useState(false);
  const [check, setCheck] = React.useState<MarkdownCheck | null>(null);
  const debounced = useDebounced(value, 600);
  const onCheckRef = React.useRef(onCheck);
  React.useLayoutEffect(() => {
    onCheckRef.current = onCheck;
  });

  React.useEffect(() => {
    if (!validate) return;
    let cancelled = false;
    if (!debounced.trim()) {
      Promise.resolve().then(() => {
        if (cancelled) return;
        setCheck(null);
        onCheckRef.current?.(null);
      });
      return () => {
        cancelled = true;
      };
    }
    adminApi
      .validateMarkdown(debounced)
      .then((c) => {
        if (cancelled) return;
        setCheck(c);
        onCheckRef.current?.(c);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [debounced, validate]);

  /** Wrap the selection, or insert at the caret. */
  const wrap = (before: string, after = before, fallback = '') => {
    const ta = ref.current;
    if (!ta) return;
    const { selectionStart: s, selectionEnd: e } = ta;
    const sel = value.slice(s, e) || fallback;
    const next = value.slice(0, s) + before + sel + after + value.slice(e);
    onChange(next);
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(s + before.length, s + before.length + sel.length);
    });
  };

  /** Prefix each selected line (or the caret line). */
  const linePrefix = (prefix: string | ((i: number) => string)) => {
    const ta = ref.current;
    if (!ta) return;
    const { selectionStart: s, selectionEnd: e } = ta;
    const lineStart = value.lastIndexOf('\n', s - 1) + 1;
    const lineEndIdx = value.indexOf('\n', e);
    const lineEnd = lineEndIdx === -1 ? value.length : lineEndIdx;
    const block = value.slice(lineStart, lineEnd);
    const replaced = block
      .split('\n')
      .map((l, i) => (typeof prefix === 'function' ? prefix(i) : prefix) + l.replace(/^(#{1,4}\s|>\s?|-\s|\d+\.\s)/, ''))
      .join('\n');
    onChange(value.slice(0, lineStart) + replaced + value.slice(lineEnd));
    requestAnimationFrame(() => ta.focus());
  };

  /** Insert a block on its own lines at the caret. */
  const insertBlock = (block: string) => {
    const ta = ref.current;
    const pos = ta ? ta.selectionEnd : value.length;
    const before = value.slice(0, pos);
    const after = value.slice(pos);
    const pre = before.length === 0 || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
    const post = after.startsWith('\n') ? '\n' : '\n\n';
    const next = before + pre + block + post + after;
    onChange(next);
    requestAnimationFrame(() => {
      if (!ta) return;
      ta.focus();
      const c = before.length + pre.length + block.length;
      ta.setSelectionRange(c, c);
    });
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    const k = e.key.toLowerCase();
    if (k === 'b') {
      e.preventDefault();
      wrap('**', '**', 'bold');
    } else if (k === 'i') {
      e.preventDefault();
      wrap('*', '*', 'italic');
    }
  };

  const tools: { icon: React.ComponentType<{ className?: string }>; label: string; run: () => void }[] = [
    { icon: Heading2, label: 'Heading (##)', run: () => linePrefix('## ') },
    { icon: Heading3, label: 'Subheading (###)', run: () => linePrefix('### ') },
    { icon: Bold, label: 'Bold (Ctrl+B)', run: () => wrap('**', '**', 'bold') },
    { icon: Italic, label: 'Italic (Ctrl+I)', run: () => wrap('*', '*', 'italic') },
    { icon: List, label: 'Bulleted list', run: () => linePrefix('- ') },
    { icon: ListOrdered, label: 'Numbered list', run: () => linePrefix((i) => `${i + 1}. `) },
    { icon: Table2, label: 'Table', run: () => insertBlock('| ምልክት | ትርጉም |\n|---|---|\n|  |  |') },
    { icon: ImageIcon, label: 'Image (media:)', run: () => setPickOpen(true) },
    { icon: Quote, label: 'Note (>)', run: () => linePrefix('> ') },
    { icon: Info, label: 'Callout (> **ማስታወሻ:**)', run: () => insertBlock('> **ማስታወሻ:** ') },
    { icon: Minus, label: 'Divider (---)', run: () => insertBlock('---') },
  ];

  const errors = check?.errors ?? [];

  return (
    <div className={cn('overflow-hidden rounded-xl border border-input bg-card', className)}>
      <div className="flex flex-wrap items-center gap-0.5 border-b border-border bg-muted/40 px-1.5 py-1">
        {!readOnly &&
          // eslint-disable-next-line react-hooks/refs -- the handlers read the textarea ref on click, not during render
          tools.map((t) => (
            <button
              key={t.label}
              type="button"
              title={t.label}
              aria-label={t.label}
              onClick={t.run}
              disabled={mode === 'preview'}
              className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-40"
            >
              <t.icon className="size-4" />
            </button>
          ))}
        <div className="ms-auto inline-flex rounded-md border border-border bg-card p-0.5">
          {(
            [
              ['write', PencilLine, 'Write'],
              ['split', Columns2, 'Split'],
              ['preview', Eye, 'Preview'],
            ] as const
          ).map(([m, Icon, label]) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={cn('inline-flex h-7 items-center gap-1 rounded px-2 text-xs font-semibold', mode === m ? 'bg-primary-soft text-primary-soft-foreground' : 'text-muted-foreground hover:text-foreground')}
              aria-pressed={mode === m}
            >
              <Icon className="size-3.5" />
              <span className="hidden sm:inline">{label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className={cn('grid', mode === 'split' && 'lg:grid-cols-2')}>
        {mode !== 'preview' && (
          <textarea
            ref={ref}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={onKeyDown}
            readOnly={readOnly}
            placeholder={placeholder}
            spellCheck={false}
            style={{ minHeight }}
            className="w-full resize-y bg-transparent p-3 font-mono text-[13px] leading-relaxed text-foreground placeholder:text-subtle-foreground focus:outline-none"
          />
        )}
        {mode !== 'write' && (
          <div className={cn('overflow-y-auto bg-background/60 p-4', mode === 'split' && 'border-t border-border lg:border-s lg:border-t-0')} style={{ maxHeight: Math.max(minHeight, 520), minHeight }}>
            {value.trim() ? <MarkdownView source={value} size={previewSize} /> : <p className="text-sm text-subtle-foreground">Nothing to preview yet.</p>}
          </div>
        )}
      </div>

      {validate && (
        <div className={cn('flex items-start gap-2 border-t border-border px-3 py-2 text-xs', errors.length ? 'bg-destructive-soft text-destructive-soft-foreground' : 'text-muted-foreground')}>
          {errors.length ? <AlertTriangle className="mt-0.5 size-3.5 shrink-0" /> : <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-success" />}
          <div className="min-w-0 flex-1">
            {errors.length ? (
              <ul className="space-y-0.5">
                {errors.slice(0, 8).map((er, i) => (
                  <li key={i}>{er}</li>
                ))}
                {errors.length > 8 && <li>…and {errors.length - 8} more</li>}
              </ul>
            ) : check ? (
              <span>
                Valid dialect · {check.proseLength.toLocaleString()} chars of prose · {check.tableRows} table rows · {check.mediaKeys.length} images
              </span>
            ) : (
              <span>Headings ##–####, **bold**, *italic*, lists, tables, ![alt](media:key), &gt; notes, ---</span>
            )}
          </div>
        </div>
      )}

      <MediaPickerDialog
        open={pickOpen}
        onOpenChange={setPickOpen}
        prefix={mediaPrefix}
        onPick={(m) => insertBlock(`![${m.key.split('/').pop()?.replace(/\.[a-z0-9]+$/i, '') ?? ''}](media:${m.key})`)}
      />
    </div>
  );
}
