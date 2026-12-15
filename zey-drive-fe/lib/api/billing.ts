import type { AxiosError } from 'axios';
import api from '@/lib/api/client';
import type {
  BillingPackage,
  CreatePaymentBody,
  CreatePaymentResult,
  PaymentPhase,
  PaymentStatusResult,
} from '@/lib/billing/types';

/**
 * Billing API (CONTRACT §8), against the backend /api/v1/billing/* contract.
 * The response envelope is { success, data, error: { code, message } }.
 */

type Envelope<T> = { success?: boolean; data?: T; error?: { code?: string; message?: string }; message?: string };

export class BillingError extends Error {
  constructor(public code: string, message: string) {
    super(message);
    this.name = 'BillingError';
  }
}

function unwrap<T>(body: Envelope<T> | T): T {
  const env = body as Envelope<T>;
  if (env && typeof env === 'object' && 'success' in env) {
    if (env.success === false) {
      throw new BillingError(env.error?.code ?? 'UNKNOWN_ERROR', env.error?.message ?? env.message ?? 'Request failed');
    }
    return env.data as T;
  }
  return body as T;
}

export function billingErrorCode(error: unknown): string {
  if (error instanceof BillingError) return error.code;
  const axiosError = error as AxiosError<Envelope<unknown>>;
  const code = axiosError?.response?.data?.error?.code;
  if (code) return code;
  if (axiosError?.response?.status === 401) return 'NOT_AUTHENTICATED';
  if (axiosError?.code === 'ERR_NETWORK' || !axiosError?.response) return 'NETWORK_ERROR';
  return 'PAYMENT_FAILED';
}

const DEFAULT_JURISDICTION_ID = Number(process.env.NEXT_PUBLIC_DEFAULT_JURISDICTION_ID || 1);

/** Whether "Pay online" works right now (switched on and the gateway has its keys). Needs a signed-in user. */
export async function isOnlinePaymentAvailable(): Promise<boolean> {
  const response = await api.get('/api/v1/billing/channels', { params: { jurisdictionId: DEFAULT_JURISDICTION_ID } });
  const channels = unwrap<{ channel: string; available: boolean }[]>(response.data);
  return channels.some((c) => c.channel === 'ONLINE_PAYMENT' && c.available);
}

// ── Packages ──────────────────────────────────────────────────────────

type RawPackage = Partial<BillingPackage> & {
  id: number;
  code?: string;
  name?: string;
  amountMinor?: number;
  period?: string;
  saleType?: 'FIXED' | 'PERCENTAGE' | 'NONE' | null;
  saleValue?: number | null;
  saleExpireAt?: string | null;
  isActive?: boolean;
};

const LIFETIME_PERIODS = new Set(['LIFETIME', 'lifetime']);
const PERIOD_MONTHS: Record<string, number> = { '1_MONTH': 1, '3_MONTH': 3, '6_MONTH': 6, '1_YEAR': 12, MONTHLY: 1, YEARLY: 12 };

/** Accepts both the v2 package shape and the legacy one (saleType/saleValue). */
export function normalizePackage(raw: RawPackage, index = 0): BillingPackage {
  const amountMinor = Number(raw.amountMinor ?? 0);
  let salePriceMinor = raw.salePriceMinor ?? null;
  let saleEndsAt = raw.saleEndsAt ?? null;

  if (salePriceMinor == null && raw.saleType && raw.saleType !== 'NONE' && raw.saleValue) {
    const notExpired = !raw.saleExpireAt || new Date(raw.saleExpireAt).getTime() > Date.now();
    if (notExpired) {
      salePriceMinor = raw.saleType === 'PERCENTAGE'
        ? Math.round(amountMinor * (1 - Number(raw.saleValue) / 100))
        : Math.max(0, amountMinor - Math.round(Number(raw.saleValue) * 100));
      saleEndsAt = raw.saleExpireAt ?? null;
    }
  }
  if (salePriceMinor != null && salePriceMinor >= amountMinor) salePriceMinor = null;

  const period = raw.period ?? raw.code ?? '';
  const isLifetime = raw.isLifetime ?? LIFETIME_PERIODS.has(period);

  return {
    id: raw.id,
    code: raw.code ?? period,
    name: raw.name ?? period,
    description: raw.description ?? null,
    amountMinor,
    currency: raw.currency ?? 'ETB',
    period,
    durationMonths: raw.durationMonths ?? (isLifetime ? null : PERIOD_MONTHS[period] ?? null),
    isLifetime,
    badge: raw.badge ?? null,
    sortOrder: raw.sortOrder ?? (index + 1) * 10,
    salePriceMinor,
    saleEndsAt,
    maxDevices: raw.maxDevices ?? null,
    offlineLeaseDays: raw.offlineLeaseDays ?? null,
    payableMinor: typeof raw.payableMinor === 'number' ? raw.payableMinor : salePriceMinor ?? amountMinor,
    featuresMd: raw.featuresMd ?? null,
  };
}

/**
 * Active packages sorted by sortOrder. Uses GET /api/v1/subscription-packages?lang= and falls back
 * to the jurisdiction-scoped alias while the backend is being migrated.
 */
export async function fetchPackages(lang: string, jurisdictionId?: number | null): Promise<BillingPackage[]> {
  let raw: RawPackage[] | null = null;
  try {
    const res = await api.get('/api/v1/subscription-packages', { params: { lang } });
    raw = unwrap<RawPackage[]>(res.data);
  } catch (error) {
    const status = (error as AxiosError)?.response?.status;
    if (status && ![404, 405, 400].includes(status)) throw error;
  }
  if (!Array.isArray(raw)) {
    const id = jurisdictionId ?? DEFAULT_JURISDICTION_ID;
    const res = await api.get(`/api/v1/jurisdictions/${id}/subscription-packages`, { params: { lang } });
    raw = unwrap<RawPackage[]>(res.data);
  }
  return (raw ?? [])
    .filter((p) => p.isActive !== false)
    .map(normalizePackage)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.amountMinor - b.amountMinor);
}

// ── Payments ──────────────────────────────────────────────────────────

export async function createPayment(body: CreatePaymentBody): Promise<CreatePaymentResult> {
  const res = await api.post('/api/v1/billing/payments', body);
  return unwrap<CreatePaymentResult>(res.data);
}

const PENDING = new Set(['initiated', 'pending', 'processing', 'verification_pending', 'created']);
const SUCCEEDED = new Set(['succeeded', 'success', 'paid', 'completed']);
const REVIEW = new Set(['review_required']);

export function paymentPhase(status: string | null | undefined): PaymentPhase {
  const s = (status ?? '').toLowerCase();
  if (SUCCEEDED.has(s)) return 'succeeded';
  if (PENDING.has(s)) return 'pending';
  if (REVIEW.has(s)) return 'review';
  return 'failed';
}

type RawPaymentDetail = {
  paymentReference: string;
  status: string;
  amountMinor?: number;
  currency?: string;
  entitlementExpiresAt?: string | null;
  paymentMethodDisplayName?: string | null;
};

/**
 * Payment status by reference. The existing route is /billing/payments/reference/{ref};
 * CONTRACT §8 names /billing/payments/{ref}, so we try that if the first returns 404.
 */
export async function fetchPaymentStatus(reference: string): Promise<PaymentStatusResult> {
  const ref = encodeURIComponent(reference);
  let detail: RawPaymentDetail;
  try {
    const res = await api.get(`/api/v1/billing/payments/reference/${ref}`);
    detail = unwrap<RawPaymentDetail>(res.data);
  } catch (error) {
    const status = (error as AxiosError)?.response?.status;
    if (status !== 404 && status !== 405) throw error;
    const res = await api.get(`/api/v1/billing/payments/${ref}`);
    detail = unwrap<RawPaymentDetail>(res.data);
  }
  return {
    paymentReference: detail.paymentReference ?? reference,
    status: detail.status,
    phase: paymentPhase(detail.status),
    amountMinor: detail.amountMinor,
    currency: detail.currency,
    entitlementExpiresAt: detail.entitlementExpiresAt ?? null,
    paymentMethodDisplayName: detail.paymentMethodDisplayName ?? null,
  };
}
