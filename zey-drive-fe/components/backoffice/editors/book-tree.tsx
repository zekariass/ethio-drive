'use client';

import * as React from 'react';
import { BookOpen, ChevronDown, ChevronRight, Lock, Plus, Search, Unlock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import type { BookAdmin, SectionAdmin } from '@/lib/admin/types';
import { AInput, Toggle, am } from '@/components/backoffice/kit';

export type Selection = { kind: 'book'; id: number } | { kind: 'section'; id: number } | null;

interface Props {
  books: BookAdmin[];
  selection: Selection;
  onSelect: (s: Selection) => void;
  onNewChapter: () => void;
  onNewSection: (bookId?: number) => void;
  /** Chapters and sections are created by an admin only; content staff get no create buttons. */
  canCreate?: boolean;
}

/** Chapters → sections tree with search, free/paid indicators and question counts. */
export function BookTree({ books, selection, onSelect, onNewChapter, onNewSection, canCreate = true }: Props) {
  const [q, setQ] = React.useState('');
  const [showInactive, setShowInactive] = React.useState(false);
  const [open, setOpen] = React.useState<Set<number>>(() => new Set());

  // Expand the chapter that holds the current selection.
  const selectedBookId = React.useMemo(() => {
    if (!selection) return null;
    if (selection.kind === 'book') return selection.id;
    const has = (nodes: SectionAdmin[] | undefined): boolean => !!nodes?.some((n) => n.id === selection.id || has(n.children));
    return books.find((b) => has(b.sections))?.id ?? null;
  }, [books, selection]);
  const expanded = (id: number) => open.has(id) || id === selectedBookId;
  const toggle = (id: number) =>
    setOpen((s) => {
      const n = new Set(s);
      if (expanded(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const needle = q.trim().toLowerCase();
  const matches = (s: SectionAdmin) => s.number.startsWith(needle) || am(s.title).toLowerCase().includes(needle);
  const visible = (s: SectionAdmin): boolean => (showInactive || s.active !== false) && (!needle || matches(s) || !!s.children?.some(visible));

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="space-y-2 border-b border-border p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-subtle-foreground" />
          <AInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find section (1.1.2 or title)" className="ps-8" aria-label="Find section" />
        </div>
        <div className="flex items-center justify-between gap-2">
          <Toggle checked={showInactive} onChange={setShowInactive} label={<span className="text-xs">Show inactive</span>} />
          {canCreate && (
            <div className="flex gap-1">
              <Button size="sm" variant="ghost" onClick={onNewChapter} title="New chapter"><Plus /> Chapter</Button>
              <Button size="sm" variant="ghost" onClick={() => onNewSection(selectedBookId ?? undefined)} title="New section"><Plus /> Section</Button>
            </div>
          )}
        </div>
      </div>
      <nav className="min-h-0 flex-1 overflow-y-auto p-2" aria-label="Book">
        {books
          .filter((b) => showInactive || b.active !== false)
          .filter((b) => !needle || b.number === needle || am(b.title).toLowerCase().includes(needle) || b.sections?.some(visible))
          .map((b) => {
            const isOpen = expanded(b.id) || !!needle;
            const active = selection?.kind === 'book' && selection.id === b.id;
            return (
              <div key={b.id} className="mb-0.5">
                <div className={cn('group flex items-center rounded-lg', active ? 'bg-primary-soft' : 'hover:bg-accent', b.active === false && 'opacity-60')}>
                  <button type="button" onClick={() => toggle(b.id)} className="p-1.5 text-muted-foreground" aria-label={isOpen ? 'Collapse' : 'Expand'} aria-expanded={isOpen}>
                    {isOpen ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                  </button>
                  <button type="button" onClick={() => onSelect({ kind: 'book', id: b.id })} className="flex min-w-0 flex-1 items-center gap-2 py-1.5 pe-2 text-start">
                    <BookOpen className={cn('size-4 shrink-0', active ? 'text-primary' : 'text-muted-foreground')} />
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                      <span className="tabular-nums">{b.number}.</span> {am(b.title)}
                    </span>
                    {b.isFree ? (
                      <span className="rounded-full bg-success-soft px-1.5 text-[10px] font-bold text-success-soft-foreground">FREE</span>
                    ) : (
                      <Lock className="size-3.5 shrink-0 text-subtle-foreground" aria-label="Paid" />
                    )}
                  </button>
                </div>
                {isOpen && (
                  <div className="ms-3 border-s border-border ps-1">
                    {(b.sections ?? []).filter(visible).map((s) => (
                      <SectionNode key={s.id} node={s} depth={0} selection={selection} onSelect={onSelect} visible={visible} />
                    ))}
                    {canCreate && (b.sections ?? []).filter(visible).length === 0 && (
                      <button type="button" onClick={() => onNewSection(b.id)} className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-muted-foreground hover:bg-accent hover:text-foreground">
                        <Plus className="size-3.5" /> Add the first section
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
      </nav>
    </div>
  );
}

function SectionNode({
  node,
  depth,
  selection,
  onSelect,
  visible,
}: {
  node: SectionAdmin;
  depth: number;
  selection: Selection;
  onSelect: (s: Selection) => void;
  visible: (s: SectionAdmin) => boolean;
}) {
  const active = selection?.kind === 'section' && selection.id === node.id;
  const inherits = node.isFree === null || node.isFree === undefined;
  const ref = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: 'nearest' });
  }, [active]);
  return (
    <>
      <button
        ref={ref}
        type="button"
        onClick={() => onSelect({ kind: 'section', id: node.id })}
        aria-current={active ? 'true' : undefined}
        className={cn(
          'flex w-full items-center gap-2 rounded-lg py-1.5 pe-2 text-start text-sm transition-colors',
          active ? 'bg-primary-soft text-primary-soft-foreground' : 'hover:bg-accent',
          node.active === false && 'opacity-50 line-through decoration-muted-foreground/50',
        )}
        style={{ paddingInlineStart: 8 + depth * 14 }}
      >
        <span className={cn('shrink-0 font-semibold tabular-nums', active ? 'text-primary' : 'text-muted-foreground')}>{node.number}</span>
        <span className="min-w-0 flex-1 truncate">{am(node.title)}</span>
        {!!node.questionCount && (
          <span className="rounded-full bg-muted px-1.5 text-[10px] font-semibold tabular-nums text-muted-foreground" title={`${node.questionCount} questions`}>
            {node.questionCount}
          </span>
        )}
        <span title={`${node.effectiveFree ? 'Free' : 'Paid'}${inherits ? ' (inherited from the chapter)' : ' (set on this section)'}`}>
          {node.effectiveFree ? (
            <Unlock className={cn('size-3.5', inherits ? 'text-success/60' : 'text-success')} />
          ) : (
            <Lock className={cn('size-3.5', inherits ? 'text-subtle-foreground/70' : 'text-foreground')} />
          )}
        </span>
      </button>
      {(node.children ?? []).filter(visible).map((c) => (
        <SectionNode key={c.id} node={c} depth={depth + 1} selection={selection} onSelect={onSelect} visible={visible} />
      ))}
    </>
  );
}
