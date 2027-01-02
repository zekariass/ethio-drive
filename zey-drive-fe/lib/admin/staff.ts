'use client';

/**
 * Who does what in the back office, and the admin review queue.
 *
 * - ADMIN does everything.
 * - All three log issues; ADMIN and CO_OWNER triage them.
 * - DATA_ENTRY writes questions (draft → in review; an admin approves), edits the wording and pictures of existing
 *   book sections and signs (live at once, an admin checks them afterwards) and uploads new pictures.
 * - CO_OWNER is DATA_ENTRY plus: new signs (hidden until an admin approves them), revenue totals, approve or reject waiting payments (not their own, never another
 *   amount), payment methods (read only), support messages and referrals.
 * The backend enforces these rules (403 with a readable message); the UI only hides what would be refused.
 */
import * as React from 'react';
import { useAuthStore } from '@/lib/store';
import { adminApi } from './api';
import type { ContentChange, ReviewSummary } from './types';

export function useStaffRole() {
  const role = useAuthStore((s) => s.user?.role?.toLowerCase());
  const isCoOwner = role === 'co_owner';
  // isDataEntry = content staff limits apply, which includes co-owners.
  return { role, isAdmin: role === 'admin', isDataEntry: role === 'data_entry' || isCoOwner, isCoOwner };
}

/** Fired on `window` after an approve / send back / mark checked, so the nav badge refreshes at once. */
export const REVIEW_CHANGED_EVENT = 'zd:review-changed';

export function notifyReviewChanged() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(REVIEW_CHANGED_EVENT));
}

/**
 * What waits for an admin. Loads on mount, every 60 seconds, when the window gets focus and on
 * {@link REVIEW_CHANGED_EVENT}. Returns null while loading, on error, or when `enabled` is false (non-admins).
 */
export function useReviewSummary(enabled: boolean): ReviewSummary | null {
  const [summary, setSummary] = React.useState<ReviewSummary | null>(null);
  React.useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const load = () => {
      adminApi
        .reviewSummary()
        .then((s) => !cancelled && setSummary(s))
        .catch(() => undefined);
    };
    load();
    const timer = window.setInterval(load, 60_000);
    window.addEventListener('focus', load);
    window.addEventListener(REVIEW_CHANGED_EVENT, load);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener('focus', load);
      window.removeEventListener(REVIEW_CHANGED_EVENT, load);
    };
  }, [enabled]);
  return enabled ? summary : null;
}

/** Issues nobody has picked up yet, for the menu badge. Refreshes like the review summary. */
export function useNewIssueCount(enabled: boolean): number {
  const [count, setCount] = React.useState(0);
  React.useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const load = () => {
      adminApi
        .issues({ status: 'NEW', size: 1 })
        .then((p) => !cancelled && setCount(p.totalElements))
        .catch(() => undefined);
    };
    load();
    const timer = window.setInterval(load, 60_000);
    window.addEventListener('focus', load);
    window.addEventListener(ISSUES_CHANGED_EVENT, load);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener('focus', load);
      window.removeEventListener(ISSUES_CHANGED_EVENT, load);
    };
  }, [enabled]);
  return enabled ? count : 0;
}

/** Fired on `window` after an issue is logged or changed. */
export const ISSUES_CHANGED_EVENT = 'zd:issues-changed';

export function notifyIssuesChanged() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(ISSUES_CHANGED_EVENT));
}

export const CHANGE_ENTITY_LABEL: Record<string, string> = {
  question: 'Question',
  section: 'Book section',
  sign: 'Sign',
  topic: 'Topic',
  book: 'Chapter',
  sign_category: 'Sign category',
  media: 'Media',
  import: 'Import',
  release: 'Release',
};

export const CHANGE_ACTION_LABEL: Record<string, string> = {
  create: 'Created',
  update: 'Edited',
  deactivate: 'Switched off',
  submit: 'Submitted for review',
  approve: 'Approved',
  return: 'Sent back',
  unpublish: 'Unpublished',
  publish: 'Published',
  status: 'Status changed',
  upload: 'Uploaded',
  replace: 'Replaced',
  import: 'Imported',
  release: 'Released',
};

export const actionLabel = (a: string) => CHANGE_ACTION_LABEL[a] ?? a;
export const entityLabel = (t: string) => CHANGE_ENTITY_LABEL[t] ?? t;
export const roleLabel = (r: string | null | undefined) => (r ? r.toLowerCase().replace(/_/g, ' ') : '');

/** The editor of a logged item, when there is one. */
export function changeHref(c: ContentChange): string | null {
  if (c.entityId == null) return null;
  switch (c.entityType) {
    case 'question':
      return `/backoffice/content/questions/${c.entityId}`;
    case 'section':
      return `/backoffice/content/book?section=${c.entityId}`;
    case 'book':
      return `/backoffice/content/book?book=${c.entityId}`;
    case 'topic':
      return `/backoffice/content/topics?id=${c.entityId}`;
    case 'sign':
      return `/backoffice/content/signs?sign=${c.entityId}`;
    default:
      return null;
  }
}

/** The note kept with a status change ("in_review → draft — note"), if any. */
export function changeNote(c: ContentChange): string | null {
  const s = c.summary ?? '';
  const i = s.indexOf(' — ');
  return i >= 0 ? s.slice(i + 3).trim() || null : null;
}
