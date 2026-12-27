// ── Billing & Payment types — from payment-api-new.md ────────────────

export type PaymentChannelType = "ONLINE_PAYMENT" | "MANUAL_TRANSFER";

export type PaymentStatus =
  | "initiated"
  | "pending"
  | "verification_pending"
  | "review_required"
  | "succeeded"
  | "expired"
  | "failed"
  | "refunded";

export type VerificationMode = "automatic" | "admin_review";

export type SubscriptionPeriod =
  | "1_MONTH"
  | "3_MONTHS"
  | "6_MONTHS"
  | "1_YEAR"
  | "LIFETIME"
  | string;

// ── API response wrapper ──────────────────────────────────────────────

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: {
    code: string;
    message: string;
  };
}

// ── Payment Channel ───────────────────────────────────────────────────

export interface PaymentChannel {
  channel: PaymentChannelType;
  displayName: string;
  available: boolean;
}

// ── Verification Param (form field definition) ────────────────────────

export interface VerificationParam {
  name: string;
  label: string;
  type: "string" | "number" | "date" | "phone" | string;
  required?: boolean;
  example?: string;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
}

// ── Payment Method (manual transfer) ──────────────────────────────────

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

export interface PaymentMethod {
  id: number;
  code: string;
  displayName: string;
  paymentChannel: "MANUAL_TRANSFER";
  displayOrder: number;
  paymentInstructions: string;
  verificationParams: VerificationParam[] | null;
  /** TELEBIRR | CBE | …: which receipt formats to expect (absent on older servers). */
  verificationRail?: string | null;
  /** Where to send the money (absent on older servers). */
  receivingAccounts?: ReceivingAccount[];
  supportsOnlineVerification: boolean;
  supportsManualReview: boolean;
}

// ── Subscription Package ──────────────────────────────────────────────

export interface SubscriptionPackage {
  id: number;
  /** Jurisdiction fields come from the legacy jurisdiction-scoped route; CONTRACT §8 may omit them. */
  jurisdictionId?: number;
  jurisdictionCode?: string;
  jurisdictionName?: string;
  code: string;
  name: string;
  description: string;
  amountMinor: number;
  amountMajor?: number;
  currency: string;
  period: SubscriptionPeriod;
  periodDisplay?: string;
  isActive?: boolean;
  // ── CONTRACT §8 ──
  durationMonths?: number | null;
  /** Length in days for an N_DAY package (then durationMonths is null). */
  durationDays?: number | null;
  isLifetime?: boolean | null;
  badge?: string | null;
  sortOrder?: number | null;
  /** Discounted price (santim) while a sale runs; omitted when no sale is active. */
  salePriceMinor?: number | null;
  /** When the running sale ends; omitted when open-ended or no sale. */
  saleEndsAt?: string | null;
  /** What the buyer pays now (server-computed). */
  payableMinor?: number | null;
  maxDevices?: number | null;
  offlineLeaseDays?: number | null;
  featuresMd?: string | null;
  // ── Legacy sale fields (not applied when charging; ignored by the app) ──
  saleType?: string | null;
  saleValue?: number | null;
  saleExpireAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

// ── Manual Transfer Options Response ──────────────────────────────────

export interface ManualTransferOptions {
  paymentMethods: PaymentMethod[];
  subscriptionPackages: SubscriptionPackage[];
  /** YouTube id of the "how to pay and verify" video (null: none set; absent on older servers). */
  helpVideoId?: string | null;
}

// ── Create Online Payment ─────────────────────────────────────────────

/** CONTRACT §8 online payment methods. */
export type OnlinePaymentMethod = "ARIFPAY_CHECKOUT" | "ARIFPAY_TELEBIRR";

export interface CreatePaymentRequest {
  subscriptionPackageId: number;
  method?: OnlinePaymentMethod;
  /** Payer phone; required for ARIFPAY_TELEBIRR. */
  phone?: string;
  idempotencyKey?: string;
  successUrl?: string;
  cancelUrl?: string;
  callbackUrl?: string;
}

export interface CreatePaymentResponse {
  paymentId: number;
  paymentReference: string;
  status: PaymentStatus;
  paymentChannel: "ONLINE_PAYMENT";
  paymentMethodCode: string;
  amountMinor: number;
  currency: string;
  subscriptionPeriodSnapshot: SubscriptionPeriod;
  durationMonthsSnapshot: number;
  paymentInstructions: string | null;
  /** Absent for ARIFPAY_TELEBIRR (USSD push). */
  checkoutUrl?: string | null;
  method?: OnlinePaymentMethod | string | null;
  message?: string | null;
  gatewayReference?: string | null;
  paymentExpiresAt: string | null;
  verificationParams: VerificationParam[] | null;
}

// ── Submit Manual Transfer Verification ───────────────────────────────

export interface SubmitVerificationRequest {
  subscriptionPackageId: number;
  paymentMethodId: number;
  referenceNumber: string;
  verificationData?: Record<string, string>;
  /** A partner's referral code (the server re-checks it and fixes the discounted price). */
  referralCode?: string;
}

export interface VerificationSubmissionResponse {
  paymentId: number;
  paymentReference: string;
  status: PaymentStatus;
  paymentChannel: "MANUAL_TRANSFER";
  paymentMethodCode: string;
  paymentMethodDisplayName: string;
  amountMinor: number;
  currency: string;
  verificationMode: VerificationMode;
  submittedAt: string;
  message: string;
  failureReason?: string | null;
  /** The learner may ask for a manual check of this refused transfer. */
  canRequestReview?: boolean | null;
}

// ── Payment Detail (GET /payments/{id}) ───────────────────────────────

export interface PaymentDetail {
  id: number;
  paymentReference: string;
  status: PaymentStatus;
  paymentChannel: PaymentChannelType;
  paymentMethodCode: string;
  paymentMethodDisplayName: string;
  amountMinor: number;
  currency: string;
  subscriptionPeriodSnapshot: SubscriptionPeriod;
  durationMonthsSnapshot: number;
  paymentInstructions: string | null;
  checkoutUrl: string | null;
  gatewayReference: string | null;
  providerTransactionId: string | null;
  verificationMode: VerificationMode | null;
  paymentExpiresAt: string | null;
  paidAt: string | null;
  failedAt: string | null;
  refundedAt: string | null;
  createdAt: string;
  updatedAt: string;
  verificationParams: VerificationParam[] | null;
  failureReason: string | null;
  canRequestReview?: boolean | null;
  entitlementId: number | null;
  entitlementStatus: string | null;
  entitlementStartsAt: string | null;
  entitlementExpiresAt: string | null;
}

// ── Entitlement info (derived from succeeded payment) ─────────────────

export interface EntitlementInfo {
  entitlementId: number;
  entitlementStatus: string;
  entitlementStartsAt: string | null;
  entitlementExpiresAt: string | null;
}
