/**
 * Helpers for the back office ops screens (dashboard, mock tests, billing, users, settings).
 * Works around a few backend list endpoints that ignore filters (see W-2 handoff).
 */
import { adminApi } from './api';
import type { Paged, PaymentAdmin, UserListItem } from './types';

/** Every payment status the backend writes. */
export const PAYMENT_STATUSES = [
  'verification_pending',
  'review_required',
  'initiated',
  'pending',
  'succeeded',
  'failed',
  'expired',
  'refunded',
] as const;

/**
 * `GET /admin/billing/payments` filters on the given statuses (comma-separated; none → the two review statuses),
 * so "all" is a merge of one request per status, newest first.
 */
export async function paymentsAllStatuses(opts: { userId?: string; size?: number } = {}): Promise<PaymentAdmin[]> {
  const size = opts.size ?? 50;
  const pages = await Promise.all(
    PAYMENT_STATUSES.map((status) => adminApi.payments({ status, userId: opts.userId, page: 0, size }).catch(() => null)),
  );
  return pages
    .flatMap((p) => p?.items ?? [])
    .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
}

/**
 * `GET /admin/users` ignores role/status/search, so with any filter we load a large page and filter here.
 */
export async function searchUsers(f: { search?: string; role?: string; status?: string; page: number; size: number }): Promise<Paged<UserListItem> & { clientFiltered: boolean }> {
  const filtered = !!(f.search?.trim() || f.role || f.status);
  if (!filtered) return { ...(await adminApi.users({ page: f.page, size: f.size })), clientFiltered: false };
  const all = await adminApi.users({ page: 0, size: 1000 });
  const q = f.search?.trim().toLowerCase() ?? '';
  const items = all.items.filter(
    (u) =>
      (!q || phoneMatches(u.phoneNumber, q) || u.email?.toLowerCase().includes(q) || (u.fullName ?? '').toLowerCase().includes(q) || u.id.includes(q)) &&
      (!f.role || (u.role ?? '').toLowerCase() === f.role) &&
      (!f.status || (f.status === 'active' ? u.isActive !== false : u.isActive === false)),
  );
  const totalPages = Math.max(1, Math.ceil(items.length / f.size));
  return {
    items: items.slice(f.page * f.size, f.page * f.size + f.size),
    page: f.page,
    size: f.size,
    totalElements: items.length,
    totalPages,
    clientFiltered: true,
  };
}

// ------------------------------------------------------------------ mock quota preview (CONTRACT §5)

export interface QuotaTopic {
  id: number;
  sort: number;
  /** Questions available in the bank (approximation from the admin topic tree). */
  available: number;
}

export interface QuotaRow {
  id: number;
  weight: number;
  exact: number;
  quota: number;
  capped: boolean;
}

/**
 * Port of the quota part of the mock draw (CONTRACT §5 + M-2 details):
 * floor → remainder by largest fraction (ties by topic order) → cap at available → shortfall round-robin
 * over weighted topics (remainder order) then weight-0 topics (topic order).
 * Empty weights → weight = available count.
 */
export function computeQuotas(total: number, topics: QuotaTopic[], weights: Record<string, number>): { rows: QuotaRow[]; drawn: number; automatic: boolean } {
  const ordered = [...topics].sort((a, b) => a.sort - b.sort || a.id - b.id);
  const automatic = Object.keys(weights).length === 0;
  const w = ordered.map((t) => {
    const raw = automatic ? t.available : Number(weights[String(t.id)] ?? 0);
    return raw > 0 ? raw : 0;
  });
  const sum = w.reduce((a, b) => a + b, 0);
  const rows: QuotaRow[] = ordered.map((t, i) => {
    const exact = sum > 0 ? (total * w[i]) / sum : 0;
    return { id: t.id, weight: w[i], exact, quota: Math.floor(exact), capped: false };
  });
  if (sum <= 0) return { rows, drawn: 0, automatic };

  // remainder: one extra per topic by largest fractional part, ties by topic order
  let remainder = total - rows.reduce((a, r) => a + r.quota, 0);
  const remainderOrder = rows
    .map((r, i) => ({ i, frac: r.exact - Math.floor(r.exact) }))
    .filter((x) => rows[x.i].weight > 0)
    .sort((a, b) => b.frac - a.frac || a.i - b.i)
    .map((x) => x.i);
  for (const i of remainderOrder) {
    if (remainder <= 0) break;
    rows[i].quota += 1;
    remainder -= 1;
  }

  // cap at available, then hand out the shortfall one at a time
  let shortfall = 0;
  rows.forEach((r, i) => {
    const avail = ordered[i].available;
    if (r.quota > avail) {
      shortfall += r.quota - avail;
      r.quota = avail;
      r.capped = true;
    }
  });
  const zeroOrder = rows.map((_, i) => i).filter((i) => rows[i].weight <= 0);
  const fillOrder = [...remainderOrder, ...zeroOrder];
  let progress = true;
  while (shortfall > 0 && progress) {
    progress = false;
    for (const i of fillOrder) {
      if (shortfall <= 0) break;
      if (rows[i].quota < ordered[i].available) {
        rows[i].quota += 1;
        shortfall -= 1;
        progress = true;
      }
    }
  }
  return { rows, drawn: rows.reduce((a, r) => a + r.quota, 0), automatic };
}

/** Days ago as YYYY-MM-DD (local date). */
export function isoDay(daysAgo = 0): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** `<input type="datetime-local">` value ↔ ISO instant. */
export function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function fromLocalInput(v: string): string | null {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function fmtDuration(sec: number | null | undefined): string {
  if (sec == null) return '—';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Phones are stored as 2519…; staff may type 09…, +251 9… or at least 3 digits of the number. */
export function phoneMatches(phone: string | null | undefined, query: string): boolean {
  const digits = query.replace(/[\s+()-]/g, '').replace(/^0/, '');
  return !!phone && /^\d{3,}$/.test(digits) && phone.includes(digits);
}

/** Stored as 251912345678, shown as +251 912 345 678. Null when there is no number. */
export function formatPhone(p: string | null | undefined): string | null {
  if (!p) return null;
  const m = /^\+?251(\d{3})(\d{3})(\d{3})$/.exec(p);
  return m ? `+251 ${m[1]} ${m[2]} ${m[3]}` : p;
}
