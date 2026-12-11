'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

/** Dense data table primitives for the ops screens. */
export function DTable({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('overflow-x-auto rounded-xl border border-border', className)}>
      <table className="w-full border-collapse text-sm">{children}</table>
    </div>
  );
}

export function DHead({ children }: { children: React.ReactNode }) {
  return (
    <thead className="bg-muted/60 text-left text-xs font-semibold text-muted-foreground">
      <tr>{children}</tr>
    </thead>
  );
}

export function Th({ children, className, align }: { children?: React.ReactNode; className?: string; align?: 'right' | 'center' }) {
  return <th className={cn('whitespace-nowrap px-3 py-2 font-semibold', align === 'right' && 'text-right', align === 'center' && 'text-center', className)}>{children}</th>;
}

export function Td({ children, className, align, colSpan }: { children?: React.ReactNode; className?: string; align?: 'right' | 'center'; colSpan?: number }) {
  return (
    <td colSpan={colSpan} className={cn('px-3 py-2 align-middle', align === 'right' && 'text-right tabular-nums', align === 'center' && 'text-center', className)}>
      {children}
    </td>
  );
}

/** A clickable, keyboard-reachable row. */
export function Tr({ children, onClick, className, selected }: { children: React.ReactNode; onClick?: () => void; className?: string; selected?: boolean }) {
  return (
    <tr
      onClick={onClick}
      onKeyDown={onClick ? (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onClick()) : undefined}
      tabIndex={onClick ? 0 : undefined}
      className={cn(
        'border-t border-border transition-colors',
        onClick && 'cursor-pointer hover:bg-accent focus-visible:bg-accent focus-visible:outline-none',
        selected && 'bg-primary-soft/50',
        className,
      )}
    >
      {children}
    </tr>
  );
}

/** Horizontal filter chips (single select). */
export function FilterChips<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; count?: number }[] }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors',
            value === o.value ? 'border-primary bg-primary-soft text-primary-soft-foreground' : 'border-border bg-card text-muted-foreground hover:text-foreground',
          )}
        >
          {o.label}
          {o.count !== undefined && <span className="rounded-full bg-background/70 px-1.5 tabular-nums">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** Label/value grid for detail panels. */
export function KV({ items }: { items: [React.ReactNode, React.ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[minmax(8rem,auto)_1fr] gap-x-4 gap-y-1.5 text-sm">
      {items.map(([k, v], i) => (
        <React.Fragment key={i}>
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="min-w-0 break-words">{v ?? '—'}</dd>
        </React.Fragment>
      ))}
    </dl>
  );
}
