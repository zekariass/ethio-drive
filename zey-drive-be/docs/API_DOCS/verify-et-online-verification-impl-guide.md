# Verify.et Manual-Transfer Verification: Backend Implementation Guide

## Purpose

This guide defines a safe, idempotent implementation for **manual-transfer subscription payments** verified through Verify.et. It is written for a Spring Boot backend using the existing PostgreSQL tables supplied for this project.

It covers:

- direct Verify.et responses (`200 Completed` and `202 Queued`)
- Verify.et webhook delivery and duplicate handling
- settlement-account matching performed by Verify.et
- wrong payment method, wrong amount, reused receipt, stale transfers, and other user mistakes
- exact amount matching and payment-expiry enforcement using `app.billing.max-transfer-age-hours`
- reliable entitlement creation and renewal
- database changes kept intentionally small

The intended result is simple:

> A manual-transfer payment is marked `succeeded` and an entitlement is activated **only once** after a completed Verify.et result passes every business, expiry, and anti-fraud check.

---

## 1. Decisions and non-negotiable invariants

### 1.1 Use Verify.et as the settlement matcher

Verify.et already matches the receipt's receiver account against its saved bank-account/business-settlement registry. The application must not attempt to reimplement a local masked-account matcher.

Remove runtime logic that reads `payment_methods.expected_settlement_context` and then compares a local expected account to `receiverAccount`.

Instead, the backend must treat the provider result as the settlement decision and require:

```text
settlementAccountMatch.matched == true
settlementAccountMatch.ambiguous == false
settlementAccountMatch.matchConfidence is acceptable by policy
```

For automatic credit, use a strict policy:

```text
matched == true
ambiguous == false
candidateCount == 1
matchConfidence == "high" or an explicitly approved stronger value
```

Do not require a specific `matchType`; both exact matching and a high-confidence masked-pattern match can be valid. Do not approve an unmatched or ambiguous receipt merely because the receipt itself is valid.

### 1.2 Do not immediately drop `expected_settlement_context`

First deploy code that stops using it. Confirm that every recipient account/wallet is registered under the Verify.et account associated with your API key and that verified receipts return a correct `settlementAccountMatch`.

After this is proven in production, remove the column in a separate migration or retain it only as deprecated historical configuration. It must not be used in the auto-credit decision.

### 1.3 A `success: true` envelope is not payment success

A queued response can have `success: true` while the verification remains pending. Auto-credit needs a terminal, successful verification result:

```text
processingStatus == "completed"
status == "success"
verified == true
```

### 1.4 The client never chooses the Verify.et bank payload

The frontend may collect fields according to `payment_methods.verification_params`, but the backend must derive the provider bank from the selected payment method stored on the payment.

The server must reject a client-supplied `bank` if it does not equal the payment method's frozen `provider_code`. Better still: the client sends only user-entered fields, while the backend adds `bank` itself.

This prevents a user from creating a Telebirr payload while the payment was created for CBE.

### 1.5 One receipt can credit one payment only

A receipt/reference/transaction number must be claimed exactly once. The existing partial unique index on:

```sql
(payment_method_id, provider_transaction_id)
```

is useful for this purpose, provided the backend writes a canonical normalized transaction value to `payments.provider_transaction_id`.

The application must also inspect `confirmationHistory` when Verify.et supplies it. For automatic success:

```text
if confirmationHistory exists and isFirstConfirmation == false:
    do not auto-credit
    move to review_required
```

The supplied webhook example has `confirmedBefore: true`, `isFirstConfirmation: false`, and `confirmationCount: 10`; that must never auto-credit a payment.

### 1.6 Parent payment status is a business status; provider processing is separate

Keep the parent payment in `verification_pending` while the user can correct an input error or Verify.et has a queued request. Store technical states such as `queued`, `running`, `completed`, and `provider_failed` in a per-attempt verification record.

Do **not** mark the parent payment `failed` for the first typo in a reference number. A user should be allowed to correct the information until payment expiry.

### 1.7 Payment expiry is terminal and is frozen at checkout creation

Replace the old day-based configuration with this setting:

```yaml
app.billing.max-transfer-age-hours
```

At manual-payment creation, calculate and persist the deadline:

```text
payment_expires_at = Instant.now() + app.billing.max-transfer-age-hours
```

After `payment_expires_at`, the payment cannot accept new verification submissions. When a completed Verify.et result is evaluated, the backend must also confirm that the payment was still valid at the relevant verification point. A receipt that is too old, submitted after the deadline, or whose verified transaction time falls outside the allowed payment window must never auto-credit.

Use a terminal parent status of `expired` rather than overloading `failed`. `failed` means a permanent provider/admin rejection; `expired` means the time window elapsed. The deadline is frozen on the `payments` row, so changing the application configuration later does not retroactively shorten or extend an already-created payment.

---

## 2. Recommended status model

### 2.1 Keep existing online-payment flow unchanged

```text
ONLINE_PAYMENT
initiated -> pending -> succeeded
                     -> failed
```

### 2.2 Recommended manual-transfer flow

Add one parent status: `review_required`.

```text
MANUAL_TRANSFER
verification_pending -> succeeded
verification_pending -> review_required -> succeeded
                                      -> failed
verification_pending -> expired
verification_pending -> failed
```

Meaning:

| Parent `payments.status` | Meaning | User can submit again? | Auto-credit allowed? |
|---|---|---:|---:|
| `verification_pending` | Awaiting a submission, queued provider work, or a retryable verification failure | Yes, until expiry and no active provider attempt | No |
| `review_required` | A real or suspicious receipt needs staff review | No, unless staff returns it to pending | No |
| `succeeded` | Receipt claimed and entitlement transaction committed | No | Already completed |
| `expired` | The frozen payment deadline elapsed, or the verified transfer is outside the permitted time window | No | No |
| `failed` | Cancelled, manually rejected, or permanently rejected | No | No |

Use `review_required` for cases such as:

- receipt appears previously confirmed
- duplicate receipt claim
- missing or future provider transaction timestamp

Use `failed` (receipt stays unclaimed for reuse) for:

- valid receipt but settlement account mismatch
- valid receipt but amount mismatch
- valid receipt but currency mismatch
- ambiguous settlement-account match
- settlement confidence insufficient

Use `retryable_failure` (payment stays `verification_pending`) for:

- bank mismatch after a completed verification
- missing receipt identifier
- provider-reported failure / invalid reference

Use `expired` for:

- the payment deadline or maximum transfer age has elapsed

Use the verification-attempt record—not the parent payment—to represent a retryable provider failure such as an invalid reference or wrong selected bank.

---

## 3. One additional table is strongly recommended

The existing `payments` snapshots are not sufficient if the user submits more than one reference or the first request is queued. One row per Verify.et request is necessary for durable correlation, retries, and auditability.

Use the existing `webhook_events` table as the durable webhook inbox. Add only one new table: `payment_verifications`.

### 3.1 SQL migration

```sql
-- Parent status: add a non-terminal human-review state.
ALTER TABLE public.payments
  DROP CONSTRAINT chk_payment_status;

ALTER TABLE public.payments
  ADD CONSTRAINT chk_payment_status
  CHECK (
    status IN (
      'initiated',
      'pending',
      'verification_pending',
      'review_required',
      'succeeded',
      'expired',
      'failed',
      'refunded'
    )
  );

-- Keep structured reasons separate from a staff-facing review note.
ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS verification_failure_code varchar(80),
  ADD COLUMN IF NOT EXISTS verification_failure_details jsonb,
  ADD COLUMN IF NOT EXISTS verification_completed_at timestamptz,
  ADD COLUMN IF NOT EXISTS expired_at timestamptz;

CREATE TABLE public.payment_verifications (
  id bigserial PRIMARY KEY,
  payment_id bigint NOT NULL REFERENCES public.payments(id) ON DELETE CASCADE,

  provider_code varchar(50) NOT NULL,                  -- verify_et
  bank_code varchar(50) NOT NULL,                      -- cbe, telebirr, ...
  provider_idempotency_key varchar(160) NOT NULL,
  verify_request_id uuid NULL,

  -- Browser/API retry protection for the submit-verification endpoint.
  client_submission_key varchar(160) NULL,

  request_payload jsonb NOT NULL,
  initial_response_payload jsonb NULL,
  latest_result_payload jsonb NULL,

  provider_processing_status varchar(30) NOT NULL DEFAULT 'created',
  provider_status varchar(30) NULL,
  provider_verified boolean NULL,

  canonical_transaction_id varchar(255) NULL,
  verified_amount_minor bigint NULL,
  verified_currency varchar(3) NULL,
  provider_transaction_at timestamptz NULL,
  settlement_matched boolean NULL,
  settlement_ambiguous boolean NULL,
  settlement_match_confidence varchar(30) NULL,
  settlement_match_reason varchar(100) NULL,

  terminal_outcome varchar(40) NULL,
  -- Examples: auto_succeeded, retryable_failure, review_required,
  -- provider_failed, duplicate_receipt, expired
  terminal_applied_at timestamptz NULL,
  error_code varchar(80) NULL,
  error_message text NULL,

  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz NULL,

  CONSTRAINT chk_payment_verifications_processing_status
    CHECK (provider_processing_status IN (
      'created', 'submitted', 'queued', 'running', 'completed', 'failed', 'unknown'
    ))
);

CREATE UNIQUE INDEX ux_payment_verifications_provider_idempotency
  ON public.payment_verifications(provider_idempotency_key);

CREATE UNIQUE INDEX ux_payment_verifications_verify_request_id
  ON public.payment_verifications(verify_request_id)
  WHERE verify_request_id IS NOT NULL;

CREATE UNIQUE INDEX ux_payment_verifications_payment_client_submission
  ON public.payment_verifications(payment_id, client_submission_key)
  WHERE client_submission_key IS NOT NULL;

-- Prevent a user from opening two in-flight Verify.et requests for one payment.
CREATE UNIQUE INDEX ux_payment_verifications_one_active_attempt
  ON public.payment_verifications(payment_id)
  WHERE provider_processing_status IN ('created', 'submitted', 'queued', 'running');

CREATE INDEX idx_payment_verifications_payment
  ON public.payment_verifications(payment_id, created_at DESC);

CREATE INDEX idx_payment_verifications_request
  ON public.payment_verifications(verify_request_id)
  WHERE verify_request_id IS NOT NULL;
```

### 3.2 Use `webhook_events` as the webhook inbox

Keep the existing unique index:

```sql
UNIQUE (provider_code, provider_event_id)
```

For Verify.et webhook rows, always store:

```text
provider_code     = 'verify_et'
provider_event_id = X-Webhook-Delivery-Id
source_type       = 'webhook'
event_type        = X-Webhook-Event
raw_payload       = exact body received
```

`X-Webhook-Delivery-Id` prevents duplicate **delivery** handling. It is different from `requestId`, which correlates the Verify.et verification request to `payment_verifications.verify_request_id`.

Do not use the Verify.et request ID as `provider_event_id`; a single request can have multiple delivery attempts.

### 3.3 Normalize receipt values before claiming them

When a result is successful, choose its provider-issued canonical identifier in this order (implemented in `NormalizedVerifyEtResult.canonicalTransactionId()`):

```text
transactionNumber
receiptNumber
referenceNumber
```

Then normalize with trim + uppercase. Write this canonical value to both:

```text
payment_verifications.canonical_transaction_id
payments.provider_transaction_id
```

The existing unique partial index then stops two manual-transfer payments using the same receipt for the same payment method.

---

## 4. Freeze the payment facts at payment creation

When the customer starts manual checkout, create the parent `payments` row before accepting any receipt data.

Set:

```text
payment_channel                 = MANUAL_TRANSFER
status                          = verification_pending
payment_method_id               = selected method (frozen via paymentMethodRef)
amount_minor                    = final ETB price in minor units
currency                        = ETB
subscription_package_id         = selected package
subscription_period_snapshot    = frozen package period
duration_months_snapshot        = frozen package duration
payment_instruction_snapshot    = rendered instructions/config shown to the user
verification_mode               = verify_et
payment_expires_at              = Instant.now() + app.billing.max-transfer-age-hours (frozen deadline)
```

Important rules:

1. Create manual-transfer payments only for an immutable **ETB** price. Do not verify an Ethiopian receipt against a USD amount.
2. The price used during finalization is `payments.amount_minor`, not the current `subscription_packages` price. A package price may change after checkout begins.
3. The selected payment method is also frozen. A user who chooses the wrong bank should create a corrected verification attempt, not mutate historical payment configuration.
4. `payment_expires_at` must be calculated once from `app.billing.max-transfer-age-hours` using `Instant.now()` and then persisted. Never recompute an existing payment's deadline from a later configuration value.
5. A user who already has an active lifetime entitlement should not be offered another paid package without an explicit business rule.

---

## 5. Correct Verify.et request bodies

The backend should use canonical field names. The implemented mapping lives in `VerifyEtAdapter.buildBankPayload()` and covers the following banks:

> **Important correction:** Standard CBE uses `referenceNumber`/`reference` plus an **8-digit** `accountSuffix`/`suffix`. It does not use `recieptNumber` alone. `recieptNumber` is also misspelled; the correct word is `receiptNumber`.

| Bank code | Backend payload to Verify.et | Notes |
|---|---|---|
| `cbe` | `{ "bank":"cbe", "referenceNumber":"...", "accountSuffix":"..." }` | `accountSuffix` included only if provided by the client |
| `telebirr` | `{ "bank":"telebirr", "reference":"..." }` | nonblank reference/transaction number |
| `cbebirr` | `{ "bank":"cbebirr", "receiptNumber":"...", "phoneNumber":"2519..." }` | `phoneNumber` canonicalized via `canonicalEthiopianPhone()` and included only if provided |
| `mpesa` | `{ "bank":"mpesa", "reference":"..." }` | nonblank reference |
| `boa` | `{ "bank":"boa", "referenceNumber":"...", "accountSuffix":"..." }` | `accountSuffix` included only if provided by the client |
| _any other_ | `{ "bank":"<bank>", "referenceNumber":"..." }` | default fallback — `referenceNumber` used for all unrecognized bank codes |

The bank code is derived from the frozen payment method's `providerCode` (falling back to `code`) and normalized to lowercase with underscores stripped. The client never supplies the `bank` field.

> **Note:** Field-level validation (e.g., exact digit counts for suffixes) is not currently enforced in `buildBankPayload`. The adapter passes through whatever the client submits. Add validation in the submit-verification endpoint or in `buildBankPayload` before relying on suffix-length constraints.

### 5.1 Frontend configuration is a UX schema only

`payment_methods.verification_params` may describe field labels, regexes, and placeholders for the frontend. It must not give the client authority to choose a different provider bank or to decide settlement rules.

Example shape:

```json
{
  "fields": [
    {
      "name": "reference",
      "label": "Transaction reference",
      "required": true,
      "maxLength": 100
    }
  ]
}
```

The backend maps that user-facing field to the provider's exact request property using a typed bank adapter.

### 5.2 Ethiopian phone canonicalization

For CBE Birr (and any wallet-specific requirement), normalize accepted Ethiopian inputs before sending them:

```text
0912345678      -> 251912345678
+251912345678   -> 251912345678
251912345678    -> 251912345678
```

Reject values that do not normalize to an allowed Ethiopian mobile format. Store a masked/redacted version in logs and snapshots when practical.

---

## 6. Application configuration

Configure the public backend origin once. Do not construct the webhook URL from the request's `Host` header.

```yaml
app:
  backend-base-url: ${BACKEND_BASE_URL}
  billing:
    # Replaces the old app.billing.max-transfer-age-days setting.
    # Use a whole number; 24 is an example policy, not a required value.
    max-transfer-age-hours: ${BILLING_MAX_TRANSFER_AGE_HOURS:24}

verify-et:
  base-url: ${VERIFY_ET_BASE_URL:https://verify.et}
  api-key: ${VERIFY_ET_API_KEY}
  webhook-path: /api/v1/webhooks/billing/verify-et
  wait-ms: ${VERIFY_ET_WAIT_MS:5000}

  # Set only after the signing secret is configured/confirmed with Verify.et.
  webhook-signing-secret: ${VERIFY_ET_WEBHOOK_SECRET:}
  require-webhook-signature: ${VERIFY_ET_REQUIRE_WEBHOOK_SIGNATURE:false}

  # Reconciliation scheduler — polls stale active attempts.
  stale-after-minutes: ${VERIFY_ET_STALE_AFTER_MINUTES:10}
  max-age-hours: ${VERIFY_ET_MAX_AGE_HOURS:48}
  reconciliation-interval-ms: ${VERIFY_ET_RECONCILIATION_INTERVAL_MS:120000}

  # Active poller — async polling after a queued response (exponential backoff).
  # Note: VerifyEtActivePoller is implemented but not currently wired into
  # the submit flow. The reconciliation scheduler is the active recovery path.
  active-poll-initial-delay-ms: ${VERIFY_ET_ACTIVE_POLL_INITIAL_DELAY_MS:5000}
  active-poll-backoff-multiplier: ${VERIFY_ET_ACTIVE_POLL_BACKOFF_MULTIPLIER:2.0}
  active-poll-max-duration-minutes: ${VERIFY_ET_ACTIVE_POLL_MAX_DURATION_MINUTES:15}
  active-poll-max-delay-ms: ${VERIFY_ET_ACTIVE_POLL_MAX_DELAY_MS:300000}
```

These properties are bound to `VerifyEtProperties` (prefix `verify-et`) and `BillingProperties` (prefix `app.billing`).

Build the callback URL in code:

```text
webhookUrl = app.backend-base-url + verify-et.webhook-path
```

### 6.1 Expiry configuration and calculation

Remove `app.billing.max-transfer-age-days` and replace all code paths that read it with `app.billing.max-transfer-age-hours`. The environment variable should likewise be renamed from `BILLING_MAX_TRANSFER_AGE_DAYS` to `BILLING_MAX_TRANSFER_AGE_HOURS`.

At payment creation, use the database time and persist the deadline:

```java
Instant expiresAt = Instant.now().plus(
    Duration.ofHours(billingProperties.getMaxTransferAgeHours())
);

payment.setPaymentExpiresAt(expiresAt);
```

The finalizer should use `payments.payment_expires_at` as the source of truth. A restarted service, another application node, or a later configuration change must not alter the already-issued deadline. Use an inclusive expiry boundary: `now >= payment_expires_at` means expired.

Production requirements:

- `BACKEND_BASE_URL` must be public HTTPS with no embedded credentials.
- Do not point the production webhook at ngrok.
- Do not trust or allowlist the sample webhook source IP as a permanent rule.
- Register the correct receiving accounts/wallets in Verify.et before enabling auto-credit.
- Create an API key with `verification:write` and `verification:read` permissions.

---

## 7. End-to-end flow

## 7.1 Create manual payment

**Endpoint:**

```text
POST /api/v1/billing/payments/manual
Authorization: Bearer <token>
Content-Type: application/json
```

**Request (`CreateManualPaymentRequest`):**

```json
{
  "subscriptionPackageId": 1,
  "paymentMethodId": 2,
  "idempotencyKey": "optional-client-uuid"
}
```

**Implementation (`BillingService.createManualPayment`):**

1. Validate the payment method is active and belongs to `MANUAL_TRANSFER` channel.
2. Validate the subscription package is active.
3. Resolve jurisdiction from the package and verify the payment method belongs to the same jurisdiction.
4. If `idempotencyKey` is supplied, check for an existing payment by `(userId, idempotencyKey)` and return it if found.
5. Build a `payment_instruction_snapshot` from the payment method.
6. Calculate `payment_expires_at = Instant.now() + max-transfer-age-hours`.
7. Create `payments` with `status = verification_pending`, `paymentChannel = MANUAL_TRANSFER`, `verificationMode = verify_et`, frozen `amount_minor`/`currency`/`subscriptionPeriodSnapshot`/`durationMonthsSnapshot` from the package.
8. Return `VerificationSubmissionResponse` with payment reference, instructions, and expiry.

Do not create or activate an entitlement yet.

## 7.2 Submit verification data

**Endpoint:**

```text
POST /api/v1/billing/payments/{paymentReference}/verify
Authorization: Bearer <token>
Content-Type: application/json
```

**Request (`SubmitManualVerificationRequest`):**

```json
{
  "submissionKey": "client-generated-uuid",
  "reference": "DCU1ECZEL5",
  "accountSuffix": "12345678",
  "phoneNumber": "0912345678",
  "additionalFields": {}
}
```

Only `reference` is required (`@NotBlank`). `submissionKey`, `accountSuffix`, `phoneNumber`, and `additionalFields` are optional and used depending on the bank.

**Implementation (`BillingService.submitPaymentVerification`):**

1. Authenticate user, find payment by `paymentReference`, verify ownership.
2. Require `payment_channel = MANUAL_TRANSFER`.
3. If payment is already `succeeded` or `expired`, return immediately.
4. If `db_now >= payment_expires_at`, set `payments.status = expired`, set `expired_at`, save, and return.
5. If `submissionKey` is supplied, check for an existing verification with the same `(paymentId, submissionKey)` and return "already submitted" if found.
6. Check for an active in-flight attempt (`findActiveAttemptByPaymentId`); reject if one exists.
7. Derive `bankCode` from the frozen payment method's `providerCode` (or `code`).
8. Build the Verify.et bank payload via `verifyEtAdapter.buildBankPayload(bankCode, reference, accountSuffix, phoneNumber)`.
9. Merge any `additionalFields` from the client into the bank payload.
10. Store a `verification_submission_snapshot` on the payment.
11. Create a `PaymentVerification` row with `providerCode = verify_et`, `bankCode`, `providerIdempotencyKey`, `clientSubmissionKey`, `requestPayload`, and `providerProcessingStatus = submitted`.
12. If Verify.et is not configured (`!verifyEtAdapter.isConfigured()`), leave payment in `verification_pending` for admin review and return a pending-review message.
13. Build the webhook URL from `app.backend-base-url` + `verify-et.webhook-path`.
14. Call `verifyEtAdapter.submitVerification(bankPayload, webhookUrl, idempotencyKey)`.
15. Persist `requestId`, `initialResponsePayload`, and `providerProcessingStatus` on the verification row.
16. If the result is terminal, call `paymentFinalizationService.applyTerminalVerification(...)` with `ResultSource.DIRECT_RESPONSE`.
17. If the result is queued, log and return a pending response.
18. Return `VerificationSubmissionResponse` with the final or pending payment status.

## 7.3 Legacy combined endpoint

**Endpoint:**

```text
POST /api/v1/billing/payments/verify
Authorization: Bearer <token>
Content-Type: application/json
```

**Request (`SubmitVerificationRequest`):**

```json
{
  "subscriptionPackageId": 1,
  "paymentMethodId": 2,
  "referenceNumber": "DCU1ECZEL5",
  "verificationData": {}
}
```

This endpoint creates a payment (via `createManualPayment`) and immediately submits a verification (via `submitPaymentVerification`) in one call. Prefer the split `POST /payments/manual` + `POST /payments/{ref}/verify` flow.

### 7.2.1 Safe retry behavior

If the outbound HTTP call times out or returns a transient network error:

- do not create another verification row
- do not generate another provider idempotency key
- retry the same Verify.et request with the same `Idempotency-Key`
- reconcile the existing attempt once a response or webhook is received

If Verify.et returns `409` because the same idempotency key was sent with different data, treat that as a developer/integrity error. Never silently create a new request.

---

## 8. Handle the immediate Verify.et response

The `VerifyEtAdapter.submitVerification()` method calls `POST {baseUrl}/api/verify?waitMs={waitMs}` and normalizes the response into a `NormalizedVerifyEtResult` via `normalizeResponse()`.

### 8.1 Response normalization

The adapter handles two response envelope shapes:

- **POST response (flat):** `requestId` at root, result data in a `data[]` array
- **GET/fetchResult response (wrapped):** `{ "success": true, "data": { "requestId": ..., "result": ... } }`

The normalizer unwraps the `data` envelope if it contains a `requestId`, then resolves the first result from `data[]` (submit format) or `result` object (fetch format). Status and verified fields are cascaded: `verification` node → `main` node → `firstResult`.

`processingStatus` is resolved from `verification.processingStatus`, `main.processingStatus`, `firstResult.processingStatus`, `main.status`, or `verification.status` (in that order), then normalized to one of: `completed`, `queued`, `running`, `failed`, or the raw lowercase value. A `202` HTTP status always maps to `queued`.

### 8.2 `200 Completed`

A `200` response may contain a terminal verification result immediately.

Actions (in `BillingService.submitPaymentVerification`):

1. Save `requestId`, `initialResponsePayload`, and `providerProcessingStatus` on the verification row.
2. If `result.isTerminal()`, call `paymentFinalizationService.applyTerminalVerification(...)` with `ResultSource.DIRECT_RESPONSE`.
3. Reload the payment and return `VerificationSubmissionResponse` with the final status.

Do not ignore a later webhook for this request. The webhook must still be recorded and safely deduplicated. It may arrive after a direct `200` and must not credit the user a second time.

### 8.3 `202 Queued`

A `202` response means Verify.et accepted the verification request but has not finished it. The adapter sets `processingStatus = "queued"`.

Actions:

1. Save `requestId` and queued payload on the verification row.
2. Keep `payments.status = verification_pending`.
3. Return a pending response to the frontend.
4. Wait for the webhook and the backup reconciliation scheduler.

Example frontend-facing response (`VerificationSubmissionResponse`):

```json
{
  "paymentId": 42,
  "paymentReference": "PAY-1234567890-ABCD1234",
  "status": "verification_pending",
  "paymentChannel": "MANUAL_TRANSFER",
  "paymentMethodCode": "telebirr",
  "amountMinor": 3000,
  "currency": "ETB",
  "verificationMode": "verify_et",
  "submittedAt": "2025-01-01T10:00:00Z",
  "message": "Verification is being processed"
}
```

A queue result is not a verification success and never changes entitlement state. If the payment expires while an attempt is queued, the terminal evaluator applies the expiry policy before any entitlement change.

### 8.4 Provider errors

The adapter catches `HttpClientErrorException` and generic `Exception` separately, returning a `NormalizedVerifyEtResult` with `processingStatus = "failed"` (for HTTP errors) or `"unknown"` (for network errors). The `errorCode` is set to `http_{statusCode}` or `network_error`.

| Verify.et response | Adapter result | Parent payment action |
|---|---|---|
| `422` invalid bank-specific payload | `processingStatus=failed`, `errorCode=http_422` | Keep `verification_pending`; show correction prompt |
| `401` / `403` | `processingStatus=failed`, `errorCode=http_401/403` | Do not expose provider internals; alert operations |
| `402` no credits | `processingStatus=failed`, `errorCode=http_402` | Keep pending; show temporary verification unavailable |
| `429` rate limit | `processingStatus=failed`, `errorCode=http_429` | Keep pending; retry according to `Retry-After` |
| `503` | `processingStatus=failed`, `errorCode=http_503` | Keep pending; reconciliation scheduler will poll |
| network timeout / connection error | `processingStatus=unknown`, `errorCode=network_error` | Keep attempt active; reconciliation scheduler will retry |

When `result.isTerminal()` is true and `result.isSuccessful()` is false, `PaymentFinalizationService` finalizes the attempt as `retryable_failure` and keeps the parent payment in `verification_pending`.

Never change a parent payment to `succeeded` from an HTTP status code alone.

---

## 9. Webhook implementation

Verify.et sends webhooks after a terminal result. The key headers are:

```text
X-Webhook-Event
X-Webhook-Timestamp
X-Webhook-Delivery-Id
X-Webhook-Signature     (only when a secret is configured)
X-Webhook-Test          (sent for test webhooks)
```

The incoming body has the correlation key:

```text
requestId
```

### 9.1 Webhook endpoint contract

```text
POST /api/v1/webhooks/billing/verify-et
Content-Type: application/json
```

The endpoint is implemented in `BillingWebhookController.handleVerifyEtWebhook()`. It reads the raw body as `byte[]` and processes synchronously — persist first, then process in the same call.

### 9.2 Exact webhook handling order

1. Read the raw body bytes as `@RequestBody byte[] rawBody`.
2. Read `X-Webhook-Delivery-Id`, `X-Webhook-Event`, `X-Webhook-Timestamp`, `X-Webhook-Signature`, and `X-Webhook-Test` headers.
3. Require a nonblank `X-Webhook-Delivery-Id`. If missing, return `400 Bad Request`.
4. If a signing secret is configured (`verifyEtProperties.webhookSigningSecret` is non-blank):
   - If signature is missing and `requireWebhookSignature` is true, return `401 Unauthorized`.
   - If signature is present, verify HMAC-SHA256 over `${X-Webhook-Timestamp}.${rawJsonBody}`.
   - If verification fails and `requireWebhookSignature` is true, return `401 Unauthorized`.
   - If `requireWebhookSignature` is false, proceed with `signatureVerified = false` (or the result of verification).
5. If no signing secret is configured, `signatureVerified = false`.
6. Call `billingWebhookService.processVerifyEtWebhook(deliveryId, eventType, payload, signatureVerified)`.
7. Return `200 OK` on success, `500` on processing failure.

### 9.3 HMAC rule

If `verify-et.webhook-signing-secret` is configured:

- The signature format is `sha256=<hex>`.
- The signing input is `timestamp + "." + rawBody` (raw bytes, not reserialized JSON).
- Uses `HmacSHA256` with constant-time comparison via `MessageDigest.isEqual()`.
- `signatureVerified = true` only after a valid comparison.

If no secret is configured, `signatureVerified = false` and the webhook is treated as a **notification only**. The service re-fetches the result from Verify.et via `verifyEtAdapter.fetchResult(requestId)` before finalizing.

If `requireWebhookSignature` is `false` (default), a missing or invalid signature does not reject the webhook — it is processed with `signatureVerified = false` and the result is re-fetched from the API.

### 9.4 Implemented webhook controller

The actual controller in `BillingWebhookController`:

```java
@PostMapping("/verify-et")
public ResponseEntity<String> handleVerifyEtWebhook(
        @RequestHeader(value = "X-Webhook-Delivery-Id", required = false) String deliveryId,
        @RequestHeader(value = "X-Webhook-Signature", required = false) String signature,
        @RequestHeader(value = "X-Webhook-Event", required = false) String eventType,
        @RequestHeader(value = "X-Webhook-Timestamp", required = false) String timestamp,
        @RequestHeader(value = "X-Webhook-Test", required = false) String testFlag,
        @RequestBody byte[] rawBody) {

    if (deliveryId == null || deliveryId.isBlank()) {
        return ResponseEntity.badRequest().body("Missing X-Webhook-Delivery-Id");
    }

    boolean signatureVerified = false;
    String signingSecret = verifyEtProperties.getWebhookSigningSecret();

    if (signingSecret != null && !signingSecret.isBlank()) {
        if (signature == null || signature.isBlank()) {
            if (verifyEtProperties.isRequireWebhookSignature()) {
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body("Missing signature");
            }
        } else {
            signatureVerified = verifyHmacSignature(timestamp, rawBody, signature, signingSecret);
            if (!signatureVerified && verifyEtProperties.isRequireWebhookSignature()) {
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body("Invalid signature");
            }
        }
    }

    String payload = new String(rawBody, StandardCharsets.UTF_8);
    billingWebhookService.processVerifyEtWebhook(deliveryId, eventType, payload, signatureVerified);
    return ResponseEntity.ok("OK");
}
```

HMAC verification uses `HmacSHA256` with constant-time `MessageDigest.isEqual()` comparison.

### 9.5 Webhook service processing

`BillingWebhookService.processVerifyEtWebhook()` performs:

1. **Idempotent persist:** Insert a `WebhookEvent` row with `sourceType = MANUAL_TRANSFER_VERIFIER`, `providerCode = verify_et`, `providerEventId = deliveryId`. If a `DataIntegrityViolationException` occurs (duplicate delivery ID), log and return without processing.
2. **Process:** Call `processVerifyEtEvent()` in a `@Transactional` method:
   - Extract `requestId` from the payload JSON.
   - Find `PaymentVerification` by `verifyRequestId`.
   - If not found, log a warning and return.
   - If `verification.isTerminalApplied()`, log and return (idempotent exit).
   - If `signatureVerified`, parse the webhook payload directly via `parseWebhookPayload()`.
   - If not `signatureVerified`, re-fetch the result from Verify.et via `verifyEtAdapter.fetchResult(requestId)`.
   - If the result is terminal, call `paymentFinalizationService.applyTerminalVerification(...)` with `ResultSource.WEBHOOK`.
3. **Update status:** Set `processingStatus = "processed"` (or `"failed"` on exception) and save the webhook event.

### 9.6 Why both webhook and poller are necessary

Webhooks may be retried up to five times. A webhook can arrive after a direct response, or the provider may temporarily be unable to reach your endpoint.

The reconciliation scheduler (`VerifyEtReconciliationScheduler`) runs on a fixed delay and polls stale active attempts:

1. Find `PaymentVerification` rows in `submitted`, `queued`, `running`, or `unknown` status that are older than `stale-after-minutes` and have no `terminalAppliedAt`.
2. For rows with a `verifyRequestId`, call `verifyEtAdapter.fetchResult(requestId)`.
3. If terminal, call `applyTerminalVerification(...)` with `ResultSource.POLLER`.
4. Abandon rows older than `max-age-hours` or with no `verifyRequestId`.

The webhook is a push signal; polling is the recovery path. Neither path gets separate business rules.

---

## 10. Single terminal-result evaluator

Every successful direct response, authenticated poll result, and valid webhook must enter exactly one function:

```text
applyTerminalVerification(verificationId, providerResult, source)
```

This function is the only code path allowed to mark a payment `succeeded` or activate an entitlement.

### 10.1 Extract the provider result consistently

The `VerifyEtAdapter.normalizeResponse()` method normalizes all response shapes into a `NormalizedVerifyEtResult` DTO:

```text
POST 200:         response.data[0] (array) or response.result (object)
Webhook:          payload.data[0] (parsed by BillingWebhookService.parseWebhookPayload)
Status polling:   authenticated terminal result from GET /api/verify/{requestId}
```

`NormalizedVerifyEtResult` fields:

```text
requestId          String
processingStatus   String (completed, queued, running, failed, unknown)
status             String (success, failed, etc.)
verified           Boolean
bank               String
amount             BigDecimal (gross amount)
settledAmount      BigDecimal (settled amount — preferred for comparison)
currency           String
transactionNumber  String
receiptNumber      String
referenceNumber    String
transactionTimestamp String (raw)
providerTransactionAt Instant (parsed UTC)
confirmationHistory ConfirmationHistory (confirmedBefore, isFirstConfirmation, confirmationCount)
settlementAccountMatch SettlementAccountMatch (matched, ambiguous, matchConfidence, matchType, candidateCount, reason)
rawPayload         Map<String, Object>
httpStatus         int
errorCode          String
```

Key helper methods on the DTO:
- `isTerminal()` — `processingStatus` is `completed` or `failed`
- `isQueued()` — `processingStatus` is `queued` or `running`
- `isSuccessful()` — `completed` + `status=success` + `verified=true`
- `canonicalTransactionId()` — first non-blank of `transactionNumber`, `receiptNumber`, `referenceNumber` (trim + uppercase)
- `effectiveSettledAmount()` — `settledAmount` if non-null, else `amount`

### 10.2 Auto-success gate

The actual implementation splits checks into three policy methods, evaluated in order after expiry checks:

**`checkFailedPolicy`** — payment becomes `failed` (receipt stays unclaimed for reuse):

```text
1. effective currency must be ETB (null defaults to ETB) → else wrong_currency
2. settled amount must be present → else missing_settled_amount
3. settled amount must be exactly 2 decimal places → else amount_imprecise
4. settled amount in minor units must equal payment.amount_minor → else amount_mismatch
5. settlementAccountMatch must be present → else missing_settlement_match
6. settlementAccountMatch.matched == true → else wrong_amount
7. settlementAccountMatch.ambiguous == false → else settlement_ambiguous
8. settlementAccountMatch.isStrictlyMatched() (matched=true, ambiguous=false, candidateCount<=1, confidence=high/exact) → else settlement_confidence_insufficient
```

**`checkRetryablePolicy`** — payment stays `verification_pending` (user can resubmit):

```text
9. provider bank (normalized) must equal frozen verification bankCode (normalized) → else bank_mismatch
```

**`checkPermanentPolicy`** — payment becomes `review_required`:

```text
10. confirmationHistory, when supplied, must not indicate prior confirmation → else duplicate_receipt_confirmed_before
```

**Receipt claim** — checked before finalizing:

```text
11. canonical transaction ID must be present → else missing_receipt_identifier (retryable)
12. receipt must not be already claimed by another payment for the same payment method → else review_required
13. receipt claim must succeed (DB unique constraint) → else duplicate_receipt_consumed (review_required)
```

**Expiry checks** (evaluated before policy checks):

```text
14. db_now < payment_expires_at → else payment_deadline_elapsed (expired)
15. verification.createdAt < payment_expires_at → else verification_submitted_after_deadline (expired)
16. providerTransactionAt must be present → else missing_provider_transaction_timestamp (review_required)
17. db_now < providerTransactionAt + max-transfer-age-hours → else transfer_too_old (expired)
18. providerTransactionAt <= db_now + 5min skew → else provider_timestamp_in_future (review_required)
```

### 10.3 Amount comparison

Compare the **settled amount**, not a gross amount including service fees.

In the supplied Telebirr response:

```text
amount / settledAmountValue      = 30 ETB  <- compare this
 totalPaidAmountValue            = 31 ETB  <- do not compare this
```

Never compare monetary values with Java `double` or JavaScript floating point. Convert provider `amount` to `BigDecimal`, require scale 2, multiply by 100 exactly, then compare to `payments.amount_minor`.

Example:

```java
long toMinor(BigDecimal majorAmount) {
    return majorAmount
        .setScale(2, RoundingMode.UNNECESSARY)
        .movePointRight(2)
        .longValueExact();
}
```

### 10.4 Null currency policy

Your example webhook has `currency: null`, although bank-specific details show `ETB`. Define one explicit policy:

```text
preferred: result.currency == ETB
fallback: if result.currency is null and the method is a pre-approved Ethiopian ETB-only method,
          use a server-owned configured currency of ETB and log the fallback
otherwise: review_required
```

Do not infer currency from user input.

### 10.5 Payment expiry and transfer-age check

The backend must perform this check before auto-crediting and before entitlement activation. The implementation uses `Instant.now()` (JVM clock).

Definitions:

```text
paymentDeadline     = payments.payment_expires_at
transferAgeDeadline = providerTransactionAt + app.billing.max-transfer-age-hours
```

Set `payments.status = expired` and set `payments.expired_at = db_now` when any terminal expiry condition is met:

```text
1. db_now >= paymentDeadline → payment_deadline_elapsed
2. verification.createdAt >= paymentDeadline → verification_submitted_after_deadline
3. providerTransactionAt is null → missing_provider_transaction_timestamp (review_required, not expired)
4. db_now >= providerTransactionAt + max-transfer-age-hours → transfer_too_old
5. providerTransactionAt > db_now + 5min → provider_timestamp_in_future (review_required, not expired)
```

> **Note:** The implementation does not currently check whether `providerTransactionAt` is before `payment.createdAt`. The guide previously recommended a `transfer_before_payment_created` check with clock-skew tolerance, but this is not enforced in the current code.

For automatic verification, a missing or unparseable provider transaction timestamp goes to `review_required`, not `expired`.

Implemented method (`PaymentFinalizationService.evaluateExpiry`):

```java
private ExpiryDecision evaluateExpiry(Payment payment, PaymentVerification verification,
                                       Instant providerTransactionAt, Instant dbNow) {
    if (payment.getPaymentExpiresAt() != null && !dbNow.isBefore(payment.getPaymentExpiresAt())) {
        return ExpiryDecision.expired("payment_deadline_elapsed");
    }
    if (payment.getPaymentExpiresAt() != null
            && !verification.getCreatedAt().isBefore(payment.getPaymentExpiresAt())) {
        return ExpiryDecision.expired("verification_submitted_after_deadline");
    }
    if (providerTransactionAt == null) {
        return ExpiryDecision.review("missing_provider_transaction_timestamp");
    }
    Duration maxAge = Duration.ofHours(billingProperties.getMaxTransferAgeHours());
    if (!dbNow.isBefore(providerTransactionAt.plus(maxAge))) {
        return ExpiryDecision.expired("transfer_too_old");
    }
    Duration clockSkew = Duration.ofMinutes(5);
    if (providerTransactionAt.isAfter(dbNow.plus(clockSkew))) {
        return ExpiryDecision.review("provider_timestamp_in_future");
    }
    return ExpiryDecision.valid();
}
```

The provider timestamp is parsed by `VerifyEtAdapter.parseTimestamp()` from these fields in order: `timestamp`, `paymentDateIsoUtc`, `transactionDateIsoUtc` (also checks `details.*` variants). Uses `Instant.parse()`.

### 10.6 Result-to-action table

The actual implementation splits policy failures into three categories with different parent payment outcomes:

| Provider/result condition | Parent payment action | Attempt outcome | Error code |
|---|---|---|---|
| `202` / provider queued | remain `verification_pending` | `queued` | — |
| provider terminal failure / invalid reference | remain `verification_pending` | `retryable_failure` | `errorCode` from result |
| bank differs from frozen selected method | remain `verification_pending` | `retryable_failure` | `bank_mismatch` |
| missing receipt identifier | remain `verification_pending` | `retryable_failure` | `missing_receipt_identifier` |
| currency is not ETB | `failed` (receipt unclaimed) | `failed` | `wrong_currency` |
| settled amount is missing | `failed` (receipt unclaimed) | `failed` | `missing_settled_amount` |
| amount has too many decimal places | `failed` (receipt unclaimed) | `failed` | `amount_imprecise` |
| amount differs from frozen `amount_minor` | `failed` (receipt unclaimed) | `failed` | `amount_mismatch` |
| settlement match is missing | `failed` (receipt unclaimed) | `failed` | `missing_settlement_match` |
| `matched` is false | `failed` (receipt unclaimed) | `failed` | `wrong_amount` |
| `ambiguous` is true | `failed` (receipt unclaimed) | `failed` | `settlement_ambiguous` |
| settlement confidence insufficient | `failed` (receipt unclaimed) | `failed` | `settlement_confidence_insufficient` |
| receipt confirmed before / not first confirmation | `review_required` | `review_required` | `duplicate_receipt_confirmed_before` |
| receipt already claimed by another payment | `review_required` | `review_required` | `duplicate_receipt_consumed` / `receipt_already_processing` |
| missing provider transaction timestamp | `review_required` | `review_required` | `missing_provider_transaction_timestamp` |
| provider timestamp in future | `review_required` | `review_required` | `provider_timestamp_in_future` |
| payment deadline elapsed | `expired` | `expired` | `payment_deadline_elapsed` |
| verification submitted after deadline | `expired` | `expired` | `verification_submitted_after_deadline` |
| transfer too old | `expired` | `expired` | `transfer_too_old` |
| all auto-success rules pass | `succeeded` | `auto_succeeded` | — |

> **Key design decision:** Amount, currency, and settlement mismatches result in `failed` (not `review_required`) so the receipt stays unclaimed and the user can reuse it with a corrected payment. Bank mismatch and missing receipt identifier are `retryable_failure` so the user can resubmit with the correct information. Prior-confirmation and receipt-claim conflicts go to `review_required`.

### 10.7 Actual implementation flow

The actual `PaymentFinalizationService.applyTerminalVerification()` executes in this order:

```java
@Transactional
public FinalizationResult applyTerminalVerification(
        Long verificationId,
        NormalizedVerifyEtResult result,
        ResultSource source) {

    // Step 1: Lock verification and payment rows (pessimistic write)
    PaymentVerification verification = paymentVerificationRepository.lockById(verificationId);
    Payment payment = paymentRepository.lockById(verification.getPayment().getId());

    // Step 2: Guard terminal payment statuses
    switch (payment.getStatus()) {
        case "succeeded" -> { return FinalizationResult.alreadyApplied(); }
        case "expired"   -> { return FinalizationResult.expired("payment_already_expired"); }
        case "failed"    -> { return FinalizationResult.failed("payment_already_failed"); }
        case "review_required" -> { return FinalizationResult.reviewRequired("payment_under_review"); }
    }
    if (verification.isTerminalApplied()) {
        return FinalizationResult.alreadyApplied();
    }

    // Step 3: Persist latest result for audit before any decision
    persistLatestResult(verification, result, source);

    // Step 4: Not terminal yet — keep pending
    if (!result.isTerminal()) {
        verification.setProviderProcessingStatus(result.getProcessingStatus());
        return FinalizationResult.pending();
    }

    Instant dbNow = Instant.now();

    // Step 5: Provider-reported failure — retryable, keep payment pending
    if (!result.isSuccessful()) {
        finalizeRetryable(verification, dbNow, result.getProcessingStatus(), result.getErrorCode());
        return FinalizationResult.retryableFailure(result.getErrorCode());
    }

    // Step 6: Expiry checks (deadline, verification time, transfer age, future timestamp)
    ExpiryDecision expiry = evaluateExpiry(payment, verification,
            result.getProviderTransactionAt(), dbNow);
    if (expiry.isExpired()) {
        finalizeExpired(payment, verification, expiry.getReason(), dbNow);
        return FinalizationResult.expired(expiry.getReason());
    }
    if (expiry.requiresReview()) {
        finalizeReview(payment, verification, expiry.getReason(), Map.of());
        return FinalizationResult.reviewRequired(expiry.getReason());
    }

    // Step 7: Failed policy (amount, currency, settlement) — payment failed, receipt unclaimed
    String failedPolicy = checkFailedPolicy(payment, result);
    if (failedPolicy != null) {
        finalizeFailedPolicy(payment, verification, failedPolicy, dbNow);
        return FinalizationResult.failed(failedPolicy);
    }

    // Step 8: Retryable policy (bank mismatch) — keep payment pending
    String retryableFailure = checkRetryablePolicy(payment, verification, result);
    if (retryableFailure != null) {
        finalizeRetryable(verification, dbNow, "completed", retryableFailure);
        return FinalizationResult.retryableFailure(retryableFailure);
    }

    // Step 9: Permanent policy (prior confirmation) — review_required
    String permanentFailure = checkPermanentPolicy(result);
    if (permanentFailure != null) {
        finalizeReview(payment, verification, permanentFailure, Map.of());
        return FinalizationResult.reviewRequired(permanentFailure);
    }

    // Step 10: Validate receipt identifier exists
    String canonicalTxId = result.canonicalTransactionId();
    if (canonicalTxId == null || canonicalTxId.isBlank()) {
        finalizeRetryable(verification, dbNow, "completed", "missing_receipt_identifier");
        return FinalizationResult.retryableFailure("missing_receipt_identifier");
    }

    // Step 11: Pre-check receipt ownership
    Optional<Payment> existingHolder = paymentRepository
            .findByProviderTransactionIdAndPaymentMethodRef_Id(canonicalTxId, paymentMethodId);
    if (existingHolder.isPresent() && !existingHolder.get().getId().equals(payment.getId())) {
        String conflict = classifyReceiptConflict(existingHolder.get());
        finalizeReview(payment, verification, conflict,
                Map.of("conflictingPaymentId", existingHolder.get().getId()));
        return FinalizationResult.reviewRequired(conflict);
    }

    // Step 12: Atomically claim receipt, finalize payment, create entitlement
    try {
        payment.setProviderTransactionId(canonicalTxId);
        payment.setGatewayReference(result.getRequestId());
        payment.setStatus("succeeded");
        payment.setPaidAt(dbNow);
        payment.setVerificationCompletedAt(dbNow);

        verification.setCanonicalTransactionId(canonicalTxId);
        verification.setTerminalOutcome("auto_succeeded");
        verification.setTerminalAppliedAt(dbNow);
        verification.setCompletedAt(dbNow);
        verification.setProviderProcessingStatus("completed");

        Entitlement entitlement = activateOrExtendEntitlement(payment, dbNow);
        payment.setEntitlement(entitlement);

        paymentRepository.save(payment);
        paymentVerificationRepository.save(verification);
        return FinalizationResult.succeeded();

    } catch (DataIntegrityViolationException dup) {
        // Race: another TX claimed this receipt between pre-check and save
        finalizeReview(payment, verification, "duplicate_receipt_consumed",
                Map.of("transactionId", canonicalTxId));
        return FinalizationResult.reviewRequired("duplicate_receipt_consumed");
    }
}
```

The transaction includes receipt claiming, entitlement mutation, payment success, and verification finalization. All four happen in the same `@Transactional` method or fail together.

---

## 11. Correct entitlement activation and renewal

A verified payment is not complete until the entitlement has been created or extended correctly.

### 11.1 Do this inside the same transaction as payment success

Use a transaction that locks:

1. `payment_verifications` row
2. parent `payments` row
3. current active entitlement for the user/jurisdiction

For a no-existing-entitlement race, use a transaction-scoped advisory lock keyed by `(user_id, jurisdiction_id)` or retry on the existing unique index:

```sql
ux_entitlements_one_active_per_user_jurisdiction
```

### 11.2 New subscription entitlement

For a new non-lifetime subscription:

```text
paidAt               = database clock timestamp
starts_at            = paidAt
current_period_start = paidAt
current_period_end   = paidAt + duration_months_snapshot calendar months
expires_at           = current_period_end
status               = active
purchase_type        = subscription
provider             = VERIFY_ET
amount               = payment.amount_minor / 100
currency             = payment.currency
```

Use calendar-month arithmetic in the jurisdiction billing timezone, not a fixed 30-day duration. Persist timestamps in UTC.

### 11.3 Early renewal / extension

If a user has an active, non-lifetime entitlement that expires in the future:

```text
renewalStart = existing.expires_at
newExpiresAt = renewalStart + payment.duration_months_snapshot calendar months
```

Update the existing active entitlement rather than inserting another active row. Keep the original `starts_at`; update:

```text
current_period_start = renewalStart
current_period_end   = newExpiresAt
expires_at           = newExpiresAt
subscription_package_id = payment.subscription_package_id
amount/currency/provider fields as appropriate for the latest paid term
```

This means an early renewal extends from the current expiration rather than shortening the customer's remaining time.

### 11.4 Expired or absent entitlement

If there is no active entitlement, or the existing one expired:

```text
renewalStart = paidAt
newExpiresAt = paidAt + duration_months_snapshot calendar months
```

Either reactivate/update the expired entitlement according to your audit policy or create a new row. The important rule is that exactly one active entitlement exists after commit.

### 11.5 Lifetime package

For a lifetime purchase:

```text
status               = active
purchase_type        = lifetime
starts_at            = paidAt (or preserve prior start on upgrade)
current_period_start = paidAt
current_period_end   = null
expires_at           = null
billing_period       = lifetime
```

If an active lifetime entitlement already exists, stop checkout before the user pays, unless the product has an explicit upgrade/refund rule.

### 11.6 Payment updates at commit

At the end of the same transaction:

```text
payments.status                    = succeeded
payments.paid_at                   = paidAt
payments.verification_completed_at = result.completedAt or paidAt
payments.entitlement_id            = active entitlement ID
payments.provider_transaction_id   = canonical transaction ID
payments.gateway_reference         = Verify.et requestId
```

---

## 12. Retry, expiry, and manual-review behavior

### 12.1 Retryable customer errors

Keep parent status `verification_pending` and show a correction message for:

- invalid/malformed reference
- wrong reference entered for the selected bank
- phone/suffix validation error
- provider returns `verified = false` because the receipt cannot be found

The user can submit again if:

```text
payment_expires_at > now()
no active provider attempt exists
payment.status == verification_pending
```

### 12.2 Manual-review cases

Set `review_required` and block new automatic submissions for:

- duplicate/previously-confirmed receipt (`duplicate_receipt_confirmed_before`)
- receipt already claimed by another payment (`duplicate_receipt_consumed` / `receipt_already_processing`)
- missing provider transaction timestamp (`missing_provider_transaction_timestamp`)
- provider timestamp in the future (`provider_timestamp_in_future`)

Set `failed` (receipt stays unclaimed for reuse) for:

- settlement mismatch or ambiguous settlement account
- amount mismatch
- currency mismatch
- settlement confidence insufficient

Keep `verification_pending` (retryable) for:

- bank mismatch on completed result
- missing receipt identifier

Admin review must save `reviewed_by`, `reviewed_at`, and `review_note`. A human should not override an unmatched settlement result without independently reconciling the actual bank/wallet transaction.

### 12.3 Expiry policy

Use `app.billing.max-transfer-age-hours` instead of the previous day-based setting. At creation, persist a frozen deadline in `payments.payment_expires_at`; do not recalculate it after a configuration change.

- Reject a new verification submission when `db_now >= payment_expires_at`. In the same locked transaction, set `payments.status = expired`, `expired_at = db_now`, and `verification_failure_code = payment_deadline_elapsed`.
- For any terminal Verify.et response, calculate the provider transaction age using the actual transfer timestamp and reject automatic success when `db_now - providerTransactionAt >= max-transfer-age-hours`. Set the parent payment to `expired`.
- A missing or unreliable provider transaction timestamp becomes `review_required`, not `succeeded`.
- A provider transaction timestamp materially in the future (beyond 5-minute clock skew) becomes `review_required`, not `succeeded`.
- A payment that is already `expired` must never move to `succeeded`; staff must create a new payment or perform a separately audited exceptional process.

The exact acceptance rule is:

```text
verification.createdAt < payment_expires_at
and db_now < payment_expires_at
and providerTransactionAt is present
and db_now < providerTransactionAt + maxTransferAgeHours
and providerTransactionAt <= db_now + 5min (clock skew tolerance)
```

> **Note:** The implementation does not currently enforce `providerTransactionAt >= payment.created_at`. This check was recommended in the original guide but is not present in the code.

---

## 13. Webhook processing and reconciliation

The implementation uses synchronous webhook processing (no separate worker queue) and a scheduled reconciliation poller.

### 13.1 Webhook event state transitions

`BillingWebhookService.processVerifyEtWebhook()` processes events synchronously within the HTTP request:

```text
received -> processed
         -> failed (exception during processing)
         -> (duplicate delivery ignored via DataIntegrityViolationException)
```

The `WebhookEvent` row is persisted first with `processingStatus = "received"`, then `processVerifyEtEvent()` is called in the same method. On success, `processingStatus = "processed"` and `processedAt` is set. On failure, `processingStatus = "failed"` and `errorMessage` is set.

There is no separate worker queue or `FOR UPDATE SKIP LOCKED` pattern — processing happens inline.

### 13.2 Reconciliation scheduler

`VerifyEtReconciliationScheduler` runs on `@Scheduled(fixedDelayString = "${verify-et.reconciliation-interval-ms:120000}")` (default 2 minutes):

1. Skip if `!verifyEtAdapter.isConfigured()`.
2. Find `PaymentVerification` rows in `submitted`, `queued`, `running`, or `unknown` status, older than `stale-after-minutes` (default 10), with no `terminalAppliedAt`.
3. For rows with no `verifyRequestId`: mark as `abandoned_no_request_id` and set `terminalAppliedAt`.
4. For rows older than `max-age-hours` (default 48): mark as `abandoned` and set `terminalAppliedAt`.
5. For rows with a `verifyRequestId`: call `verifyEtAdapter.fetchResult(requestId)`.
   - If terminal, call `applyTerminalVerification(...)` with `ResultSource.POLLER`.
   - If not terminal, update `providerProcessingStatus` if changed.
6. Exceptions per-row are caught and logged; processing continues with the next row.

### 13.3 Active poller (implemented but not wired)

`VerifyEtActivePoller` implements async polling with exponential backoff for queued results:

- `@Async` method `pollUntilTerminalOrTimeout(verificationId, requestId)`
- Initial delay: `active-poll-initial-delay-ms` (default 5000ms)
- Backoff multiplier: `active-poll-backoff-multiplier` (default 2.0)
- Max duration: `active-poll-max-duration-minutes` (default 15min)
- Max delay: `active-poll-max-delay-ms` (default 300000ms = 5min)
- On terminal result: calls `applyTerminalVerification(...)` with `ResultSource.POLLER`
- On timeout: marks payment as `review_required` with `verificationFailureCode = queued_timeout`

> **Note:** `VerifyEtActivePoller` is implemented but `pollUntilTerminalOrTimeout()` is not currently called from `BillingService.submitPaymentVerification()` or anywhere else. The reconciliation scheduler is the active recovery path for queued attempts.

---

## 14. Minimal error messages for customers

Do not show settlement account numbers, full sender names, raw provider exceptions, or internal IDs.

| Internal reason | Safe customer message |
|---|---|
| `retryable_failure` | "We could not verify this reference. Check the selected payment method and transaction information, then try again." |
| `bank_mismatch` | "The selected bank does not match the bank on the receipt. Please select the correct bank and try again." |
| `missing_receipt_identifier` | "No transaction reference was found. Check your receipt and try again." |
| `wrong_currency` | "The payment currency does not match this subscription." |
| `amount_mismatch` | "The payment amount does not match this subscription." |
| `wrong_amount` | "The receipt is valid, but the payment was not sent to our registered account. Please contact support." |
| `settlement_ambiguous` | "The settlement account could not be uniquely identified. Please contact support." |
| `settlement_confidence_insufficient` | "The settlement match confidence is insufficient. Please contact support." |
| `duplicate_receipt_confirmed_before` | "This receipt has already been used and cannot be applied again." |
| `duplicate_receipt_consumed` | "This receipt has already been claimed by another payment. Please contact support." |
| `review_required` | "Your payment is under review. We will notify you once it is resolved." |
| `expired` | "This payment request expired. Please start a new payment." |
| `failed` | "The verification could not be completed. Please check your payment details and start a new payment." |

---

## 15. Tests required before production

### 15.1 Unit tests

- CBE Birr normalizes Ethiopian phone numbers correctly.
- frontend bank value cannot override stored payment-method provider code.
- money conversion accepts `30.00` and rejects imprecise amounts.
- `amount = 30` passes against `amount_minor = 3000`.
- Telebirr fee-inclusive `totalPaidAmount = 31` does not cause false mismatch when settled amount is `30`.
- `settlementAccountMatch.matched = false` results in `failed` (not `review_required`).
- `settlementAccountMatch.ambiguous = true` results in `failed`.
- `settlementAccountMatch` with low confidence results in `failed` (`settlement_confidence_insufficient`).
- `confirmationHistory.isFirstConfirmation = false` results in `review_required` (`duplicate_receipt_confirmed_before`).
- bank mismatch results in `retryable_failure` (payment stays `verification_pending`).
- missing receipt identifier results in `retryable_failure`.
- direct `200`, poller, and webhook calling finalization concurrently result in one entitlement and one claimed receipt.

### 15.2 Integration tests

- `200 Completed` success activates/extends entitlement exactly once.
- `202 Queued` stores request ID and leaves parent payment pending.
- valid webhook for `202` finalizes the right request.
- repeated webhook with the same `X-Webhook-Delivery-Id` returns 200 and changes nothing.
- a different webhook delivery for the same request ID does not double-credit.
- a webhook arriving after direct `200` does not double-credit.
- HTTP timeout retries the same Verify.et idempotency key.
- duplicate receipt unique index prevents a second payment from succeeding.
- amount, currency, and settlement mismatches go to `failed` (receipt unclaimed).
- bank mismatch goes to `retryable_failure` (payment stays `verification_pending`).
- confirmation-history prior confirmation goes to `review_required`.
- early renewal extends from existing `expires_at`.
- a lifetime entitlement never receives a new finite expiry.
- payment expiration blocks new submissions and atomically changes status to `expired`.
- payment created at 10:00 with `max-transfer-age-hours = 24` becomes expired at exactly 10:00 the following day.
- an otherwise valid receipt with a provider transaction timestamp older than the configured number of hours changes payment status to `expired` and never creates/extends an entitlement.
- a provider transaction timestamp materially in the future goes to `review_required`.
- a missing provider transaction timestamp goes to `review_required`.
- a configuration change after checkout does not change a persisted `payment_expires_at`.

### 15.3 Provider endpoint test

Use Verify.et's test-webhook endpoint against a staging HTTPS URL. Confirm that the application:

- accepts valid delivery headers
- records one `webhook_events` row
- acknowledges promptly
- does not accidentally credit a synthetic/unknown request ID
- verifies HMAC once the secret is configured

---

## 16. Implementation reference

All steps below are already implemented in the codebase. This section maps concepts to actual classes and files.

| Concept | Implementation |
|---|---|
| Configuration properties | `VerifyEtProperties` (prefix `verify-et`), `BillingProperties` (prefix `app.billing`) |
| REST API endpoints | `BillingController` — `POST /payments/manual`, `POST /payments/{ref}/verify`, `POST /payments/verify` |
| Webhook endpoint | `BillingWebhookController` — `POST /api/v1/webhooks/billing/verify-et` |
| Payment creation + verification submission | `BillingService.createManualPayment()`, `BillingService.submitPaymentVerification()`, `BillingService.submitVerification()` |
| Verify.et API integration | `VerifyEtAdapter` — `submitVerification()`, `fetchResult()`, `buildBankPayload()`, `normalizeResponse()` |
| Normalized result DTO | `NormalizedVerifyEtResult` — fields, `isTerminal()`, `isQueued()`, `isSuccessful()`, `canonicalTransactionId()`, `effectiveSettledAmount()` |
| Settlement match DTO | `SettlementAccountMatch` — `isStrictlyMatched()` |
| Confirmation history DTO | `ConfirmationHistory` — `indicatesPriorConfirmation()` |
| Webhook processing | `BillingWebhookService` — `processVerifyEtWebhook()`, `processVerifyEtEvent()` |
| Terminal-result evaluator | `PaymentFinalizationService` — `applyTerminalVerification()`, `checkFailedPolicy()`, `checkRetryablePolicy()`, `checkPermanentPolicy()`, `evaluateExpiry()` |
| Finalization result | `FinalizationResult` — outcomes: `SUCCEEDED`, `PENDING`, `EXPIRED`, `REVIEW_REQUIRED`, `RETRYABLE_FAILURE`, `ALREADY_APPLIED`, `FAILED` |
| Reconciliation scheduler | `VerifyEtReconciliationScheduler` — `@Scheduled` `reconcileActiveAttempts()` |
| Active poller (not wired) | `VerifyEtActivePoller` — `@Async` `pollUntilTerminalOrTimeout()` |
| Request DTOs | `CreateManualPaymentRequest`, `SubmitManualVerificationRequest`, `SubmitVerificationRequest` |
| Response DTO | `VerificationSubmissionResponse` |
| Verification entity | `PaymentVerification` — `providerProcessingStatus`, `terminalAppliedAt`, `terminalOutcome`, `canonicalTransactionId` |
| Verification repository | `PaymentVerificationRepository` — `lockById()`, `findByVerifyRequestId()`, `findActiveAttemptByPaymentId()`, `findStaleActiveAttempts()` |

---

## 17. Final acceptance rule

The backend may auto-mark a manual-transfer payment as `succeeded` only when this boolean expression is true:

```text
isTerminalCompleted
&& verified
&& providerStatusIsSuccess
&& providerBankMatchesFrozenMethod
&& providerAmountEqualsFrozenPaymentAmount
&& settledAmountHasExactly2DecimalPlaces
&& databaseNowBeforeFrozenPaymentExpiry
&& verificationCreatedAtBeforePaymentExpiry
&& providerTransactionAtIsPresent
&& providerTransactionAgeBelowConfiguredMaxTransferAgeHours
&& providerTransactionAtNotInFutureBeyondClockSkew
&& effectiveCurrencyEqualsETB
&& settlementMatched
&& !settlementAmbiguous
&& settlementConfidenceIsHighOrExact
&& settlementCandidateCountIsNullOrOne
&& receiptNotAlreadyClaimed
&& receiptNotPreviouslyConfirmedWhenHistoryExists
&& canonicalTransactionIdIsPresent
```

Everything else must remain retryable (`verification_pending`), become `review_required`, become terminal `expired`, or become `failed`—but must never create or extend an entitlement automatically.

**Outcome summary by failure category:**

- **`retryable_failure`** (payment stays `verification_pending`): provider failure, bank mismatch, missing receipt identifier
- **`failed`** (receipt unclaimed, user starts new payment): wrong currency, amount mismatch, settlement unmatched, settlement ambiguous, settlement confidence insufficient, missing settlement match, missing/imprecise settled amount
- **`review_required`**: duplicate receipt confirmed before, duplicate receipt consumed, missing provider timestamp, provider timestamp in future
- **`expired`**: payment deadline elapsed, verification submitted after deadline, transfer too old
