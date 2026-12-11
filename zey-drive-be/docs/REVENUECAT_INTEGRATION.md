# RevenueCat Integration

## Overview

RevenueCat webhooks sync mobile subscription purchases into the backend so users who subscribed on mobile (iOS/Android) can also access paid features on the website.

## Architecture

| Concern | Source of Truth |
|---|---|
| Website billing | **Stripe** |
| Mobile billing | **RevenueCat** (via App Store / Google Play) |
| Website/backend access | `entitlements` table |
| Mobile app access | RevenueCat SDK on-device (`CustomerInfo`) |

- **Stripe** remains the billing source for website purchases.
- **RevenueCat** remains the billing source for mobile purchases.
- **Backend entitlements** are used for website/backend access decisions.
- **Mobile apps** still use RevenueCat SDK locally — they do **not** depend on backend entitlements.

## Webhook Endpoint

```
POST /api/v1/webhooks/revenuecat
```

- Authenticated via the `Authorization` HTTP header (exact-match, constant-time comparison).
- Publicly accessible (no JWT required) — same as the Stripe webhook.
- Returns `200` for duplicates and already-processed events.

### Authentication

1. **Generate** a long random authorization value (e.g. `Bearer rc_whsec_<random>`).
2. **Store** it in backend configuration as `REVENUECAT_WEBHOOK_AUTHORIZATION`.
3. **Paste** the exact same value into the RevenueCat Dashboard → Webhooks → Authorization header field.

RevenueCat sends every webhook request with that value in the `Authorization` header.
The backend compares the incoming header to the configured value using constant-time equality.
If the header is missing, empty, or does not match exactly, the request is rejected with `401 Unauthorized`.

> **Important:** The comparison is exact — no prefix stripping. If you configure `Bearer abc123`, RevenueCat must send `Authorization: Bearer abc123`.

### Configuration

Set these environment variables:

| Variable | Description |
|---|---|
| `REVENUECAT_WEBHOOK_AUTHORIZATION` | Full Authorization header value pasted into RevenueCat Dashboard |
| `REVENUECAT_ENTITLEMENT_ID` | RevenueCat entitlement identifier (default: `full_access`) |

In `application.yml`:

```yaml
app:
  revenuecat:
    webhook-authorization: ${REVENUECAT_WEBHOOK_AUTHORIZATION:}
    entitlement-id: ${REVENUECAT_ENTITLEMENT_ID:full_access}
```

Example `.env`:

```
REVENUECAT_WEBHOOK_AUTHORIZATION=Bearer rc_whsec_long_random_value_here
REVENUECAT_ENTITLEMENT_ID=full_access
```

## Database Changes

### `entitlements` table — new nullable columns

| Column | Type | Purpose |
|---|---|---|
| `revenuecat_app_user_id` | varchar | RevenueCat app_user_id (our user UUID) |
| `revenuecat_entitlement_id` | varchar | RevenueCat entitlement ID (`full_access`) |
| `revenuecat_product_id` | varchar | Store product ID |
| `revenuecat_store` | varchar | `APP_STORE` or `PLAY_STORE` |
| `revenuecat_original_transaction_id` | varchar | Original transaction ID for subscription chain |
| `revenuecat_latest_event_id` | varchar | Last processed RevenueCat event ID |

RevenueCat rows use `provider = 'REVENUECAT'`. Existing Stripe rows are unaffected.

### `revenuecat_events` table (new)

Dedicated audit/idempotency table for RevenueCat webhook events.

- `revenuecat_event_id` — unique, for idempotency.
- `processing_status` — `pending`, `processed`, `unresolved_user`, `unmapped_product`, `unsupported`, `failed`.
- `raw_payload` — full JSON payload for debugging.
- **Not** the source of truth for access — the `entitlements` table is.

Migration: `V45__add_revenuecat_support.sql`

## User Mapping

RevenueCat `app_user_id` is expected to be the internal user UUID (set by the mobile app during RevenueCat SDK configuration).

If the `app_user_id` cannot be mapped to an existing user:
- The event is stored with `processing_status = unresolved_user`.
- No entitlement or payment is created.
- Logged for manual investigation.

## Product Mapping

RevenueCat `product_id` is matched against:
- `subscription_packages.apple_product_id`
- `subscription_packages.google_product_id`

If no match is found for purchase/renewal events:
- The event is stored with `processing_status = unmapped_product`.
- No access is granted.

## Handled Events

| Event | Action |
|---|---|
| `INITIAL_PURCHASE` | Upsert entitlement (active), insert payment |
| `RENEWAL` | Update entitlement expiration, insert payment |
| `CANCELLATION` | Keep active until expiry, set `auto_renew=false` |
| `EXPIRATION` | Mark entitlement as `expired` |
| `UNCANCELLATION` | Restore `active` + `auto_renew=true` |
| `BILLING_ISSUE` | Mark as `past_due` |
| `REFUND` | Mark as `expired` |
| `PRODUCT_CHANGE` | Update product/package reference |
| `TRANSFER` | Stored as `unsupported` for manual review |

## Access Logic

`hasWebAccess(userId, jurisdictionId)` returns `true` if the user has **any** active entitlement (Stripe **or** RevenueCat) for the jurisdiction:

- `status = 'active'`
- `expires_at IS NULL OR expires_at > now()`
- `deleted_at IS NULL`

RevenueCat cancellation does **not** remove Stripe access, and vice versa.

## Not Yet Implemented

- RevenueCat alias/transfer handling
- Admin reconciliation/sync command
- Changes to Stripe checkout or customer portal
- Changes to mobile app access logic
