# Payment API

Per-jurisdiction entitlements, Stripe payments, subscriptions, mobile in-app purchases, and webhooks.

**Base Path:** `/api/v1`  
**Authentication:** Bearer JWT required (except webhooks)

---

## Endpoints Overview

### Entitlements (Bearer)

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/jurisdictions/{jurisdictionId}/entitlements/status` | Get entitlement status for jurisdiction |
| GET | `/entitlements` | Get all user entitlements |
| DELETE | `/jurisdictions/{jurisdictionId}/entitlements` | Cancel entitlement (legacy, deprecated) |

### Subscriptions (Bearer)

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/jurisdictions/{jurisdictionId}/subscriptions/cancel` | Cancel subscription |
| POST | `/jurisdictions/{jurisdictionId}/subscriptions/upgrade` | Upgrade subscription |
| POST | `/jurisdictions/{jurisdictionId}/subscriptions/downgrade` | Downgrade subscription |

### Payments (Bearer)

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/jurisdictions/{jurisdictionId}/payments/create-checkout` | Create Stripe checkout session |
| GET | `/payments/history` | Get payment history |

### Mobile Payments (Bearer)

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/jurisdictions/{jurisdictionId}/payments/mobile/verify` | Verify mobile purchase |

### Subscription Packages (Public)

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/jurisdictions/{jurisdictionId}/subscription-packages` | Get active packages for jurisdiction |
| GET | `/subscription-packages/{packageId}` | Get package by ID |
| GET | `/subscription-packages/code/{code}` | Get package by code |

### Webhooks (Public / Server-to-Server)

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/webhooks/stripe` | Stripe webhook handler |
| POST | `/webhooks/google-play` | Google Play RTDN webhook |
| POST | `/webhooks/apple` | Apple App Store webhook |

---

## Entitlements

### GET /jurisdictions/{jurisdictionId}/entitlements/status

Get user's access status for a specific jurisdiction.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| jurisdictionId | Long | Jurisdiction ID |

**Response:** `ApiResponse<EntitlementStatusResponse>`

```json
{
  "success": true,
  "data": {
    "jurisdictionId": 1,
    "hasAccess": true,
    "entitlementType": "subscription",
    "status": "active",
    "expiresAt": "2025-12-31T23:59:59Z",
    "packageName": "Premium Monthly"
  }
}
```

---

### GET /entitlements

Get all entitlements for the user across all jurisdictions.

**Response:** `ApiResponse<List<EntitlementStatusResponse>>`

---

### DELETE /jurisdictions/{jurisdictionId}/entitlements *(Deprecated)*

Legacy endpoint — cancels subscription immediately. Use `/subscriptions/cancel` for more options.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| jurisdictionId | Long | Jurisdiction ID |

**Response:** `ApiResponse<Void>`

---

## Subscriptions

### POST /jurisdictions/{jurisdictionId}/subscriptions/cancel

Cancel subscription with option for immediate or end-of-period cancellation.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| jurisdictionId | Long | Jurisdiction ID |

**Request Body:** `CancelSubscriptionRequest`

```json
{
  "cancelImmediately": false,
  "reason": "Too expensive"
}
```

**Response:** `ApiResponse<SubscriptionChangeResponse>`

---

### POST /jurisdictions/{jurisdictionId}/subscriptions/upgrade

Upgrade subscription to a higher tier. Applied immediately with proration.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| jurisdictionId | Long | Jurisdiction ID |

**Request Body:** `ChangeSubscriptionRequest`

```json
{
  "newPackageId": 5,
  "prorationBehavior": true
}
```

> Note: `prorationBehavior` is forced to `true` server-side for upgrades.

**Response:** `ApiResponse<SubscriptionChangeResponse>`

---

### POST /jurisdictions/{jurisdictionId}/subscriptions/downgrade

Downgrade subscription to a lower tier. Applied at end of billing period.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| jurisdictionId | Long | Jurisdiction ID |

**Request Body:** `ChangeSubscriptionRequest`

```json
{
  "newPackageId": 2,
  "prorationBehavior": false
}
```

> Note: `prorationBehavior` is forced to `false` server-side for downgrades.

**Response:** `ApiResponse<SubscriptionChangeResponse>`

---

## Payments

### POST /jurisdictions/{jurisdictionId}/payments/create-checkout

Create a Stripe checkout session for jurisdiction-specific subscription or lifetime purchase.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| jurisdictionId | Long | Jurisdiction ID |

**Request Body:** `CreateCheckoutRequest`

```json
{
  "packageId": 3,
  "successUrl": "https://app.example.com/success",
  "cancelUrl": "https://app.example.com/cancel"
}
```

**Response:** `ApiResponse<CheckoutResponse>`

```json
{
  "success": true,
  "data": {
    "checkoutSessionId": "cs_test_abc123",
    "checkoutUrl": "https://checkout.stripe.com/..."
  }
}
```

---

### GET /payments/history

Get user's payment history with optional filters.

**Query Parameters:**

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| jurisdictionId | Long | — | Filter by jurisdiction |
| status | String | — | Filter: `succeeded`, `failed`, `pending`, `refunded` |
| page | int | `0` | Page number (0-indexed) |
| size | int | `10` | Page size |

**Response:** `ApiResponse<PageResponse<PaymentHistoryResponse>>`

---

## Mobile Payments

### POST /jurisdictions/{jurisdictionId}/payments/mobile/verify

Verify and activate a Google Play or Apple App Store subscription purchase.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| jurisdictionId | Long | Jurisdiction ID |

**Request Body:** `MobilePurchaseRequest`

```json
{
  "provider": "google_play",
  "productId": "com.example.premium_monthly",
  "purchaseToken": "purchase-token-abc123",
  "transactionId": null
}
```

**Response:** `ApiResponse<MobilePurchaseResponse>`

```json
{
  "success": true,
  "data": {
    "success": true,
    "entitlementId": 42,
    "expiresAt": "2025-12-31T23:59:59Z",
    "message": "Purchase verified and activated"
  }
}
```

---

## Subscription Packages (Public)

### GET /jurisdictions/{jurisdictionId}/subscription-packages

Get all active subscription packages available for a specific jurisdiction.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| jurisdictionId | Long | Jurisdiction ID |

**Response:** `ApiResponse<List<SubscriptionPackageResponse>>`

```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "code": "PREMIUM_MONTHLY",
      "name": "Premium Monthly",
      "description": "Full access for one month",
      "price": 9.99,
      "currency": "GBP",
      "billingPeriod": "monthly",
      "features": ["Unlimited mock tests", "All categories"],
      "active": true
    }
  ]
}
```

---

### GET /subscription-packages/{packageId}

Get subscription package details by ID.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| packageId | Long | Package ID |

**Response:** `ApiResponse<SubscriptionPackageResponse>`

---

### GET /subscription-packages/code/{code}

Get subscription package details by code.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| code | String | Package code |

**Response:** `ApiResponse<SubscriptionPackageResponse>`

---

## Webhooks

### POST /webhooks/stripe

Stripe webhook endpoint for processing payment events. **Hidden from public docs.**

**Headers:**

| Header | Type | Required | Description |
|--------|------|----------|-------------|
| Stripe-Signature | String | **Yes** | Stripe webhook signature |

**Request Body:** Raw Stripe event payload (string)

**Response:** `{ "received": true }` or `{ "received": false }`

---

### POST /webhooks/google-play

Receives Real-Time Developer Notifications from Google Play via Cloud Pub/Sub push subscription.

**Request Body:** Google Pub/Sub envelope (string)

**Response:** HTTP 200 (OK) or HTTP 400 (Bad Request)

---

### POST /webhooks/apple

Receives App Store Server Notifications V2 from Apple.

**Request Body:** Apple notification with `signedPayload` (string)

**Response:** HTTP 200 (OK) or HTTP 400 (Bad Request)
