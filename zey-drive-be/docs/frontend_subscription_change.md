# Frontend Subscription Changes — Sale & Translation Fields

## Summary

The backend now supports **sale/discount information** on subscription packages and a **`withTranslation`** flag that controls whether a subscription includes translated content. These fields flow from `SubscriptionPackage` → `Entitlement` → `UserProfile`.

---

## API Response Changes

### 1. `GET /api/v1/jurisdictions/{id}/subscription-packages` — SubscriptionPackageResponse

New fields added:

| Field             | Type      | Description                                                                 |
|-------------------|-----------|-----------------------------------------------------------------------------|
| `saleType`        | `string`  | Enum: `FIXED`, `PERCENTAGE`, `NONE`. Type of active sale on this package.   |
| `saleValue`       | `number`  | Decimal value of the sale (e.g., `5.00` for £5 off, or `10.00` for 10%).    |
| `saleExpireAt`    | `string`  | ISO-8601 datetime. When the sale expires. `null` if no sale.                |
| `withTranslation` | `boolean` | Whether the package includes translated content. Default `true`.            |

**Example response snippet:**
```json
{
  "id": 1,
  "code": "UK-MONTHLY",
  "name": "Monthly Plan",
  "amountMinor": 499,
  "amountMajor": 4.99,
  "currency": "GBP",
  "period": "1_MONTH",
  "saleType": "PERCENTAGE",
  "saleValue": 20.00,
  "saleExpireAt": "2026-06-01T00:00:00Z",
  "withTranslation": true,
}
```

### 2. `GET /api/v1/jurisdictions/{id}/entitlement` — EntitlementStatusResponse.EntitlementInfo

New fields added:

| Field              | Type      | Description                                                                |
|--------------------|-----------|----------------------------------------------------------------------------|
| `saleTypeApplied`  | `string`  | Enum: `FIXED`, `PERCENTAGE`, `NONE`. Sale type that was applied at purchase. |
| `saleAmount`       | `number`  | Decimal. The sale value that was applied. `0` if none.                     |
| `withTranslation`  | `boolean` | Whether this entitlement includes translated content.                      |

### 3. `GET /api/v1/users/me` — UserProfileResponse.SubscriptionInfo

New field added:

| Field              | Type      | Description                                                      |
|--------------------|-----------|------------------------------------------------------------------|
| `withTranslation`  | `boolean` | Whether the user's active subscription includes translated content. |

**Example response snippet:**
```json
{
  "subscription": {
    "isActive": true,
    "type": "subscription",
    "status": "active",
    "expiresAt": "2026-05-27T12:00:00Z",
    "withTranslation": true
  }
}
```
---

## Frontend Implementation Guide

### Displaying Sale Prices

1. **Fetch subscription packages** for the active jurisdiction.
2. For each package, check if `saleType` is not `NONE` and `saleExpireAt` is in the future:
   - **`FIXED`**: Display original price with a strikethrough, show `amountMajor - saleValue` as the sale price.
   - **`PERCENTAGE`**: Display original price with a strikethrough, show `amountMajor * (1 - saleValue/100)` as the sale price.
   - Show a sale badge/label with the discount (e.g., "20% OFF" or "£5 OFF").
   - Show a countdown or expiry date: `saleExpireAt`.
3. If `saleType` is `NONE` or `saleExpireAt` is in the past, display the normal price without any sale badge.

### Using `withTranslation`

1. **From `UserProfileResponse.subscription.withTranslation`**: Use this to control whether translated content is shown in the app.
   - If `true`: show translated questions/content using the user's selected language.
   - If `false`: show content only in the jurisdiction's default language (no translation option).
2. **From `SubscriptionPackageResponse.withTranslation`**: Display on the pricing/packages page whether a plan includes translation.

### Entitlement Info

The entitlement endpoint now returns `saleTypeApplied`, `saleAmount`, and `withTranslation`. Use these for:
- Displaying what discount was applied to the user's current subscription.
- Controlling translation feature access in the app.

---

## Database Migration

Migration `V39__add_sale_and_translation_fields.sql` adds the following columns:

- **`subscription_packages`**: `sale_type`, `sale_value`, `sale_expire_at`, `with_translation`
- **`entitlements`**: `sale_type_applied`, `sale_amount`, `with_translation`

All new columns have safe defaults, so existing data is unaffected.
