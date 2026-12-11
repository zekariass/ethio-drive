# Manual Transfer Verification Flow via Verify.et

## Overview

This document describes the end-to-end flow for verifying manual bank/mobile-money transfer payments using the Verify.et API. The user makes a payment outside the platform (e.g., Telebirr, CBE, CBE Birr, M-Pesa), then submits their receipt/reference number. The backend calls Verify.et to confirm the transfer details (amount, settlement account, currency, timestamp) and finalizes the payment automatically or routes it for manual review.

---

## Endpoints Involved

### Our API endpoints (authenticated, under `/api/v1/billing`)

| Endpoint | Method | Purpose |
|---|---|---|
| `/manual-transfer/options?jurisdictionId=` | GET | Returns available manual transfer payment methods + subscription packages for a jurisdiction |
| `/payments/manual` | POST | Creates a manual-transfer payment with a frozen expiry window. Returns a `paymentReference`. |
| `/payments/{paymentReference}/verify` | POST | Submits the user's receipt/reference number against an existing payment. Calls Verify.et and returns a terminal or queued result. |
| `/payments/verify` | POST | **(Legacy)** Creates a payment and immediately submits a Verify.et check in one call. Prefer the split `manual` + `verify` flow. |
| `/payments/{id}` | GET | Check payment status by ID |
| `/payments/reference/{reference}` | GET | Check payment status by payment reference |

### Verify.et external API

| Endpoint | Method | Purpose |
|---|---|---|
| `{base-url}/api/verify?waitMs=5000` | POST | Submit a verification request. Synchronously waits up to `waitMs` for a result. Returns **200** (terminal) or **202** (queued). |
| `{base-url}/api/verify/{requestId}` | GET | Fetch the current result of a previously submitted verification by its `requestId`. |

### Our webhook receiver (unauthenticated, under `/api/v1/webhooks/billing`)

| Endpoint | Method | Purpose |
|---|---|---|
| `/verify-et` | POST | Receives async webhook deliveries from Verify.et when a queued verification completes. |

---

## Step-by-Step Flow

### Step 1 — User browses manual transfer options

**`GET /api/v1/billing/manual-transfer/options?jurisdictionId={id}`**

Returns the list of active `MANUAL_TRANSFER` payment methods (Telebirr, CBE Bank Transfer, CBE Birr, M-Pesa, etc.) with their display instructions and verification form fields, plus the available subscription packages for that jurisdiction.

### Step 2 — User creates a manual transfer payment

**`POST /api/v1/billing/payments/manual`**

Body: `paymentMethodId`, `subscriptionPackageId`, optional `idempotencyKey`.

- Validates that the payment method is active and belongs to the same jurisdiction as the package.
- Creates a payment in `verification_pending` status with a frozen `expiresAt` timestamp.
- Returns a `paymentReference` that the user will use in the next step.

### Step 3 — User submits their receipt/reference number

**`POST /api/v1/billing/payments/{paymentReference}/verify`**

Body: `reference` (the receipt/transaction number), optional `accountSuffix`, `phoneNumber`, `additionalFields`, `submissionKey`.

This is the core step. The backend:

1. **Validates** the payment is owned by the user, is a `MANUAL_TRANSFER`, is not already succeeded/expired, and has not passed its expiry window.
2. **Deduplicates** by `submissionKey` — if this submission was already processed, returns the existing result.
3. **Rejects** if another verification attempt is already in progress for this payment.
4. **Builds a bank-specific payload** for Verify.et based on the payment method's bank code:
   - **CBE** → `{ bank: "cbe", referenceNumber, accountSuffix? }`
   - **Telebirr** → `{ bank: "telebirr", reference }`
   - **CBE Birr** → `{ bank: "cbebirr", receiptNumber, phoneNumber? }`
   - **M-Pesa** → `{ bank: "mpesa", reference }`
   - **BOA** → `{ bank: "boa", referenceNumber, accountSuffix? }`
5. **Calls Verify.et** → `POST {base-url}/api/verify?waitMs=5000`
   - Headers: `x-api-key`, `Idempotency-Key`, `x-webhook-url`
   - Body: bank payload + `webhookUrl` (our webhook endpoint)
6. **Handles the response** — two paths:

#### Path A — Terminal result (HTTP 200)

Verify.et returned a completed verification within the `waitMs` window. The result is immediately passed to **finalization** (Step 5). The API response includes the final payment status (`succeeded`, `failed`, `expired`, or `review_required`).

#### Path B — Queued result (HTTP 202)

Verify.et queued the request and returned a `requestId`. The payment stays in `verification_pending`. Finalization will happen later via one of the async paths (Step 4 or Step 6). The API response returns HTTP 202 with a message indicating the verification is pending.

---

### Step 4 — Verify.et webhook delivery (async path 1)

**`POST /api/v1/webhooks/billing/verify-et`**

When Verify.et finishes processing a queued verification, it delivers a webhook to our endpoint.

**Headers received:**
- `X-Webhook-Delivery-Id` — unique delivery ID (used for idempotency / deduplication)
- `X-Webhook-Signature` — optional HMAC-SHA256 signature (`sha256=...`)
- `X-Webhook-Event` — event type (e.g., `verification.result`)
- `X-Webhook-Timestamp` — timestamp (used in signature verification)
- `X-Webhook-Test` — test-mode flag

**Processing:**
1. **Deduplicates** by `X-Webhook-Delivery-Id` — duplicate deliveries are silently ignored.
2. **Verifies HMAC signature** if a signing secret is configured. If signature is required but missing/invalid → rejected with 401.
3. **Extracts `requestId`** from the webhook payload and correlates it to the existing verification attempt.
4. **Skips** if the verification is already finalized (terminal applied).
5. **Resolves the result**:
   - If the webhook signature was verified → parses the result directly from the webhook payload.
   - If unsigned (the default) → **re-fetches** the result from Verify.et via `GET {base-url}/api/verify/{requestId}` to ensure the data is authoritative and not tampered.
6. If the result is **terminal** → passes to **finalization** (Step 5).
7. If still **not terminal** → skips (waits for the next webhook or reconciliation).

---

### Step 5 — Finalization (shared by all paths)

All three paths — direct response (Step 3A), webhook (Step 4), and reconciliation/poller (Step 6) — converge here.

**`PaymentFinalizationService.applyTerminalVerification()`**

The finalization applies the following checks in order. The first check that fails determines the outcome:

1. **Guard — already terminal**: If the payment is already `succeeded`, `expired`, `failed`, or `review_required`, exit idempotently.
2. **Persist latest result**: Stores the full Verify.et response payload for audit.
3. **Not terminal yet**: If the result is not terminal, keep the payment pending and return.
4. **Provider failure**: If Verify.et itself reported a failure (not a verification failure, but an API/processing error), mark as retryable — payment stays pending, user can resubmit.
5. **Expiry checks**:
   - Payment deadline elapsed → `expired`
   - Verification submitted after payment deadline → `expired`
   - Transfer timestamp missing → `review_required`
   - Transfer too old (beyond max-transfer-age) → `expired`
   - Transfer timestamp in the future → `review_required`
6. **Failed policy checks** (hard failures — payment set to `failed`, receipt stays unclaimed/reusable):
   - Wrong currency (only ETB accepted) → `failed`
   - Amount mismatch → `failed`
   - Settlement account not matched → `failed`
   - Settlement ambiguous → `failed`
   - Settlement confidence insufficient → `failed`
7. **Retryable policy checks** (soft failures — payment stays pending, user can resubmit with a different receipt):
   - Bank mismatch (receipt belongs to a different bank than the payment method) → retryable
   - Missing receipt identifier → retryable
8. **Permanent policy check** (requires admin review):
   - Receipt was previously confirmed on Verify.et platform (fraud signal) → `review_required`
9. **Receipt ownership pre-check**: If the receipt is already associated with another payment on the same payment method:
   - Already succeeded → `review_required` (duplicate receipt consumed)
   - In progress → `review_required` (receipt already processing)
   - Otherwise → `review_required` (duplicate receipt prior payment)
10. **Atomic claim + finalize**: If all checks pass:
    - Claims the receipt (sets `providerTransactionId`)
    - Sets payment to `succeeded`
    - Creates or renews the user's entitlement (extends if active, creates new if expired/none)
11. **Race condition handling**: If another transaction claimed the same receipt between the pre-check and the claim:
    - If we won the race → idempotent success
    - If we lost → `review_required` (duplicate receipt consumed)

**Final payment statuses:**

| Status | Meaning |
|---|---|
| `succeeded` | Verification passed all checks, entitlement activated |
| `failed` | Hard policy failure (wrong amount/currency/settlement). Receipt unclaimed. User must start a new payment. |
| `expired` | Payment window or transfer age exceeded |
| `review_required` | Needs manual admin review (ambiguous, duplicate receipt, race condition, fraud signal, timeout) |
| `verification_pending` | Still waiting for Verify.et to return a terminal result |

---

### Step 6 — Reconciliation scheduler (async path 2, safety net)

A scheduled job runs every 2 minutes (`verify-et.reconciliation-interval-ms`) as a fallback for any queued verifications that never received a webhook.

1. **Finds stale active attempts** — verifications with no terminal result that haven't been updated in the last N minutes (`staleAfterMinutes`).
2. **For each stale attempt**:
   - If no `requestId` was ever stored → mark as abandoned.
   - If older than `maxAgeHours` (48h) → mark as abandoned.
   - Otherwise → re-fetches from Verify.et: `GET {base-url}/api/verify/{requestId}`
     - If terminal → passes to **finalization** (Step 5).
     - If still not terminal → updates the processing status and continues waiting.

---

### Step 7 — Active poller (async path 3, defined but not currently wired)

An async backoff poller (`VerifyEtActivePoller.pollUntilTerminalOrTimeout`) is available but not currently invoked from the submission flow. It is designed to:

1. Poll `GET {base-url}/api/verify/{requestId}` with exponential backoff (initial 5s, multiplier 2x, max delay 5min).
2. Run for up to 15 minutes.
3. If a terminal result is received → pass to **finalization** (Step 5).
4. If timeout → mark the payment as `review_required` with failure code `queued_timeout`.

---

## Sequence Diagram (Text)

```
User            Our Backend          Verify.et API        Webhook
 |                  |                     |                   |
 |--GET options---->|                     |                   |
 |<--methods+pkg----|                     |                   |
 |                  |                     |                   |
 |--POST /manual-->|                     |                   |
 |<--paymentRef----|                     |                   |
 |                  |                     |                   |
 |--POST /verify-->|                     |                   |
 |                  |--POST /api/verify-->|                   |
 |                  |  ?waitMs=5000       |                   |
 |                  |<-----200 (terminal)-|                   |
 |                  |  OR                 |                   |
 |                  |<-----202 (queued)---|                   |
 |<--200 + status---|                     |                   |
 |                  |                     |                   |
 |  (if 202)        |                     |--webhook delivery->|
 |                  |<--POST /verify-et---|  (to our webhook) |
 |                  |--GET /api/verify/{id}->|                 |
 |                  |<-----result---------|                   |
 |                  |--> finalize -------->|                   |
 |                  |                     |                   |
 |  (if no webhook) |                     |                   |
 |                  |--scheduled recon---->|                   |
 |                  |  GET /api/verify/{id}|                   |
 |                  |<-----result---------|                   |
 |                  |--> finalize -------->|                   |
```

---

## Configuration Properties

| Property | Default | Purpose |
|---|---|---|
| `verify-et.base-url` | `https://verify.et` | Verify.et API base URL |
| `verify-et.api-key` | (empty) | API key sent as `x-api-key` header |
| `verify-et.wait-ms` | `5000` | Synchronous wait in the initial POST |
| `verify-et.webhook-path` | `/api/v1/webhooks/billing/verify-et` | Our webhook endpoint path |
| `verify-et.webhook-signing-secret` | (empty) | HMAC-SHA256 secret for webhook signature verification |
| `verify-et.require-webhook-signature` | `false` | Reject unsigned webhooks if true |
| `verify-et.stale-after-minutes` | `10` | Reconciliation: attempts stale after this many minutes |
| `verify-et.max-age-hours` | `48` | Reconciliation: abandon attempts older than this |
| `verify-et.reconciliation-interval-ms` | `120000` | Reconciliation scheduler interval (2 min) |
| `verify-et.active-poll-initial-delay-ms` | `5000` | Active poller: initial delay |
| `verify-et.active-poll-backoff-multiplier` | `2.0` | Active poller: exponential backoff multiplier |
| `verify-et.active-poll-max-duration-minutes` | `15` | Active poller: max polling duration |
| `verify-et.active-poll-max-delay-ms` | `300000` | Active poller: max delay between polls (5 min) |
| `app.backend-base-url` | (empty) | Our backend's public base URL, used to construct the webhook URL |
