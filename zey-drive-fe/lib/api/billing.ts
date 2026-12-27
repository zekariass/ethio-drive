import type { AxiosError } from 'axios';
import api from '@/lib/api/client';
import type {
  BillingPackage,
  CreatePaymentBody,
  CreatePaymentResult,
  ManualPaymentMethod,
  ManualVerificationBody,
  ManualVerificationResult,
  PaymentChannels,
  PaymentPhase,
  PaymentStatusResult,
  VerificationParam,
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

/**
 * Which payment modes work right now: "Pay online" (switched on and the gateway has its keys) and
 * "Pay and verify" (direct transfer; needs an active receiving account). Needs a signed-in user.
 */
export async function fetchPaymentChannels(): Promise<PaymentChannels> {
  const response = await api.get('/api/v1/billing/channels', { params: { jurisdictionId: DEFAULT_JURISDICTION_ID } });
  const channels = unwrap<{ channel: string; available: boolean }[]>(response.data) ?? [];
  const on = (name: string) => channels.some((c) => c.channel === name && c.available !== false);
  return { online: on('ONLINE_PAYMENT'), manual: on('MANUAL_TRANSFER') };
}

export async function isOnlinePaymentAvailable(): Promise<boolean> {
  return (await fetchPaymentChannels()).online;
}

// ── Pay and verify ────────────────────────────────────────────────────

/**
 * The server may return verificationParams as a real array, a JSON string, or the raw database
 * wrapper [{type:"jsonb", value:"[...]"}]. Accept all three (same handling as the mobile app).
 */
function parseVerificationParams(value: unknown): VerificationParam[] {
  let params: unknown = value;
  if (Array.isArray(params) && params.length === 1 && params[0] && typeof params[0] === 'object'
      && (params[0] as Record<string, unknown>).type === 'jsonb' && typeof (params[0] as Record<string, unknown>).value === 'string') {
    params = (params[0] as Record<string, unknown>).value;
  }
  if (typeof params === 'string') {
    try { params = JSON.parse(params); } catch { return []; }
  }
  if (!Array.isArray(params)) return [];
  return (params as Record<string, unknown>[]).map((raw, i) => {
    const name = String(raw.name ?? `param_${i}`);
    return {
      name,
      label: String(raw.label ?? name),
      type: String(raw.type ?? 'string'),
      required: Boolean(raw.required),
      example: raw.example != null ? String(raw.example) : undefined,
      minLength: (raw.minLength ?? raw.min_length) as number | undefined,
      maxLength: (raw.maxLength ?? raw.max_length) as number | undefined,
      pattern: raw.pattern != null ? String(raw.pattern) : undefined,
    };
  });
}

function unwrapJsonbString(value: unknown): string | null {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object' && (value as Record<string, unknown>).type === 'jsonb'
      && typeof (value as Record<string, unknown>).value === 'string') {
    return (value as Record<string, unknown>).value as string;
  }
  return null;
}

/**
 * Active direct-transfer methods (CBE, Telebirr…), with their accounts and receipt fields, in display order,
 * and the YouTube id of the "how to pay and verify" video (null when the back office has set none).
 */
export async function fetchManualOptions(): Promise<{ methods: ManualPaymentMethod[]; helpVideoId: string | null }> {
  const res = await api.get('/api/v1/billing/manual-transfer/options', { params: { jurisdictionId: DEFAULT_JURISDICTION_ID } });
  const data = unwrap<{ paymentMethods?: Record<string, unknown>[]; helpVideoId?: string | null }>(res.data);
  const methods = (data?.paymentMethods ?? [])
    .map((m) => ({
      id: Number(m.id),
      code: String(m.code ?? ''),
      displayName: String(m.displayName ?? m.code ?? ''),
      displayOrder: Number(m.displayOrder ?? 0),
      paymentInstructions: unwrapJsonbString(m.paymentInstructions),
      verificationParams: parseVerificationParams(m.verificationParams),
      verificationRail: typeof m.verificationRail === 'string' ? m.verificationRail : null,
      receivingAccounts: Array.isArray(m.receivingAccounts) ? (m.receivingAccounts as ManualPaymentMethod['receivingAccounts']) : [],
    }))
    .sort((a, b) => a.displayOrder - b.displayOrder);
  const videoId = data?.helpVideoId ?? '';
  return { methods, helpVideoId: /^[A-Za-z0-9_-]{11}$/.test(videoId) ? videoId : null };
}

/** Send the receipt details for checking. Creates the payment and asks Veritas in one call. */
export async function submitManualVerification(body: ManualVerificationBody): Promise<ManualVerificationResult> {
  const res = await api.post('/api/v1/billing/payments/verify', body);
  return unwrap<ManualVerificationResult>(res.data);
}

/** "Ask us to check": sends the buyer's own refused transfer to the admin review list. */
export async function requestPaymentReview(reference: string, note?: string): Promise<ManualVerificationResult> {
  const res = await api.post(`/api/v1/billing/payments/${encodeURIComponent(reference)}/review-request`, { note: note?.trim() || undefined });
  return unwrap<ManualVerificationResult>(res.data);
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

/** N for an N_DAY period (7_DAY → 7), else null. */
const dayCount = (period: string): number | null => {
  const m = /^(\d+)_DAY$/i.exec(period);
  return m ? Number(m[1]) : null;
};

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
    durationMonths: raw.durationMonths ?? (isLifetime || dayCount(period) ? null : PERIOD_MONTHS[period] ?? null),
    durationDays: raw.durationDays ?? (isLifetime ? null : dayCount(period)),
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
  canRequestReview?: boolean | null;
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
    canRequestReview: !!detail.canRequestReview,
  };
}
