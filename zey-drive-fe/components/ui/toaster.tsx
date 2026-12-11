'use client';

import { create } from 'zustand';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { cn } from '@/lib/utils';

type ToastKind = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  kind: ToastKind;
  title: string;
  description?: string;
}

interface ToastState {
  items: ToastItem[];
  push: (t: Omit<ToastItem, 'id'>, ms?: number) => void;
  dismiss: (id: number) => void;
}

let seq = 0;

const useToastStore = create<ToastState>((set, get) => ({
  items: [],
  push: (t, ms = 4000) => {
    const id = ++seq;
    set({ items: [...get().items.slice(-4), { ...t, id }] });
    window.setTimeout(() => get().dismiss(id), ms);
  },
  dismiss: (id) => set({ items: get().items.filter((x) => x.id !== id) }),
}));

/** Fire-and-forget toasts: `toast.success('Saved')`, `toast.error('Failed', 'reason')`. */
export const toast = {
  success: (title: string, description?: string) => useToastStore.getState().push({ kind: 'success', title, description }),
  error: (title: string, description?: string) => useToastStore.getState().push({ kind: 'error', title, description }, 7000),
  info: (title: string, description?: string) => useToastStore.getState().push({ kind: 'info', title, description }),
};

const ICONS = { success: CheckCircle2, error: AlertCircle, info: Info } as const;

/** Mount once (the back office layout does). */
export function Toaster() {
  const items = useToastStore((s) => s.items);
  const dismiss = useToastStore((s) => s.dismiss);
  return (
    <div aria-live="polite" className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[min(92vw,380px)] flex-col gap-2">
      {items.map((t) => {
        const Icon = ICONS[t.kind];
        return (
          <div
            key={t.id}
            role={t.kind === 'error' ? 'alert' : 'status'}
            className={cn(
              'pointer-events-auto flex items-start gap-3 rounded-2xl border bg-popover p-3.5 text-sm shadow-raised animate-fade-up',
              t.kind === 'error' ? 'border-destructive/30' : t.kind === 'success' ? 'border-success/30' : 'border-border',
            )}
          >
            <Icon
              className={cn(
                'mt-0.5 size-5 shrink-0',
                t.kind === 'error' ? 'text-destructive' : t.kind === 'success' ? 'text-success' : 'text-primary',
              )}
            />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-popover-foreground">{t.title}</p>
              {t.description && <p className="mt-0.5 break-words text-muted-foreground">{t.description}</p>}
            </div>
            <button onClick={() => dismiss(t.id)} className="rounded-md p-0.5 text-muted-foreground hover:text-foreground" aria-label="Dismiss">
              <X className="size-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
