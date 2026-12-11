# Payment & Billing API Documentation

> **Base URL**: `/api/v1`
> **Auth**: All endpoints (except webhook) require `Authorization: Bearer <JWT>` header.
> **Response wrapper**: All responses use `ApiResponse<T>`:
> ```json
> { "success": true, "data": T, "message": "optional string" }
> ```
> On error:
> ```json
> { "success": false, "error": { "code": "ERROR_CODE", "message": "description" } }
> ```

---

## Table of Contents

1. [Overview & Payment Flow](#overview--payment-flow)
2. [Public Billing Endpoints](#public-billing-endpoints)
   - [Get Payment Channels](#1-get-payment-channels)
   - [Get Manual Transfer Options](#2-get-manual-transfer-options)
   - [Get Manual Transfer Methods](#3-get-manual-transfer-methods)
   - [Get Subscription Packages](#3b-get-subscription-packages)
   - [Create Online Payment](#4-create-online-payment)
   - [Submit Manual Transfer Verification](#5-submit-manual-transfer-verification)
   - [Get Payment by ID](#6-get-payment-by-id)
   - [Get Payment by Reference](#7-get-payment-by-reference)
   - [Get Payment History](#8-get-payment-history)
3. [Webhook Endpoint](#webhook-endpoint)
4. [Admin Billing Endpoints](#admin-billing-endpoints)
   - [List Payments for Review](#1-list-payments-for-review)
   - [Approve Payment](#2-approve-payment)
   - [Reject Payment](#3-reject-payment)
5. [Payment Status Reference](#payment-status-reference)
6. [Verification Params by Method](#verification-params-by-method)
7. [Data Models](#data-models)

---

## Overview & Payment Flow

The payment system supports two **payment channels**:

| Channel | Description | Verification |
|---------|-------------|-------------|
| `ONLINE_PAYMENT` | Pay via hosted checkout (Chapa/ArifPay). Only one active online method is allowed globally (enforced by DB constraint). Backend auto-selects the active method. | Automatic (webhook) |
| `MANUAL_TRANSFER` | User sends money via bank/telebirr/mobile money, then submits a reference number. | Automatic (if verifier configured) or Admin review |

### Flow 1: Online Payment (Chapa/ArifPay)

```
1. GET  /api/v1/billing/channels?jurisdictionId={id}
   → Frontend shows available channels (ONLINE_PAYMENT, MANUAL_TRANSFER)

2. User selects ONLINE_PAYMENT channel
   → GET /api/v1/jurisdictions/{jurisdictionId}/subscription-packages
   → Frontend displays available subscription packages with pricing

3. User selects a specific package
   → POST /api/v1/billing/payments
   Body: { subscriptionPackageId, successUrl, cancelUrl }
   → Backend auto-selects the active online payment method (e.g., Chapa or ArifPay)
   → Backend creates a payment record in the payments table with status "initiated"
   → Backend requests checkout URL from the gateway (Chapa/ArifPay)

4. If gateway returns success:
   → Backend updates payment status from "initiated" → "pending"
   → Returns { checkoutUrl, paymentReference, status: "pending" }
   → Frontend redirects user to checkoutUrl

   If gateway returns failure:
   → Backend updates payment status from "initiated" → "failed"
   → Returns error response (400 Bad Request)

5. User completes payment on the gateway's hosted checkout page
   → Gateway redirects user back to successUrl / cancelUrl
   → Gateway sends webhook to backend (automatic, asynchronous)

6. Frontend polls for status updates:
   → GET /api/v1/billing/payments/{id}
   → Status transitions: "pending" → "succeeded" | "failed"
   → When status = "succeeded", entitlement is created automatically by the webhook handler

7. If user cancels or payment fails:
   → Payment status becomes "failed"
   → User can create a new payment with a different/new idempotency key
```

> **Note**: There is no need to call GET /methods for ONLINE_PAYMENT. The backend automatically identifies the active online method from configuration. The `successUrl` and `cancelUrl` are where the gateway redirects the user's browser after the checkout session ends — these are not API endpoints, they are frontend pages.

### Flow 2: Manual Transfer

```
1. GET  /api/v1/billing/channels?jurisdictionId={id}
   → Frontend shows available channels

2. GET  /api/v1/billing/manual-transfer/options?jurisdictionId={id}
   → Returns payment methods (with instructions + verification params) AND subscription packages
   → Frontend displays instructions and package prices so user knows what to pay

3. User sends money using the instructions shown (account number, bank, etc.)

4. POST /api/v1/billing/payments/verify
   Body: { subscriptionPackageId, paymentMethodId, referenceNumber, verificationData? }
   → Creates a payment record with status "verification_pending"
   → Saves reference number + verification data in the payment record

   Re-verification logic (same user, same reference number):
   → If existing payment is "succeeded" AND same method + same package:
     → Returns existing payment status (no duplicate)
   → If existing payment is "succeeded" AND different method or package:
     → Returns 400 error: cannot re-verify a succeeded payment with different params
   → If existing payment is NOT "succeeded" AND same method + same package:
     → Returns existing payment status (no duplicate)
   → If existing payment is NOT "succeeded" AND different method or package:
     → Updates the existing record with new method/package and re-verifies

   → If automatic verification is configured and succeeds:
     → Checks transfer date expiry (configurable, default 7 days)
     → If transfer date is older than configured max: status = "failed", message includes "older than N days"
     → Otherwise: status = "succeeded", entitlement created
   → If automatic verification fails:
     → status = "failed"
   → If no automatic verifier or verifier returns "pending":
     → status = "verification_pending", goes to admin queue

5. Admin reviews in admin panel:
   → POST /api/v1/admin/billing/payments/{id}/approve  → status = "succeeded", entitlement created
   → POST /api/v1/admin/billing/payments/{id}/reject   → status = "failed"

6. GET /api/v1/billing/payments/{id}
   → Frontend polls for status: "verification_pending" → "succeeded" | "failed"
```

> **Key difference from old flow**: There is no separate POST /payments step for MANUAL_TRANSFER. The payment record is created during the verify step itself, using the reference number submitted by the user.
>
> **Re-verification**: If a user made a mistake (wrong method or package), they can re-submit with the same reference number but different `paymentMethodId` or `subscriptionPackageId`. The existing payment record will be updated with the new info and re-verified. However, once a payment is `succeeded`, it cannot be re-verified with different params.
>
> **Transfer date expiry**: When automatic verification returns a transfer date, the backend checks if it's older than `app.billing.verification.max-transfer-age-days` (default: 7 days). If older, the payment is marked as `failed` with a message about the transfer being too old.

---

## Public Billing Endpoints

**Base path**: `/api/v1/billing`
**Auth**: Bearer JWT (user)

---

### 1. Get Payment Channels

Returns the two payment channels and whether each is available for the given jurisdiction.

```
GET /api/v1/billing/channels?jurisdictionId={id}
```

**Query Parameters**

| Param | Type | Required | Description |
|-------|------|----------|-------------|
| `jurisdictionId` | Long | Yes | Jurisdiction ID |

**Response** `200 OK`

```json
{
  "success": true,
  "data": [
    {
      "channel": "ONLINE_PAYMENT",
      "displayName": "Online Payment",
      "available": true
    },
    {
      "channel": "MANUAL_TRANSFER",
      "displayName": "Manual Transfer",
      "available": true
    }
  ]
}
```

**Response Fields**

| Field | Type | Description |
|-------|------|-------------|
| `channel` | String | `ONLINE_PAYMENT` or `MANUAL_TRANSFER` |
| `displayName` | String | Human-readable name |
| `available` | Boolean | Whether at least one active method exists for this channel in the jurisdiction |

---

### 2. Get Manual Transfer Options

Returns available manual transfer payment methods AND subscription packages for a jurisdiction in a single call. Use this when the user selects `MANUAL_TRANSFER` channel — it gives you everything needed to display instructions and pricing.

```
GET /api/v1/billing/manual-transfer/options?jurisdictionId={id}
```

**Query Parameters**

| Param | Type | Required | Description |
|-------|------|----------|-------------|
| `jurisdictionId` | Long | Yes | Jurisdiction ID |

**Response** `200 OK`

```json
{
  "success": true,
  "data": {
    "paymentMethods": [
      {
        "id": 2,
        "code": "TELEBIRR",
        "displayName": "Telebirr",
        "paymentChannel": "MANUAL_TRANSFER",
        "displayOrder": 1,
        "paymentInstructions": "<p>Send money to Telebirr account 0912345678 in the name of Qaliye Technology PLC.</p>",
        "verificationParams": [
          {
            "name": "transactionNumber",
            "label": "Transaction number",
            "type": "string",
            "required": true,
            "example": "TXN12345678"
          }
        ],
        "supportsOnlineVerification": true,
        "supportsManualReview": true
      },
      {
        "id": 3,
        "code": "CBE",
        "displayName": "CBE Bank Transfer",
        "paymentChannel": "MANUAL_TRANSFER",
        "displayOrder": 2,
        "paymentInstructions": "<p>Transfer to CBE account 1000123456789, Qaliye Technology PLC.</p>",
        "verificationParams": [
          {
            "name": "referenceNumber",
            "label": "Reference number",
            "type": "string",
            "required": true
          },
          {
            "name": "accountSuffix",
            "label": "Account suffix (8 digits)",
            "type": "string",
            "required": true,
            "min_length": 8,
            "max_length": 8
          }
        ],
        "supportsOnlineVerification": false,
        "supportsManualReview": true
      }
    ],
    "subscriptionPackages": [
      {
        "id": 5,
        "jurisdictionId": 1,
        "jurisdictionCode": "ET",
        "jurisdictionName": "Ethiopia",
        "code": "ET-1M",
        "name": "1 Month Subscription",
        "description": "Access for 1 month",
        "amountMinor": 5000,
        "amountMajor": 50.0,
        "currency": "ETB",
        "period": "1_MONTH",
        "periodDisplay": "1 Month",
        "isActive": true,
        "saleType": null,
        "saleValue": null,
        "saleExpireAt": null,
        "withTranslation": true,
        "createdAt": "2025-01-01T00:00:00Z",
        "updatedAt": "2025-01-01T00:00:00Z"
      }
    ]
  }
}
```

**Response Fields**

| Field | Type | Description |
|-------|------|-------------|
| `paymentMethods` | List | Available manual transfer payment methods |
| `paymentMethods[].id` | Long | Payment method ID (used in verify request) |
| `paymentMethods[].code` | String | Method code (e.g., `TELEBIRR`, `CBE`) |
| `paymentMethods[].displayName` | String | Human-readable name |
| `paymentMethods[].paymentChannel` | String | Always `MANUAL_TRANSFER` |
| `paymentMethods[].displayOrder` | Integer | Sort order |
| `paymentMethods[].paymentInstructions` | String | HTML content — display as-is to the user |
| `paymentMethods[].verificationParams` | List<Map> | Form field definitions for the verification form |
| `paymentMethods[].supportsOnlineVerification` | Boolean | Whether automatic verification is available |
| `paymentMethods[].supportsManualReview` | Boolean | Whether admin review is available |
| `subscriptionPackages` | List | Available subscription packages with pricing |
| `subscriptionPackages[].id` | Long | Package ID (used in verify request) |
| `subscriptionPackages[].amountMinor` | Integer | Price in minor units (cents) |
| `subscriptionPackages[].amountMajor` | Double | Price in major units |
| `subscriptionPackages[].currency` | String | 3-letter ISO currency code |
| `subscriptionPackages[].period` | String | Billing period (e.g., `1_MONTH`, `3_MONTHS`, `1_YEAR`, `LIFETIME`) |
| `subscriptionPackages[].periodDisplay` | String | Human-readable period |
| `subscriptionPackages[].withTranslation` | Boolean | Whether package includes translation feature |

> **Frontend note**: Use `verificationParams` from each method to dynamically render a form for the user to input their transaction reference. `paymentInstructions` is HTML content to display as-is. Use `subscriptionPackages` to show pricing.

---

### 3. Get Manual Transfer Methods

Returns available `MANUAL_TRANSFER` payment methods for a jurisdiction. Use `/manual-transfer/options` instead if you also need subscription packages in one call.

```
GET /api/v1/billing/methods?jurisdictionId={id}
```

**Query Parameters**

| Param | Type | Required | Description |
|-------|------|----------|-------------|
| `jurisdictionId` | Long | Yes | Jurisdiction ID |

**Response** `200 OK`

```json
{
  "success": true,
  "data": [
    {
      "id": 2,
      "code": "TELEBIRR",
      "displayName": "Telebirr",
      "paymentChannel": "MANUAL_TRANSFER",
      "displayOrder": 1,
      "paymentInstructions": "<p>Send money to Telebirr account 0912345678...</p>",
      "verificationParams": [...],
      "supportsOnlineVerification": true,
      "supportsManualReview": true
    }
  ]
}
```

> **Note**: This endpoint only returns `MANUAL_TRANSFER` methods. Online payment methods are not exposed — the backend auto-selects the active one during payment creation.

---

### 3b. Get Subscription Packages

Returns all active subscription packages for a jurisdiction. Use this when the user selects `ONLINE_PAYMENT` channel to show available packages with pricing.

```
GET /api/v1/jurisdictions/{jurisdictionId}/subscription-packages
```

**Path Parameters**

| Param | Type | Description |
|-------|------|-------------|
| `jurisdictionId` | Long | Jurisdiction ID |

**Response** `200 OK`

```json
{
  "success": true,
  "data": [
    {
      "id": 5,
      "jurisdictionId": 1,
      "jurisdictionCode": "ET",
      "jurisdictionName": "Ethiopia",
      "code": "ET-1M",
      "name": "1 Month Subscription",
      "description": "Access for 1 month",
      "amountMinor": 5000,
      "amountMajor": 50.0,
      "currency": "ETB",
      "period": "1_MONTH",
      "periodDisplay": "1 Month",
      "isActive": true,
      "saleType": null,
      "saleValue": null,
      "saleExpireAt": null,
      "withTranslation": true,
      "createdAt": "2025-01-01T00:00:00Z",
      "updatedAt": "2025-01-01T00:00:00Z"
    }
  ]
}
```

> **Frontend note**: The user picks a package from this list, then calls POST `/api/v1/billing/payments` with the chosen `subscriptionPackageId`. For manual transfer, use `/manual-transfer/options` instead which returns both packages and methods in one call.

---

### 4. Create Online Payment

Creates a new online payment for a subscription package. The backend:

1. Validates the subscription package and auto-selects the active online payment method (enforced globally unique by DB constraint).
2. Creates a payment record in the `payments` table with status `initiated`.
3. Requests a checkout URL from the gateway (Chapa/ArifPay).
4. If the gateway returns success: updates the payment status to `pending` and returns the checkout URL.
5. If the gateway returns failure: updates the payment status to `failed` and returns a 400 error.

```
POST /api/v1/billing/payments
```

**Request Body**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `subscriptionPackageId` | Long | Yes | ID of the subscription package to purchase |
| `idempotencyKey` | String | No | Client-generated unique key to prevent duplicate payments |
| `successUrl` | String | No (recommended) | Redirect URL after successful payment |
| `cancelUrl` | String | No (recommended) | Redirect URL if user cancels |
| `callbackUrl` | String | No | Override webhook callback URL |

**Example Request**

```json
{
  "subscriptionPackageId": 5,
  "successUrl": "https://app.example.com/payment/success",
  "cancelUrl": "https://app.example.com/payment/cancel",
  "idempotencyKey": "client-uuid-12345"
}
```

**Response** `201 Created` (gateway success — payment status is `pending`)

```json
{
  "success": true,
  "data": {
    "paymentId": 101,
    "paymentReference": "PAY-1700000000000-AB12CD34",
    "status": "pending",
    "paymentChannel": "ONLINE_PAYMENT",
    "paymentMethodCode": "CHAPA",
    "amountMinor": 5000,
    "currency": "ETB",
    "subscriptionPeriodSnapshot": "1_MONTH",
    "durationMonthsSnapshot": 1,
    "paymentInstructions": null,
    "checkoutUrl": "https://checkout.chapa.com/checkout/test-session-xyz",
    "gatewayReference": "chapa-session-xyz",
    "paymentExpiresAt": null,
    "verificationParams": null
  }
}
```

> **What happened internally**: The payment was first created with status `initiated`, then the gateway was contacted. On success, the status was updated to `pending` and the `checkoutUrl` + `gatewayReference` were saved. The response you receive always shows the final state (`pending`).

**Error Response** `400 Bad Request` (gateway initialization failed — payment status is `failed`)

```json
{
  "success": false,
  "error": {
    "code": "BAD_REQUEST",
    "message": "Failed to initialize payment gateway: <gateway error message>"
  }
}
```

> In this case, the payment record exists with status `failed`. The user can retry by creating a new payment (use a different `idempotencyKey` or omit it).

**Response Fields**

| Field | Type | Description |
|-------|------|-------------|
| `paymentId` | Long | Internal payment ID |
| `paymentReference` | String | Unique reference (used for webhook matching and lookups) |
| `status` | String | `pending` (or `failed` if gateway init failed) |
| `paymentChannel` | String | Always `ONLINE_PAYMENT` |
| `paymentMethodCode` | String | Code of the auto-selected online payment method |
| `amountMinor` | Long | Amount in minor units (cents) |
| `currency` | String | 3-letter ISO currency code |
| `subscriptionPeriodSnapshot` | String | Package period at time of payment |
| `durationMonthsSnapshot` | Short | Duration in months |
| `checkoutUrl` | String | Gateway hosted checkout URL — redirect user here |
| `gatewayReference` | String | Gateway session reference |
| `paymentExpiresAt` | Instant | null for online payments |
| `verificationParams` | List<Map> | null for online payments |

> **Frontend action**: Redirect the user to `checkoutUrl`. After redirect back, poll GET `/payments/{id}` for status.

**Idempotency**: If the same `idempotencyKey` is sent again, the existing payment is returned without creating a new one.

**Errors**

| HTTP | Condition |
|------|-----------|
| 400 | Subscription package is not active |
| 400 | No active online payment method configured |
| 400 | Gateway initialization failed (payment record saved as `failed`) |
| 404 | Subscription package not found |

---

### 5. Submit Manual Transfer Verification

Submits a transaction reference number for a manual transfer. This **creates the payment record** with `verification_pending` status (or `succeeded`/`failed` if automatic verification is configured).

**Re-verification logic** (same user, same `referenceNumber`):

| Existing Status | Same Method + Package? | Behavior |
|-----------------|----------------------|----------|
| `succeeded` | Yes | Returns existing payment (no change) |
| `succeeded` | No | **400 error** — cannot re-verify a succeeded payment with different params |
| Not `succeeded` | Yes | Returns existing payment status (no change) |
| Not `succeeded` | No | **Updates** existing record with new method/package and re-verifies |

**Transfer date expiry**: If automatic verification returns a transfer date older than `app.billing.verification.max-transfer-age-days` (default: 7 days), the payment is marked as `failed` with a message about the transfer being too old.

**Database constraint**: A unique index on `(user_id, provider_transaction_id)` ensures one reference number per user for manual transfers.

```
POST /api/v1/billing/payments/verify
```

**Request Body**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `subscriptionPackageId` | Long | Yes | ID of the subscription package being purchased |
| `paymentMethodId` | Long | Yes | ID of the manual transfer payment method used |
| `referenceNumber` | String | Yes | Transaction reference number from the transfer |
| `verificationData` | Map<String, Object> | No | Additional verification params (e.g., `accountSuffix`, `phone`) — see [Verification Params by Method](#verification-params-by-method) |

**Example: Telebirr**

```json
{
  "subscriptionPackageId": 5,
  "paymentMethodId": 2,
  "referenceNumber": "TXN12345678"
}
```

**Example: CBE (requires accountSuffix)**

```json
{
  "subscriptionPackageId": 5,
  "paymentMethodId": 3,
  "referenceNumber": "REF123456",
  "verificationData": {
    "accountSuffix": "12345678"
  }
}
```

**Example: CBE Birr (requires phone)**

```json
{
  "subscriptionPackageId": 5,
  "paymentMethodId": 4,
  "referenceNumber": "RCT123456",
  "verificationData": {
    "phone": "0912345678"
  }
}
```

**Example: Kaafiebirr (optional phone)**

```json
{
  "subscriptionPackageId": 5,
  "paymentMethodId": 9,
  "referenceNumber": "REF789012",
  "verificationData": {
    "phone": "0912345678"
  }
}
```

**Response (admin review path)** `201 Created`

```json
{
  "success": true,
  "data": {
    "paymentId": 102,
    "paymentReference": "PAY-1700000000001-EF56GH78",
    "status": "verification_pending",
    "paymentChannel": "MANUAL_TRANSFER",
    "paymentMethodCode": "TELEBIRR",
    "paymentMethodDisplayName": "Telebirr",
    "amountMinor": 5000,
    "currency": "ETB",
    "verificationMode": "admin_review",
    "submittedAt": "2025-07-05T15:30:00Z",
    "message": "Your payment is pending verification. You will be notified once reviewed."
  }
}
```

**Response (duplicate — same reference + same method + same package, not succeeded yet)** `201 Created`

```json
{
  "success": true,
  "data": {
    "paymentId": 102,
    "paymentReference": "PAY-1700000000001-EF56GH78",
    "status": "verification_pending",
    "paymentChannel": "MANUAL_TRANSFER",
    "paymentMethodCode": "TELEBIRR",
    "paymentMethodDisplayName": "Telebirr",
    "amountMinor": 5000,
    "currency": "ETB",
    "verificationMode": "admin_review",
    "submittedAt": "2025-07-05T15:30:00Z",
    "message": "This reference number has already been submitted. Current status: verification_pending"
  }
}
```

**Response (re-verification — same reference, different method/package, not succeeded)** `201 Created`

> The existing payment record is updated with the new `paymentMethodId` and/or `subscriptionPackageId`, then re-verified.

```json
{
  "success": true,
  "data": {
    "paymentId": 102,
    "paymentReference": "PAY-1700000000001-EF56GH78",
    "status": "verification_pending",
    "paymentChannel": "MANUAL_TRANSFER",
    "paymentMethodCode": "CBE",
    "paymentMethodDisplayName": "CBE Bank Transfer",
    "amountMinor": 5000,
    "currency": "ETB",
    "verificationMode": "admin_review",
    "submittedAt": "2025-07-05T15:35:00Z",
    "message": "Your payment is pending verification. You will be notified once reviewed."
  }
}
```

**Error Response (re-verification of succeeded payment with different params)** `400 Bad Request`

```json
{
  "success": false,
  "error": {
    "code": "BAD_REQUEST",
    "message": "This reference number has already been verified successfully for a different payment method or subscription package. Cannot re-verify a succeeded payment."
  }
}
```

**Response (transfer date expired — automatic verification)** `201 Created`

```json
{
  "success": true,
  "data": {
    "paymentId": 102,
    "paymentReference": "PAY-...",
    "status": "failed",
    "paymentChannel": "MANUAL_TRANSFER",
    "paymentMethodCode": "TELEBIRR",
    "paymentMethodDisplayName": "Telebirr",
    "amountMinor": 5000,
    "currency": "ETB",
    "verificationMode": "automatic",
    "submittedAt": "2025-07-05T15:30:00Z",
    "message": "Payment expired: transfer date is older than 7 days."
  }
}
```

**Response (automatic verification succeeded)** `201 Created`

```json
{
  "success": true,
  "data": {
    "paymentId": 102,
    "paymentReference": "PAY-...",
    "status": "succeeded",
    "paymentChannel": "MANUAL_TRANSFER",
    "paymentMethodCode": "TELEBIRR",
    "paymentMethodDisplayName": "Telebirr",
    "amountMinor": 5000,
    "currency": "ETB",
    "verificationMode": "automatic",
    "submittedAt": "2025-07-05T15:30:00Z",
    "message": "Payment verified successfully"
  }
}
```

**Response (automatic verification failed)** `201 Created`

```json
{
  "success": true,
  "data": {
    "paymentId": 102,
    "paymentReference": "PAY-...",
    "status": "failed",
    "paymentChannel": "MANUAL_TRANSFER",
    "paymentMethodCode": "TELEBIRR",
    "paymentMethodDisplayName": "Telebirr",
    "amountMinor": 5000,
    "currency": "ETB",
    "verificationMode": "automatic",
    "submittedAt": "2025-07-05T15:30:00Z",
    "message": "Verification failed: Amount mismatch"
  }
}
```

**Response Fields**

| Field | Type | Description |
|-------|------|-------------|
| `paymentId` | Long | Payment ID |
| `paymentReference` | String | Unique payment reference |
| `status` | String | `verification_pending`, `succeeded`, or `failed` |
| `paymentChannel` | String | Always `MANUAL_TRANSFER` |
| `paymentMethodCode` | String | Payment method code (e.g., `TELEBIRR`) |
| `paymentMethodDisplayName` | String | Payment method display name |
| `amountMinor` | Long | Amount in minor units |
| `currency` | String | Currency code |
| `verificationMode` | String | `automatic` or `admin_review` |
| `submittedAt` | Instant | Submission timestamp |
| `message` | String | Human-readable status message |

**Errors**

| HTTP | Condition |
|------|-----------|
| 400 | Payment method is not active |
| 400 | Payment method does not belong to MANUAL_TRANSFER channel |
| 400 | Payment method does not belong to the package's jurisdiction |
| 400 | Subscription package is not active |
| 400 | Re-verification of a succeeded payment with different method or package |
| 404 | Payment method not found |
| 404 | Subscription package not found |

---

### 6. Get Payment by ID

Returns full payment details for the authenticated user's payment.

```
GET /api/v1/billing/payments/{id}
```

**Path Parameters**

| Param | Type | Description |
|-------|------|-------------|
| `id` | Long | Payment ID |

**Response** `200 OK`

```json
{
  "success": true,
  "data": {
    "id": 102,
    "paymentReference": "PAY-1700000000001-EF56GH78",
    "status": "succeeded",
    "paymentChannel": "MANUAL_TRANSFER",
    "paymentMethodCode": "TELEBIRR",
    "paymentMethodDisplayName": "Telebirr",
    "amountMinor": 5000,
    "currency": "ETB",
    "subscriptionPeriodSnapshot": "1_MONTH",
    "durationMonthsSnapshot": 1,
    "paymentInstructions": "<p>Send money to Telebirr account 0912345678...</p>",
    "checkoutUrl": null,
    "gatewayReference": null,
    "providerTransactionId": "TXN12345678",
    "verificationMode": "admin_review",
    "paymentExpiresAt": "2025-07-06T20:00:00Z",
    "paidAt": "2025-07-05T16:00:00Z",
    "failedAt": null,
    "refundedAt": null,
    "createdAt": "2025-07-05T15:00:00Z",
    "updatedAt": "2025-07-05T16:00:00Z",
    "verificationParams": [...],
    "entitlementId": 55,
    "entitlementStatus": "active",
    "entitlementStartsAt": "2025-07-05T16:00:00Z",
    "entitlementExpiresAt": "2025-08-05T16:00:00Z"
  }
}
```

**Response Fields**

| Field | Type | Description |
|-------|------|-------------|
| `id` | Long | Payment ID |
| `paymentReference` | String | Unique payment reference |
| `status` | String | See [Payment Status Reference](#payment-status-reference) |
| `paymentChannel` | String | `ONLINE_PAYMENT` or `MANUAL_TRANSFER` |
| `paymentMethodCode` | String | Payment method code |
| `paymentMethodDisplayName` | String | Payment method display name |
| `amountMinor` | Long | Amount in minor units |
| `currency` | String | Currency code |
| `subscriptionPeriodSnapshot` | String | Period snapshot |
| `durationMonthsSnapshot` | Short | Duration months snapshot |
| `paymentInstructions` | String | HTML instructions (manual transfer only) |
| `checkoutUrl` | String | Gateway checkout URL (online only, null after checkout) |
| `gatewayReference` | String | Gateway session reference (online only) |
| `providerTransactionId` | String | Reference number submitted by user (manual) or gateway transaction ID |
| `verificationMode` | String | `automatic` or `admin_review` |
| `paymentExpiresAt` | Instant | Payment window deadline (manual transfer) |
| `paidAt` | Instant | When payment was marked as succeeded |
| `failedAt` | Instant | When payment was marked as failed |
| `refundedAt` | Instant | When payment was refunded |
| `createdAt` | Instant | Payment creation timestamp |
| `updatedAt` | Instant | Last update timestamp |
| `verificationParams` | List<Map> | Form field definitions from payment method |
| `entitlementId` | Long | Entitlement ID (only if payment succeeded) |
| `entitlementStatus` | String | Entitlement status (e.g., `active`) |
| `entitlementStartsAt` | Instant | Entitlement start date |
| `entitlementExpiresAt` | Instant | Entitlement expiry date (null for lifetime) |

> **Note**: `entitlementId`, `entitlementStatus`, `entitlementStartsAt`, `entitlementExpiresAt` are only present when the payment has been finalized (status = `succeeded`).

---

### 7. Get Payment by Reference

```
GET /api/v1/billing/payments/reference/{reference}
```

**Path Parameters**

| Param | Type | Description |
|-------|------|-------------|
| `reference` | String | Payment reference (e.g., `PAY-1700000000000-AB12CD34`) |

**Response**: Same as [Get Payment by ID](#6-get-payment-by-id).

---

### 8. Get Payment History

Returns the authenticated user's payment history, optionally filtered by jurisdiction.

```
GET /api/v1/billing/payments?jurisdictionId={id}
```

**Query Parameters**

| Param | Type | Required | Description |
|-------|------|----------|-------------|
| `jurisdictionId` | Long | No | Filter by jurisdiction |

**Response** `200 OK`

```json
{
  "success": true,
  "data": [
    {
      "id": 102,
      "paymentReference": "PAY-...",
      "status": "succeeded",
      "paymentChannel": "MANUAL_TRANSFER",
      "amountMinor": 5000,
      "currency": "ETB",
      "..."
    }
  ]
}
```

> Returns up to 100 most recent payments, ordered by creation date descending.

---

## Webhook Endpoint

**Base path**: `/api/v1/webhooks/billing`
**Auth**: None (verified via signature header)

### Chapa Webhook

Receives Chapa payment callback events. Verifies the signature, processes the payment, and creates entitlements for successful payments. This endpoint is called by the gateway's servers, not the frontend.

```
POST /api/v1/webhooks/billing/chapa
```

**Headers**

| Header | Required | Description |
|--------|----------|-------------|
| `X-Chapa-Signature` | One of these | Chapa signature for payload verification |
| `Authorization` | One of these | Alternative header for signature |

**Body**: Raw JSON string (Chapa webhook payload)

**Response**

| HTTP | Body | Condition |
|------|------|-----------|
| 200 | `"OK"` | Webhook processed successfully |
| 401 | `"Missing signature"` | No signature header present |
| 401 | `"Invalid signature"` | Signature verification failed |
| 500 | `"Error"` | Internal processing error |

> The backend uses the `tx_ref` field in the payload to match the payment by `paymentReference`, verifies the payment status with the gateway's API, and finalizes the payment (creates entitlement) if successful.

---

## Admin Billing Endpoints

**Base path**: `/api/v1/admin/billing`
**Auth**: Bearer JWT with role `ADMIN` or `DATA_ENTRY`

---

### 1. List Payments for Review

Returns a paginated list of payments, defaulting to `verification_pending` status.

```
GET /api/v1/admin/billing/payments?status={status}&userId={userId}&paymentMethodId={methodId}&page={page}&size={size}
```

**Query Parameters**

| Param | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `status` | String | No | `verification_pending` | Filter by payment status |
| `userId` | UUID | No | — | Filter by user |
| `paymentMethodId` | Long | No | — | Filter by payment method |
| `page` | int | No | 0 | Page number (0-based) |
| `size` | int | No | 20 | Page size |

**Response** `200 OK`

```json
{
  "success": true,
  "data": {
    "content": [
      {
        "id": 102,
        "paymentReference": "PAY-1700000000001-EF56GH78",
        "status": "verification_pending",
        "paymentChannel": "MANUAL_TRANSFER",
        "paymentMethodCode": "TELEBIRR",
        "paymentMethodDisplayName": "Telebirr",
        "amountMinor": 5000,
        "currency": "ETB",
        "userId": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
        "userEmail": "user@example.com",
        "jurisdictionId": 1,
        "jurisdictionCode": "ET",
        "subscriptionPackageId": 5,
        "subscriptionPackageCode": "ET_1M",
        "subscriptionPeriodSnapshot": "1_MONTH",
        "durationMonthsSnapshot": 1,
        "verificationMode": "admin_review",
        "providerTransactionId": "TXN12345678",
        "gatewayReference": null,
        "reviewedBy": null,
        "reviewedAt": null,
        "reviewNote": null,
        "paymentExpiresAt": "2025-07-06T20:00:00Z",
        "paidAt": null,
        "createdAt": "2025-07-05T15:00:00Z",
        "updatedAt": "2025-07-05T15:30:00Z"
      }
    ],
    "pageable": {
      "pageNumber": 0,
      "pageSize": 20
    },
    "totalElements": 1,
    "totalPages": 1
  }
}
```

**Response Fields**

| Field | Type | Description |
|-------|------|-------------|
| `id` | Long | Payment ID |
| `paymentReference` | String | Unique payment reference |
| `status` | String | Payment status |
| `paymentChannel` | String | `ONLINE_PAYMENT` or `MANUAL_TRANSFER` |
| `paymentMethodCode` | String | Payment method code |
| `paymentMethodDisplayName` | String | Payment method display name |
| `amountMinor` | Long | Amount in minor units |
| `currency` | String | Currency code |
| `userId` | UUID | User who owns the payment |
| `userEmail` | String | User's email |
| `jurisdictionId` | Long | Jurisdiction ID |
| `jurisdictionCode` | String | Jurisdiction code (e.g., `ET`) |
| `subscriptionPackageId` | Long | Subscription package ID |
| `subscriptionPackageCode` | String | Subscription package code |
| `subscriptionPeriodSnapshot` | String | Period snapshot |
| `durationMonthsSnapshot` | Short | Duration months snapshot |
| `verificationMode` | String | `automatic` or `admin_review` |
| `providerTransactionId` | String | Provider transaction ID or user-submitted reference |
| `gatewayReference` | String | Gateway session reference |
| `reviewedBy` | UUID | Admin user ID who reviewed |
| `reviewedAt` | Instant | Review timestamp |
| `reviewNote` | String | Admin review note |
| `paymentExpiresAt` | Instant | Payment window deadline |
| `paidAt` | Instant | Success timestamp |
| `createdAt` | Instant | Creation timestamp |
| `updatedAt` | Instant | Last update timestamp |

---

### 2. Approve Payment

Approves a manual transfer payment in `verification_pending` status. This sets the payment to `succeeded` and automatically creates an entitlement.

```
POST /api/v1/admin/billing/payments/{id}/approve
```

**Path Parameters**

| Param | Type | Description |
|-------|------|-------------|
| `id` | Long | Payment ID |

**Request Body** (optional)

```json
{
  "paymentId": 102,
  "reviewNote": "Verified transfer matches expected amount"
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `paymentId` | Long | Yes | Payment ID (must match path) |
| `reviewNote` | String | No | Admin note for the review |

**Response** `200 OK`

```json
{
  "success": true,
  "data": {
    "id": 102,
    "paymentReference": "PAY-1700000000001-EF56GH78",
    "status": "succeeded",
    "paymentChannel": "MANUAL_TRANSFER",
    "paymentMethodCode": "TELEBIRR",
    "paymentMethodDisplayName": "Telebirr",
    "amountMinor": 5000,
    "currency": "ETB",
    "userId": "a1b2c3d4-...",
    "userEmail": "user@example.com",
    "verificationMode": "admin_review",
    "reviewedBy": "admin-uuid-...",
    "reviewedAt": "2025-07-05T16:00:00Z",
    "reviewNote": "Verified transfer matches expected amount",
    "paidAt": "2025-07-05T16:00:00Z",
    "..."
  }
}
```

**Errors**

| HTTP | Condition |
|------|-----------|
| 400 | Payment is not in `verification_pending` status |
| 404 | Payment not found |

---

### 3. Reject Payment

Rejects a manual transfer payment in `verification_pending` status. Sets the payment to `failed`.

```
POST /api/v1/admin/billing/payments/{id}/reject
```

**Path Parameters**

| Param | Type | Description |
|-------|------|-------------|
| `id` | Long | Payment ID |

**Request Body** (optional)

```json
{
  "paymentId": 102,
  "reviewNote": "Reference number not found in bank records"
}
```

**Response** `200 OK`

```json
{
  "success": true,
  "data": {
    "id": 102,
    "status": "failed",
    "verificationMode": "admin_review",
    "reviewedBy": "admin-uuid-...",
    "reviewedAt": "2025-07-05T16:05:00Z",
    "reviewNote": "Reference number not found in bank records",
    "failedAt": "2025-07-05T16:05:00Z",
    "..."
  }
}
```

**Errors**

| HTTP | Condition |
|------|-----------|
| 400 | Payment is not in `verification_pending` status |
| 404 | Payment not found |

---

## Payment Status Reference

| Status | Description | Channel | Next Action |
|--------|-------------|---------|-------------|
| `initiated` | Payment created, gateway checkout not yet initialized | ONLINE_PAYMENT | Internal (transitions to `pending` quickly) |
| `pending` | Payment awaiting action | ONLINE_PAYMENT | User completing checkout on gateway |
| `verification_pending` | User submitted reference, awaiting admin/automatic verification | MANUAL_TRANSFER | Admin approves or rejects |
| `succeeded` | Payment completed successfully | Both | Entitlement created. No further action |
| `failed` | Payment failed (gateway error, verification failed, admin rejected, or expired) | Both | User can create a new payment |
| `refunded` | Payment was refunded | Both | No further action |

### Status Transitions

```
ONLINE_PAYMENT:
  initiated → pending → succeeded
                      → failed

MANUAL_TRANSFER (via verify endpoint):
  verification_pending → succeeded (admin approve or auto verify)
                       → failed (admin reject or auto verify fail)
```

---

## Verification Params by Method

Each manual transfer payment method has different required verification fields. The `verificationParams` from the payment method response describes the form fields. The `referenceNumber` in the verify request is the primary field. Additional fields go in `verificationData`.

| Method Code | Primary Field | Additional `verificationData` Fields | Notes |
|-------------|---------------|--------------------------------------|-------|
| `cbe` | `referenceNumber` / `reference` | `accountSuffix` (exactly 8 digits, required) | CBE bank transfer |
| `boa` | `referenceNumber` / `reference` | `accountSuffix` (exactly 5 digits, required) | Bank of Abyssinia |
| `telebirr` | `transactionNumber` / `reference` | — | Telebirr mobile money |
| `mpesa` | `transactionNumber` / `reference` | — | M-Pesa; receipt URLs/SMS text can be parsed |
| `cbebirr` | `receiptNumber` / `reference` | `phone` / `phoneNumber` (required) | CBE Birr |
| `dashen` | `referenceNumber` / `reference` | — | Dashen Bank |
| `awash` | `referenceNumber` / `reference` | — | Awash Bank; universal detection supports configured receipt host or token |
| `siinqee` | `referenceNumber` / `reference` | — | Siinqee; universal detection supports configured receipt host or token |
| `kaafiebirr` | `referenceNumber` / `reference` | `phone` (optional) | Kafi Birr; full receipt URLs auto-route, bare tokens require explicit bank |

### How Verification Params Are Stored

When a user submits verification:

1. The `referenceNumber` is stored in `payments.provider_transaction_id` — this is used for duplicate detection (unique index on `payment_method_id + provider_transaction_id` for `MANUAL_TRANSFER` payments).
2. The full verification submission (including `referenceNumber`, `verificationData`, and timestamp) is stored as JSONB in `payments.verification_submission_snapshot`.
3. If the same `referenceNumber` + `paymentMethodId` combination is submitted again, the existing payment is returned without creating a duplicate.

---

## Data Models

### CreatePaymentRequest (Online Payment only)

```json
{
  "subscriptionPackageId": 5,
  "idempotencyKey": "uuid-string",
  "successUrl": "https://...",
  "cancelUrl": "https://...",
  "callbackUrl": "https://..."
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `subscriptionPackageId` | Long | Yes | ID of the subscription package to purchase |
| `idempotencyKey` | String | No | Client-generated unique key for deduplication |
| `successUrl` | String | No | Redirect URL after successful payment |
| `cancelUrl` | String | No | Redirect URL if user cancels |
| `callbackUrl` | String | No | Override webhook callback URL |

### SubmitVerificationRequest (Manual Transfer)

```json
{
  "subscriptionPackageId": 5,
  "paymentMethodId": 2,
  "referenceNumber": "TXN12345678",
  "verificationData": {
    "accountSuffix": "12345678",
    "phone": "0912345678"
  }
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `subscriptionPackageId` | Long | Yes | ID of the subscription package being purchased |
| `paymentMethodId` | Long | Yes | ID of the manual transfer payment method |
| `referenceNumber` | String | Yes | Transaction reference number from the transfer |
| `verificationData` | Map<String, Object> | No | Additional verification params per method |

### AdminReviewPaymentRequest

```json
{
  "paymentId": 102,
  "reviewNote": "Optional note"
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `paymentId` | Long | Yes | Payment ID (must match path) |
| `reviewNote` | String | No | Admin note for the review |

### CreatePaymentResponse

| Field | Type | Description |
|-------|------|-------------|
| `paymentId` | Long | Internal payment ID |
| `paymentReference` | String | Unique reference |
| `status` | String | Payment status |
| `paymentChannel` | String | Always `ONLINE_PAYMENT` |
| `paymentMethodCode` | String | Auto-selected online method code |
| `amountMinor` | Long | Amount in minor units |
| `currency` | String | Currency code |
| `subscriptionPeriodSnapshot` | String | Package period snapshot |
| `durationMonthsSnapshot` | Short | Duration in months |
| `paymentInstructions` | String | null for online payments |
| `checkoutUrl` | String | Gateway hosted checkout URL |
| `gatewayReference` | String | Gateway session reference |
| `paymentExpiresAt` | Instant | null for online payments |
| `verificationParams` | List<Map> | null for online payments |

### VerificationSubmissionResponse

| Field | Type | Description |
|-------|------|-------------|
| `paymentId` | Long | Payment ID |
| `paymentReference` | String | Unique payment reference |
| `status` | String | `verification_pending`, `succeeded`, or `failed` |
| `paymentChannel` | String | Always `MANUAL_TRANSFER` |
| `paymentMethodCode` | String | Payment method code |
| `paymentMethodDisplayName` | String | Payment method display name |
| `amountMinor` | Long | Amount in minor units |
| `currency` | String | Currency code |
| `verificationMode` | String | `automatic` or `admin_review` |
| `submittedAt` | Instant | Submission timestamp |
| `message` | String | Human-readable status message |

### PaymentDetailResponse

| Field | Type | Description |
|-------|------|-------------|
| `id` | Long | Payment ID |
| `paymentReference` | String | Unique payment reference |
| `status` | String | Payment status |
| `paymentChannel` | String | `ONLINE_PAYMENT` or `MANUAL_TRANSFER` |
| `paymentMethodCode` | String | Payment method code |
| `paymentMethodDisplayName` | String | Payment method display name |
| `amountMinor` | Long | Amount in minor units |
| `currency` | String | Currency code |
| `subscriptionPeriodSnapshot` | String | Period snapshot |
| `durationMonthsSnapshot` | Short | Duration months snapshot |
| `paymentInstructions` | String | HTML instructions (manual transfer only) |
| `checkoutUrl` | String | Gateway checkout URL (online only) |
| `gatewayReference` | String | Gateway session reference (online only) |
| `providerTransactionId` | String | User-submitted reference (manual) or gateway transaction ID |
| `verificationMode` | String | `automatic` or `admin_review` |
| `paymentExpiresAt` | Instant | Payment window deadline (manual transfer) |
| `paidAt` | Instant | When payment was marked as succeeded |
| `failedAt` | Instant | When payment was marked as failed |
| `refundedAt` | Instant | When payment was refunded |
| `createdAt` | Instant | Payment creation timestamp |
| `updatedAt` | Instant | Last update timestamp |
| `verificationParams` | List<Map> | Form field definitions from payment method |
| `entitlementId` | Long | Entitlement ID (only if succeeded) |
| `entitlementStatus` | String | Entitlement status |
| `entitlementStartsAt` | Instant | Entitlement start date |
| `entitlementExpiresAt` | Instant | Entitlement expiry date (null for lifetime) |

### PaymentChannelResponse

| Field | Type | Description |
|-------|------|-------------|
| `channel` | String | `ONLINE_PAYMENT` or `MANUAL_TRANSFER` |
| `displayName` | String | Human-readable name |
| `available` | Boolean | Whether at least one active method exists |

### PaymentMethodResponse

| Field | Type | Description |
|-------|------|-------------|
| `id` | Long | Payment method ID |
| `code` | String | Method code (e.g., `TELEBIRR`, `CBE`) |
| `displayName` | String | Human-readable name |
| `paymentChannel` | String | `MANUAL_TRANSFER` |
| `displayOrder` | Integer | Sort order |
| `paymentInstructions` | String | HTML content for display |
| `verificationParams` | List<Map> | Form field definitions |
| `supportsOnlineVerification` | Boolean | Automatic verification available |
| `supportsManualReview` | Boolean | Admin review available |

### ManualTransferOptionsResponse

| Field | Type | Description |
|-------|------|-------------|
| `paymentMethods` | List<PaymentMethodResponse> | Available manual transfer methods |
| `subscriptionPackages` | List<SubscriptionPackageResponse> | Available subscription packages |

### SubscriptionPackageResponse

| Field | Type | Description |
|-------|------|-------------|
| `id` | Long | Package ID |
| `jurisdictionId` | Long | Jurisdiction ID |
| `jurisdictionCode` | String | Jurisdiction code |
| `jurisdictionName` | String | Jurisdiction name |
| `code` | String | Package code |
| `name` | String | Package name |
| `description` | String | Package description |
| `amountMinor` | Integer | Price in minor units (cents) |
| `amountMajor` | Double | Price in major units |
| `currency` | String | Currency code |
| `period` | String | Billing period |
| `periodDisplay` | String | Human-readable period |
| `isActive` | Boolean | Whether package is active |
| `saleType` | SaleType | Sale type (null if no sale) |
| `saleValue` | BigDecimal | Sale value (null if no sale) |
| `saleExpireAt` | Instant | Sale expiry (null if no sale) |
| `withTranslation` | Boolean | Includes translation feature |
| `createdAt` | Instant | Creation timestamp |
| `updatedAt` | Instant | Last update timestamp |

### AdminPaymentListResponse

| Field | Type | Description |
|-------|------|-------------|
| `id` | Long | Payment ID |
| `paymentReference` | String | Unique payment reference |
| `status` | String | Payment status |
| `paymentChannel` | String | `ONLINE_PAYMENT` or `MANUAL_TRANSFER` |
| `paymentMethodCode` | String | Payment method code |
| `paymentMethodDisplayName` | String | Payment method display name |
| `amountMinor` | Long | Amount in minor units |
| `currency` | String | Currency code |
| `userId` | UUID | User who owns the payment |
| `userEmail` | String | User's email |
| `jurisdictionId` | Long | Jurisdiction ID |
| `jurisdictionCode` | String | Jurisdiction code |
| `subscriptionPackageId` | Long | Subscription package ID |
| `subscriptionPackageCode` | String | Subscription package code |
| `subscriptionPeriodSnapshot` | String | Period snapshot |
| `durationMonthsSnapshot` | Short | Duration months snapshot |
| `verificationMode` | String | `automatic` or `admin_review` |
| `providerTransactionId` | String | Provider transaction ID or user reference |
| `gatewayReference` | String | Gateway session reference |
| `reviewedBy` | UUID | Admin user ID who reviewed |
| `reviewedAt` | Instant | Review timestamp |
| `reviewNote` | String | Admin review note |
| `paymentExpiresAt` | Instant | Payment window deadline |
| `paidAt` | Instant | Success timestamp |
| `createdAt` | Instant | Creation timestamp |
| `updatedAt` | Instant | Last update timestamp |
