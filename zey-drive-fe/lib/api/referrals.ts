import api from '@/lib/api/client';

/**
 * Referral codes (CONTRACT §8, Referrals): approved partners (instructors, schools, influencers…) share a code;
 * a learner's first paid purchase with it gets the partner's discount, and the partner earns a commission.
 */

type Envelope<T> = { success?: boolean; data?: T };
const unwrap = <T,>(body: Envelope<T> | T): T =>
  body && typeof body === 'object' && 'success' in (body as object) ? ((body as Envelope<T>).data as T) : (body as T);

export type ReferralReason = 'NOT_FOUND' | 'NOT_APPROVED' | 'OWN_CODE' | 'NOT_FIRST_PURCHASE';
export type PartnerType = 'instructor' | 'school' | 'influencer' | 'other';
export type PartnerStatus = 'pending' | 'approved' | 'suspended' | 'rejected';

export interface ReferralCodeInfo {
  code: string | null;
  valid: boolean;
  displayName?: string | null;
  discountPercent?: number | null;
}

export interface ReferralQuote {
  code: string | null;
  valid: boolean;
  reason?: ReferralReason | null;
  partnerName?: string | null;
  discountPercent?: number | null;
  /** Today's price without the code (a sale included). */
  listMinor: number;
  /** What the learner pays with the code (equals listMinor when not valid). */
  payableMinor: number;
  discountMinor: number;
  currency?: string;
}

export interface PartnerSelf {
  id: number;
  code: string;
  displayName: string;
  partnerType: PartnerType;
  status: PartnerStatus;
  commissionPercent: number;
  discountPercent: number;
  phone?: string | null;
  email?: string | null;
  socialLink?: string | null;
  payoutDetails?: string | null;
  applicationNote?: string | null;
  createdAt: string;
  approvedAt?: string | null;
}

export interface PartnerStats {
  students: number;
  owedMinor: number;
  paidMinor: number;
  owedCount: number;
  paidCount: number;
}

export interface PartnerCommission {
  id: number;
  baseAmountMinor: number;
  commissionPercent: number;
  commissionMinor: number;
  status: 'owed' | 'paid' | 'cancelled';
  payoutReference?: string | null;
  createdAt: string;
  paidAt?: string | null;
}

export interface PartnerMe {
  partner: PartnerSelf | null;
  stats: PartnerStats | null;
  commissions: PartnerCommission[];
}

export interface PartnerApplication {
  displayName: string;
  partnerType: PartnerType;
  phone: string;
  email?: string;
  socialLink?: string;
  note?: string;
  preferredCode?: string;
  payoutDetails?: string;
}

export interface PartnerSelfUpdate {
  phone?: string;
  email?: string;
  socialLink?: string;
  payoutDetails?: string;
}

/** A code as the server stores it: capitals and digits only. */
export const normaliseCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Public: whether a code works (no sign-in needed). */
export async function fetchReferralCode(code: string): Promise<ReferralCodeInfo> {
  const res = await api.get(`/api/v1/referrals/codes/${encodeURIComponent(normaliseCode(code))}`);
  return unwrap<ReferralCodeInfo>(res.data);
}

/** The price this learner pays for a package with a code. */
export async function fetchReferralQuote(code: string, packageId: number): Promise<ReferralQuote> {
  const res = await api.get('/api/v1/referrals/quote', { params: { code: normaliseCode(code), packageId } });
  return unwrap<ReferralQuote>(res.data);
}

export async function fetchMyPartner(): Promise<PartnerMe> {
  const res = await api.get('/api/v1/referrals/me');
  return unwrap<PartnerMe>(res.data);
}

export async function applyAsPartner(body: PartnerApplication): Promise<PartnerMe> {
  const res = await api.post('/api/v1/referrals/apply', body);
  return unwrap<PartnerMe>(res.data);
}

export async function updateMyPartner(body: PartnerSelfUpdate): Promise<PartnerMe> {
  const res = await api.put('/api/v1/referrals/me', body);
  return unwrap<PartnerMe>(res.data);
}

// ── The code a visitor arrived with (zeydrive.com/r/CODE), kept for checkout ──

const STORED_KEY = 'zd:referralCode';
const KEEP_DAYS = 30;

export function rememberReferralCode(code: string) {
  const c = normaliseCode(code);
  if (!c) return;
  try { localStorage.setItem(STORED_KEY, JSON.stringify({ code: c, at: Date.now() })); } catch { /* private mode */ }
}

export function storedReferralCode(): string | null {
  try {
    const raw = localStorage.getItem(STORED_KEY);
    if (!raw) return null;
    const { code, at } = JSON.parse(raw) as { code?: string; at?: number };
    if (!code || !at || Date.now() - at > KEEP_DAYS * 86_400_000) {
      localStorage.removeItem(STORED_KEY);
      return null;
    }
    return code;
  } catch {
    return null;
  }
}

export function forgetReferralCode() {
  try { localStorage.removeItem(STORED_KEY); } catch { /* ignore */ }
}

/** The reason a checkout was refused with REFERRAL_CODE_INVALID (error.details), if any. */
export function referralRefusalReason(error: unknown): ReferralReason | null {
  const e = (error as { response?: { data?: { error?: { code?: string; details?: unknown } } } })?.response?.data?.error;
  if (e?.code !== 'REFERRAL_CODE_INVALID') return null;
  return typeof e.details === 'string' ? (e.details as ReferralReason) : 'NOT_FOUND';
}
