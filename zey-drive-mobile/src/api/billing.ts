import { apiClient } from "./client";
import type { AxiosResponse } from "axios";
import type {
  ApiResponse,
  PaymentChannel,
  SubscriptionPackage,
  ManualTransferOptions,
  PaymentMethod,
  CreatePaymentRequest,
  CreatePaymentResponse,
  SubmitVerificationRequest,
  VerificationSubmissionResponse,
  PaymentDetail,
} from "@/types/billing";

// ── Normalize verificationParams (API may return snake_case keys or JSON string) ──

function normalizeVerificationParam(
  raw: Record<string, unknown>,
  index: number,
): import("@/types/billing").VerificationParam {
  const name = (raw.name as string) || `param_${index}`;
  const label = (raw.label as string) || name;
  return {
    name,
    label,
    type: (raw.type as string) || "string",
    required: (raw.required as boolean) ?? false,
    example: raw.example as string | undefined,
    minLength: ((raw.minLength ?? raw.min_length) as number | undefined),
    maxLength: ((raw.maxLength ?? raw.max_length) as number | undefined),
    pattern: raw.pattern as string | undefined,
  };
}

function parseVerificationParams(
  value: unknown,
): import("@/types/billing").VerificationParam[] | null {
  let params: unknown = value;

  // Hibernate JSONB column wrapper: [{type:"jsonb", value:"[...]", null:false}]
  // The backend returns the raw PostgreSQL jsonb type descriptor instead of the parsed value
  if (
    Array.isArray(params) &&
    params.length === 1 &&
    typeof params[0] === "object" &&
    params[0] !== null &&
    (params[0] as Record<string, unknown>).type === "jsonb" &&
    typeof (params[0] as Record<string, unknown>).value === "string"
  ) {
    params = (params[0] as Record<string, unknown>).value;
  }

  // Parse JSON string if the backend returned it as text
  if (typeof params === "string") {
    try {
      params = JSON.parse(params);
    } catch {
      console.warn("[billing] Failed to parse verificationParams JSON:", value);
      return null;
    }
  }

  if (!Array.isArray(params)) {
    if (params !== null && params !== undefined) {
      console.warn("[billing] verificationParams unexpected type:", typeof params, params);
    }
    return null;
  }

  return (params as Array<Record<string, unknown>>).map((p, i) =>
    normalizeVerificationParam(p, i),
  );
}

function unwrapJsonbString(value: unknown): string | null {
  if (typeof value === "string") return value;
  // Hibernate JSONB wrapper: {type:"jsonb", value:"...", null:false}
  if (
    typeof value === "object" &&
    value !== null &&
    (value as Record<string, unknown>).type === "jsonb" &&
    typeof (value as Record<string, unknown>).value === "string"
  ) {
    return (value as Record<string, unknown>).value as string;
  }
  return null;
}

function normalizePaymentMethod(method: PaymentMethod): PaymentMethod {
  return {
    ...method,
    paymentInstructions: unwrapJsonbString(method.paymentInstructions) ?? method.paymentInstructions,
    verificationParams: parseVerificationParams(method.verificationParams),
  };
}

function normalizePaymentDetail(detail: PaymentDetail): PaymentDetail {
  return {
    ...detail,
    verificationParams: parseVerificationParams(detail.verificationParams),
  };
}

// ── Helper: unwrap ApiResponse ────────────────────────────────────────

function unwrap<T>(response: AxiosResponse<ApiResponse<T>>): T | null {
  const body = response.data;
  if (!body.success) {
    throw new BillingApiError(
      body.error?.code ?? "UNKNOWN_ERROR",
      body.error?.message ?? body.message ?? "Request failed",
    );
  }
  return (body.data ?? null) as T | null;
}

// ── Billing API Error ─────────────────────────────────────────────────

export class BillingApiError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "BillingApiError";
    this.code = code;
  }
}

// ── 1. Get Payment Channels ───────────────────────────────────────────

export async function fetchPaymentChannels(
  jurisdictionId: number,
): Promise<PaymentChannel[] | null> {
  const response = await apiClient.get<ApiResponse<PaymentChannel[]>>(
    "/v1/billing/channels",
    { params: { jurisdictionId } },
  );
  return unwrap(response);
}

// ── 2. Get Manual Transfer Options ────────────────────────────────────

export async function fetchManualTransferOptions(
  jurisdictionId: number,
): Promise<ManualTransferOptions | null> {
  const response = await apiClient.get<ApiResponse<ManualTransferOptions>>(
    "/v1/billing/manual-transfer/options",
    { params: { jurisdictionId } },
  );
  const data = unwrap(response);
  if (!data) return null;
  return {
    ...data,
    paymentMethods: data.paymentMethods.map(normalizePaymentMethod),
  };
}

// ── 3. Get Manual Transfer Methods ────────────────────────────────────

export async function fetchManualTransferMethods(
  jurisdictionId: number,
): Promise<PaymentMethod[] | null> {
  const response = await apiClient.get<ApiResponse<PaymentMethod[]>>(
    "/v1/billing/methods",
    { params: { jurisdictionId } },
  );
  const data = unwrap(response);
  return data ? data.map(normalizePaymentMethod) : null;
}

// ── 3b. Get Subscription Packages ─────────────────────────────────────

export async function fetchSubscriptionPackages(
  jurisdictionId: number,
): Promise<SubscriptionPackage[] | null> {
  const response = await apiClient.get<ApiResponse<SubscriptionPackage[]>>(
    `/v1/jurisdictions/${jurisdictionId}/subscription-packages`,
  );
  return unwrap(response);
}

// ── 3c. CONTRACT §8 package list ─────────────────────────────────────

/**
 * `GET /v1/subscription-packages?lang=` (active, available, sorted by sortOrder).
 * Falls back to the jurisdiction-scoped alias when the server predates it (404).
 */
export async function fetchAvailablePackages(
  lang: string,
  jurisdictionId?: number | null,
): Promise<SubscriptionPackage[]> {
  try {
    const response = await apiClient.get<ApiResponse<SubscriptionPackage[]>>(
      "/v1/subscription-packages",
      { params: { lang, ...(jurisdictionId ? { jurisdictionId } : {}) } },
    );
    return unwrap(response) ?? [];
  } catch (err) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 404 && jurisdictionId) {
      return (await fetchSubscriptionPackages(jurisdictionId)) ?? [];
    }
    throw err;
  }
}

// ── 4. Create Online Payment ──────────────────────────────────────────

export async function createOnlinePayment(
  request: CreatePaymentRequest,
): Promise<CreatePaymentResponse> {
  const response = await apiClient.post<ApiResponse<CreatePaymentResponse>>(
    "/v1/billing/payments",
    request,
  );
  return unwrap(response)!;
}

// ── 5. Submit Manual Transfer Verification ────────────────────────────

export async function submitManualTransferVerification(
  request: SubmitVerificationRequest,
): Promise<VerificationSubmissionResponse> {
  const response =
    await apiClient.post<ApiResponse<VerificationSubmissionResponse>>(
      "/v1/billing/payments/verify",
      request,
    );
  return unwrap(response)!;
}

/** "Ask us to check": sends the learner's own refused transfer to the admin review list. */
export async function requestPaymentReview(reference: string, note?: string): Promise<VerificationSubmissionResponse> {
  const response = await apiClient.post<ApiResponse<VerificationSubmissionResponse>>(
    `/v1/billing/payments/${encodeURIComponent(reference)}/review-request`,
    { note: note?.trim() || undefined },
  );
  return unwrap(response)!;
}

// ── 6. Get Payment by ID ──────────────────────────────────────────────

export async function getPaymentById(id: number): Promise<PaymentDetail> {
  const response = await apiClient.get<ApiResponse<PaymentDetail>>(
    `/v1/billing/payments/${id}`,
  );
  return normalizePaymentDetail(unwrap(response)!);
}

// ── 7. Get Payment by Reference ───────────────────────────────────────

export async function getPaymentByReference(
  reference: string,
): Promise<PaymentDetail> {
  const response = await apiClient.get<ApiResponse<PaymentDetail>>(
    `/v1/billing/payments/reference/${encodeURIComponent(reference)}`,
  );
  return normalizePaymentDetail(unwrap(response)!);
}

// ── 7b. Poll a payment (CONTRACT §8) ─────────────────────────────────

/**
 * `GET /v1/billing/payments/{reference}`: the CONTRACT §8 poll target. Accepts a
 * payment reference or numeric id; open ArifPay payments are re-checked with the gateway.
 */
export async function getPaymentStatus(reference: string): Promise<PaymentDetail> {
  const response = await apiClient.get<ApiResponse<PaymentDetail>>(
    `/v1/billing/payments/${encodeURIComponent(reference)}`,
  );
  return normalizePaymentDetail(unwrap(response)!);
}

// ── 8. Get Payment History ────────────────────────────────────────────

export async function fetchPaymentHistory(
  jurisdictionId?: number,
): Promise<PaymentDetail[] | null> {
  const response = await apiClient.get<ApiResponse<PaymentDetail[]>>(
    "/v1/billing/payments",
    { params: jurisdictionId ? { jurisdictionId } : undefined },
  );
  return unwrap(response);
}
