/** Billing types (CONTRACT §8). Amounts are ETB in santim (`amountMinor`). */

export type PaymentMethodCode = 'ARIFPAY_TELEBIRR' | 'ARIFPAY_CHECKOUT';

export interface BillingPackage {
  id: number;
  code: string;
  name: string;
  description: string | null;
  amountMinor: number;
  currency: string;
  period: string;
  durationMonths: number | null;
  isLifetime: boolean;
  badge: string | null;
  sortOrder: number;
  salePriceMinor: number | null;
  saleEndsAt: string | null;
  maxDevices: number | null;
  offlineLeaseDays: number | null;
  /** What is charged now (sale applied). Show this. */
  payableMinor: number;
  /** Optional feature list in the restricted Markdown dialect. */
  featuresMd: string | null;
}

export interface CreatePaymentBody {
  subscriptionPackageId: number;
  method: PaymentMethodCode;
  phone?: string;
  idempotencyKey?: string;
  successUrl?: string;
  cancelUrl?: string;
}

export interface CreatePaymentResult {
  paymentId?: number;
  paymentReference: string;
  status: string;
  checkoutUrl?: string | null;
}

/** Normalised payment state used by the UI. */
export type PaymentPhase = 'pending' | 'succeeded' | 'failed' | 'review';

export interface PaymentStatusResult {
  paymentReference: string;
  status: string;
  phase: PaymentPhase;
  amountMinor?: number;
  currency?: string;
  entitlementExpiresAt?: string | null;
  paymentMethodDisplayName?: string | null;
}
