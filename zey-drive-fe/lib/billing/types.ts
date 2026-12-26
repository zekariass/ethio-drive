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
  /** Length in days for an N_DAY package (then durationMonths is null). */
  durationDays: number | null;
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
  /** A partner's referral code (the server re-checks it and fixes the discounted price). */
  referralCode?: string;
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
  canRequestReview?: boolean;
}

// ── Pay and verify (direct transfer + receipt check) ──────────────────

/** Which payment modes the server offers right now (GET /billing/channels). */
export interface PaymentChannels {
  online: boolean;
  manual: boolean;
}

/** One receipt field the verifier needs for a method (the first is the receipt reference). */
export interface VerificationParam {
  name: string;
  label: string;
  type: string;
  required: boolean;
  example?: string;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
}

/** An account to pay into. Fields the admin hid are absent. */
export interface ReceivingAccount {
  id: number;
  label?: string;
  bankName?: string;
  accountHolderName?: string;
  accountNumber?: string;
  phoneNumber?: string;
  note?: string;
}

export interface ManualPaymentMethod {
  id: number;
  code: string;
  displayName: string;
  displayOrder: number;
  /** Admin-written HTML. Always sanitise before rendering. */
  paymentInstructions: string | null;
  verificationParams: VerificationParam[];
  /** TELEBIRR | CBE | …: which receipt formats to expect (null on older servers). */
  verificationRail: string | null;
  receivingAccounts: ReceivingAccount[];
}

export interface ManualVerificationBody {
  subscriptionPackageId: number;
  paymentMethodId: number;
  /** The first verification field (receipt reference). */
  referenceNumber: string;
  /** The other fields, by name. */
  verificationData?: Record<string, string>;
  /** A partner's referral code (the server re-checks it and fixes the discounted price). */
  referralCode?: string;
}

export interface ManualVerificationResult {
  paymentId?: number;
  paymentReference: string;
  status: string;
  message?: string | null;
  /** Machine code such as amount_mismatch or receipt_not_found. */
  failureReason?: string | null;
  /** The buyer may ask for a manual check of this refused transfer. */
  canRequestReview?: boolean | null;
}
