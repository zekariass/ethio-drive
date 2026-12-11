# BE-3 handoff: billing and the offline server

Date: 2026-12-11. Scope: packages, ArifPay, enforcement, devices, the Ed25519 lease, sync, and billing reports. All of it is in `zey-drive-be/`, uncommitted.

## Verification

- `./mvnw -o test`: **185 tests, 0 failures, 0 errors**. The run used a fresh database `zeydrive_be3` on the throwaway PG17 at localhost:55432. The count includes BE-2's tests; the context-load test applies V1 to V4 and Hibernate validate.
- The app **boots on a fresh database**: Flyway V1, V2, V3, V4, then started. It also boots with `ARIFPAY_API_KEY` and `LICENSE_SIGNING_PRIVATE_KEY` **fully unset**: in that case the dev key is used, and ArifPay payments fail with a clear 400.
- curl smoke tests against the running jar, with a local ArifPay stub (`ARIFPAY_BASE_URL=http://localhost:18099`). All passed:

| Check | Result |
|---|---|
| `GET /subscription-packages?lang=am` (no auth) | 4 packages with Amharic names, sorted; `LIFETIME` has `isLifetime: true`; `payableMinor` is present |
| `GET /jurisdictions/1/subscription-packages` (alias) | 4 packages |
| `POST /license/lease` as a free user | token verified with Node `crypto.verify` against `/license/public-keys`; a tampered token gives `valid: false` |
| ArifPay checkout | the stub received the session with `nonce` = paymentReference, the notify URL `?ref=` and the return URLs. The response was `{paymentReference, status: "pending", checkoutUrl}` |
| Same `Idempotency-Key` again | the same paymentReference came back, and no second gateway session was created |
| Stub marks paid → `POST /webhooks/billing/arifpay?ref=…` | `OK succeeded`. A replayed webhook gives `OK already_applied` |
| Status by `/payments/{ref}`, `/payments/reference/{ref}` and `/payments/{numericId}` | all three return `succeeded`: provider txn id `TX-STUB-n`, entitlement `active` until +6 months |
| Lease after payment | `premium: true`, `ent: [{pkg: "6_MONTH", exp}]`, 14 days |
| Device limit (default 2): D1, then D2, then D3 | D1 (least recently seen) is revoked with `DEVICE_LIMIT`. D1 then gets `403 DEVICE_REVOKED`, and `reclaim: true` returns 200. After an admin revoke, reclaim gives `403 DEVICE_REVOKED` with details `ADMIN`. Admin restore returns 200 |
| Sync push of 7 events, then the same batch again gzipped | 6 accepted and 1 `INVALID_ID`, identically both times. The database row counts did not change on replay |
| Server re-grade | the client claimed 3/3 and passed; the server stored **1/3, failed** (one wrong answer, and one option that belongs to another question) |
| Last-write-wins | `FLAG_SET flagged:false` at 04:00 lost to `flagged:true` at 05:00 |
| `GET /sync/pull?since=` | flags, bookmarks, readingProgress and mockTests returned as specified |
| 501 events | `400 BATCH_TOO_LARGE` |
| Premium topic as a free user | `403 SUBSCRIPTION_REQUIRED` (details `PREMIUM_REQUIRED`) |
| Free mock used offline (via sync), then `POST /mock-tests/start` | eligibility `canStart: false`, then `403 FREE_USAGE_EXCEEDED`. The lease showed `free.mockTestsUsed: 1` |
| `GET /admin/billing/summary`, `/admin/users/{id}/activity`, `PUT /admin/subscription-packages/reorder` | correct totals, activity and new sort order. A student gets 403 on admin routes |
| Telebirr without a phone / with a phone | `400 phone is required…`; with a phone, `pending` with no URL and the prompt message |

## What changed

### Schema (`V4__billing_offline.sql`, idempotent; V1, V2 and V3 untouched)

- **`subscription_packages`**:
  - adds `sale_price_minor` and `licence_category_scope JSONB`, plus checks;
  - adds `sort_order`, `badge`, `available_from`, `available_until`, `max_devices` and `offline_lease_days` (IF NOT EXISTS);
  - drops any `UNIQUE(jurisdiction_id, period)`.
- **`payments`**: adds `checkout_method` (`ARIFPAY_CHECKOUT|ARIFPAY_TELEBIRR`), `last_gateway_check_at`, and indexes for reconciliation.
- **`devices`**: adds `revoked_reason` (`DEVICE_LIMIT|ADMIN`).
- **`entitlement_leases`**: adds `jti` and `package_code`.
- **Sync columns**:
  - `updated_at` and `occurred_at` on `question_flags` and `section_bookmarks`;
  - `occurred_at` on `reading_progress`;
  - `received_at` on `revision_attempts`;
  - `client_session_id` and `received_at` on `mock_tests`.
- **New table `sync_tombstones(user_id, entity FLAG|BOOKMARK, entity_id, occurred_at, deleted_at)`**: it records un-flag and un-bookmark, so they survive pull.

### Code (new packages: `module/license`, `module/device`, `module/sync`)

**Packages:**
- `SubscriptionPackage` has `isLifetime()`, `activeSalePriceMinor(now)` and `effectivePriceMinor(now)`. An explicit `salePriceMinor` wins. Otherwise `saleType` PERCENTAGE or FIXED applies until `saleExpireAt`. A sale only counts if it is below the list price.
- Admin validation:
  - sale below list price;
  - `availableFrom` before `availableUntil`;
  - `maxDevices` and `offlineLeaseDays` ≥ 1;
  - `LIFETIME` exactly when there is no `durationMonths`.
- Reorder is new.

**ArifPay:**
- `ArifPayGatewayAdapter`, `ArifPayPaymentService`, `ArifPayReconciliationScheduler`, `ArifPayWebhookController`, `ArifPayProperties`, and `PaymentGatewayRegistry` (Chapa is still present but unused for new payments).
- The webhook is **only a trigger**: the body is stored in `webhook_events` and never trusted. The server re-reads the session from ArifPay, checks the nonce and amount, then finalises.
- Status mapping is defensive:
  - `SUCCESS/COMPLETED/PAID/…` → succeeded;
  - `FAILED/CANCELLED/…` → failed;
  - `EXPIRED/TIMEOUT` → expired;
  - anything else, including HTTP errors → pending.

**Finalisation (`PaymentFinalizationService.applyOnlineGatewayResult`):**
- It locks the payment row and is idempotent.
- An amount mismatch → `review_required`.
- A success arriving after a local expiry is still honoured.
- It creates or extends the entitlement.
- A **lifetime entitlement is never shortened or replaced**.

**Enforcement:**
- `EntitlementService` is the `@Primary` implementation of BE-2's `EntitlementChecker`.
- Premium means an active entitlement.
- Free mock allowance: `free_usage_configs`, then `system_config free.mock_tests`, then 1.
- Used free mocks = max(`mock_tests` count, `user_free_usage.mock_tests_taken`).
- `EntitlementExceptionAdvice` turns every premium gate into **403**, which was 402 before. `error.code` is always `SUBSCRIPTION_REQUIRED` or `FREE_USAGE_EXCEEDED`. A module-specific code is kept in `error.details`.

**Lease:**
- `Ed25519Jws` is built on the JDK only.
- `LicenseKeyService`:
  - in the prod or production profile, startup fails without `LICENSE_SIGNING_PRIVATE_KEY`;
  - otherwise it uses a dev key file.
- Also new: `LeaseService` and `DeviceService`.

**Sync:**
- `GzipRequestFilter` (only `/api/v1/sync/**`).
- `SyncEventApplier`: one transaction per event; the event id is claimed first.
- `SyncMockGrader` now **delegates to BE-2's `GradingService`**.
- `SyncService`.

**Reports:** `BillingReportService` and `/admin/billing/summary`.

**Small fixes found during the smoke tests:**
- Webhook checks have their own throttle, so a client poll no longer delays a webhook.
- The `Idempotency-Key` header is accepted as well as the body field.
- Pull SQL no longer fails with `LIMIT5000`.

---

## API reference (for M-2 and W-2)

Envelope: every JSON answer is `{ "success": true, "data": … }` or `{ "success": false, "error": { "code", "message", "details"? } }`. Times are ISO-8601 UTC. Money is integer santim (`…Minor`) in ETB.

### Packages

`GET /api/v1/subscription-packages?lang=am|om|ti|en&jurisdictionId=` (public)
- `jurisdictionId` defaults to ET.
- Language comes from `lang`, then `Accept-Language`, then the BE-1 fallback.
- Returns active and currently available packages, sorted by `sortOrder`, then price.

Alias: `GET /api/v1/jurisdictions/{jurisdictionId}/subscription-packages`. Also `GET /api/v1/subscription-packages/{id}` and `/code/{code}`.

```json
{ "id": 2, "code": "6_MONTH", "name": "የ6 ወር ጥቅል", "description": "…", "featuresMd": null,
  "amountMinor": 60000, "amountMajor": 600.0, "currency": "ETB",
  "period": "6_MONTH", "periodDisplay": "6 Months", "durationMonths": 6, "isLifetime": false,
  "sortOrder": 20, "badge": "popular", "availableFrom": null, "availableUntil": null,
  "maxDevices": null, "offlineLeaseDays": null, "licenceCategoryScope": [],
  "salePriceMinor": 45000, "saleEndsAt": "2026-12-31T21:00:00Z",
  "payableMinor": 45000,
  "saleType": "NONE", "saleValue": null, "saleExpireAt": null, "isActive": true,
  "jurisdictionId": 1, "jurisdictionCode": "ET", "jurisdictionName": "Ethiopia", "createdAt": "…", "updatedAt": "…" }
```

- **Show `payableMinor`.** That is the amount charged.
- When `salePriceMinor` is present, strike through `amountMinor`. `salePriceMinor` and `saleEndsAt` are omitted when there is no active sale.
- `maxDevices` or `offlineLeaseDays` = null means the server default applies (2 devices; 14 days, or 60 for lifetime).
- `licenceCategoryScope`: an empty list means every licence category.

### Payments (ArifPay)

`POST /api/v1/billing/payments` (auth)
```json
{ "subscriptionPackageId": 2, "method": "ARIFPAY_CHECKOUT", "phone": "0911223344", "idempotencyKey": "uuid-optional" }
```

- `method` is `ARIFPAY_CHECKOUT` (the hosted page: Telebirr, CBE Birr, cards and others) or `ARIFPAY_TELEBIRR` (a USSD push; **`phone` required**, accepted as `09…`, `07…`, `+2519…` or `2519…`). It defaults to `ARIFPAY_CHECKOUT`; any other value gives 400.
- The idempotency key can be the body field `idempotencyKey` or the header `Idempotency-Key`. The same key returns the same payment, with no new gateway session.

Response **201**:
```json
{ "paymentId": 1, "paymentReference": "PAY-1796967569586-79FE3FBB", "status": "pending",
  "checkoutUrl": "https://checkout.arifpay.net/…", "method": "ARIFPAY_CHECKOUT",
  "message": "Complete the payment on the ArifPay page", "gatewayReference": "…",
  "amountMinor": 60000, "currency": "ETB", "paymentChannel": "ONLINE_PAYMENT", "paymentMethodCode": "ARIFPAY",
  "subscriptionPeriodSnapshot": "6_MONTH", "durationMonthsSnapshot": 6, "paymentExpiresAt": "…" }
```

- `checkoutUrl` is null for Telebirr. Show `message` ("Approve the payment in the Telebirr prompt on your phone") and poll.
- Errors: 400 for an unknown package or method, a missing or invalid phone, or a gateway refusal. In that case the payment row is stored as `failed` with a reason. 401 without auth.

**Status: both paths work and return the same body.**
- `GET /api/v1/billing/payments/{reference}`: the contract path.
- `GET /api/v1/billing/payments/reference/{reference}`: the alias the web uses.

An all-digits value is looked up as the numeric `id`; anything else as the `paymentReference`. Only the owner can read a payment: an unknown value gives 404, and someone else's payment gives 400 `You do not own this payment`.

For an open ArifPay payment, the call first asks ArifPay for the current status (at most once per 8 s per payment), so polling alone completes a payment even if the webhook never arrives.

```json
{ "id": 1, "paymentReference": "PAY-…", "status": "succeeded", "method": "ARIFPAY_CHECKOUT",
  "checkoutUrl": "…", "failureReason": null, "providerTransactionId": "…", "paidAt": "…",
  "amountMinor": 60000, "currency": "ETB", "paymentExpiresAt": "…",
  "entitlementId": 1, "entitlementStatus": "active", "entitlementStartsAt": "…", "entitlementExpiresAt": "2027-06-11T05:39:31Z", … }
```

- `status` is one of `initiated | pending | succeeded | failed | expired | review_required | refunded`. Terminal statuses are everything except `initiated` and `pending`.
- `review_required` (for example an amount mismatch) → show "we are checking your payment" and point the user to support.
- Client flow (CONTRACT §8):
  - poll every 3 s for up to 3 min;
  - on `succeeded`, call `POST /license/lease`;
  - ArifPay returns the browser to `{PUBLIC_WEB_URL}/payment/return?ref=PAY-…` with `&status=cancelled` or `&status=error` on those exits.

`GET /api/v1/billing/payments` lists the user's payments (unchanged). Manual transfer and verify.et are unchanged.

**Webhook** (server to server): `POST|GET /api/v1/webhooks/billing/arifpay?ref={paymentReference}` (public). It always answers `200 "OK <outcome>"`. It is only a trigger, so the body is not trusted.

### Lease

`POST /api/v1/license/lease` (auth)
```json
{ "deviceId": "uuid", "platform": "android|ios|web", "model": "Pixel 7", "appVersion": "1.0.0", "reclaim": false }
```

Response **200**: `{ "token": "<compact JWS>", "keyId": "dev-…", "serverTime": "…", "leaseUntil": "…", "premium": true }`

Token header: `{"alg":"EdDSA","kid":"…","typ":"JWT"}`. Payload:

```json
{ "sub": "user-uuid", "did": "device-uuid", "premium": true,
  "ent": [ { "pkg": "6_MONTH", "exp": "2027-06-11T05:39:31Z", "lc": ["AUTO"] } ],
  "free": { "topicIds": [1], "bookIds": [2], "mockTests": 1, "mockTestsUsed": 0 },
  "iat": 1796967571, "lease_until": 1798177171, "srv_time": 1796967571, "jti": "uuid" }
```

**Payload fields:**
- `exp` is null for a lifetime package.
- `lc` (the licence-category scope) appears only when the package is scoped.
- `free.topicIds` lists free topics, including children of free parents. `free.bookIds` lists free books.

**Lease length** (`lease_until`):
- Premium: now plus the package's `offlineLeaseDays`, or else 14 days (60 for lifetime), never past the entitlement expiry.
- Free: now plus 30 days.

**Device limit:**
- It applies only while premium: `maxDevices` from the package, otherwise 2.
- A new device beyond the limit revokes the least recently seen *other* device.

**403 `DEVICE_REVOKED`** (`details` = `DEVICE_LIMIT` or `ADMIN`):
- The device lost its seat. The app drops to the free tier and shows "signed out because the account is used on other devices".
- A user action ("use on this device") resends with `reclaim: true`. That takes the seat back and revokes another device.
- Reclaim is refused when an admin revoked the device (`details: "ADMIN"`).

`GET /api/v1/license/public-keys` (public) returns `[ { "keyId", "alg": "EdDSA", "publicKey": "<base64url raw 32 bytes>" } ]`. It includes previous keys from `LICENSE_PREVIOUS_PUBLIC_KEYS` during rotation.

The dev public key is in `_handoff/dev-license-public-key.txt`.

### Sync

`POST /api/v1/sync/push` (auth). It accepts `Content-Encoding: gzip`, at most 500 events (otherwise 400 `BATCH_TOO_LARGE`), with a 20 MB decompressed cap.

```json
{ "deviceId": "uuid", "lastPulledAt": "ISO-optional",
  "events": [ { "id": "uuid", "type": "PRACTICE_ATTEMPT", "occurredAt": "ISO", "payload": { } } ] }
```

| Type | Payload the server reads | Notes |
|---|---|---|
| `PRACTICE_ATTEMPT` | `questionId`, `selectedOptionId`, `timeMs?`, `sessionId?` | `isCorrect` is **computed on the server**; the client value is ignored. `sessionId` should be a UUID, otherwise the server derives a session |
| `MOCK_TEST_COMPLETED` | `sessionId`, `questionIds[]` (≤ 300), `answers[{questionId, selectedOptionId}]`, `licenceCategoryId?`, `configId?`, `startedAt?`, `durationSec?` | Re-graded by the server with BE-2's `GradingService`. The pass mark comes from the config, scaled when fewer questions than the config were drawn. A repeated `sessionId` is accepted without a second row |
| `READING_PROGRESS` | `sectionId`, `progress` 0..1, `completed?` | Last write wins by `occurredAt` |
| `FLAG_SET` | `questionId`, `flagged` (boolean) | Last write wins; an un-flag is stored as a tombstone |
| `BOOKMARK_SET` | `sectionId`, `bookmarked` (boolean) | Last write wins; an un-bookmark is stored as a tombstone |

Response **200**:
```json
{ "accepted": ["uuid"], "rejected": [ { "id": "uuid", "reason": "UNKNOWN_QUESTION" } ],
  "failed": [ { "id": "uuid", "reason": "RETRY_LATER" } ],
  "serverTime": "ISO", "lease": { "token", "keyId", "serverTime", "leaseUntil", "premium" }, "deviceRevoked": true }
```

**Response fields:**
- `accepted`: applied, or already seen. **Remove these from the outbox.**
- `rejected`: permanent. **Remove them too.** Reasons: `INVALID_ID`, `DUPLICATE_ID` (the id belongs to another user), `UNKNOWN_TYPE`, `INVALID_OCCURRED_AT`, `INVALID_PAYLOAD`, `UNKNOWN_QUESTION`, `UNKNOWN_OPTION`, `UNKNOWN_SECTION`, `UNKNOWN_CONFIG`, `UNKNOWN_LICENCE_CATEGORY`.
- `failed`: a server error. **Keep these and retry later.**
- `lease`: a fresh lease; replace the stored one.
- `deviceRevoked: true` (with `lease` omitted): handle it like the lease endpoint's 403 `DEVICE_REVOKED`. The events are still applied.
- `occurredAt` more than 5 minutes in the future is clamped to the server time.

`GET /api/v1/sync/pull?since=ISO&deviceId=uuid` (auth). `deviceId` can also go in the `X-Device-Id` header. It touches `devices.last_seen`.

```json
{ "serverTime": "ISO",
  "flags": [ { "questionId": 2, "flagged": true, "updatedAt": "…" } ],
  "bookmarks": [ { "sectionId": 1, "bookmarked": true, "updatedAt": "…" } ],
  "readingProgress": [ { "sectionId": 1, "progress": 0.5, "completed": false, "updatedAt": "…" } ],
  "mockTests": [ { "sessionId": "offline-mock-1", "id": 1, "licenceCategoryId": 2, "score": 1, "passed": false, "total": 3, "passMark": 3, "completedAt": "…" } ] }
```

- `flagged: false` and `bookmarked: false` entries come from tombstones; delete them locally.
- Store `serverTime` and send it as `since` next time.
- Each list holds at most 5000 entries.

### Premium gates (all modules)

Gates answer **403** with `error.code` = `SUBSCRIPTION_REQUIRED` (premium content) or `FREE_USAGE_EXCEEDED` (the free mock is used up). `error.details` may carry the module's own code (`PREMIUM_REQUIRED`, `MOCK_TEST_LIMIT_REACHED`). Clients should open the paywall on either code. **This was 402 before.** BE-2's Swagger text still says 402; the HTTP answer is 403.

### Admin (role ADMIN)

| Method | Path | Notes |
|---|---|---|
| GET | `/api/v1/admin/subscription-packages` (`?jurisdictionId`, `/search`, `/{id}`, `/code/{code}`) | All packages, including inactive ones; also returns `configuredSalePriceMinor` |
| POST | `/api/v1/admin/subscription-packages` | Fields below |
| PUT | `/api/v1/admin/subscription-packages/{id}` | The same fields, all optional, plus `clearSale: true` and `clearAvailability: true` |
| PUT | `/api/v1/admin/subscription-packages/reorder` | `{ "ids": [3,2,1] }` sets `sortOrder` to 10, 20, 30… in that order |
| POST | `/api/v1/admin/subscription-packages/{id}/activate` / `/deactivate` | |
| DELETE | `/api/v1/admin/subscription-packages/{id}` | |
| GET | `/api/v1/admin/billing/summary?from=YYYY-MM-DD&to=YYYY-MM-DD` | Addis Ababa calendar days, inclusive. Default: the last 30 days |
| GET | `/api/v1/admin/users/{userId}/devices` | `[ { id, deviceId, platform, model, appVersion, firstSeen, lastSeen, revokedAt, revokedReason, active } ]` |
| POST | `/api/v1/admin/devices/{id}/revoke` / `/restore` | `{id}` is the numeric `id` from the device list |
| GET | `/api/v1/admin/users/{userId}/activity` | `{ lastSeen, lastEventAt, eventsByType{TYPE:{accepted,rejected}}, practiceAttempts, mockTests{completed,passed,lastCompletedAt}, readingSections{touched,completed}, premium, entitlement, devices[], leases[] }` |

Package create and update fields:
- `jurisdictionId`, `code`, `name`, `description`, `amountMinor`, `currency`;
- `period` (`1_MONTH|6_MONTH|1_YEAR|LIFETIME|…`), `durationMonths` (null exactly for LIFETIME);
- `isActive`;
- sale: `saleType` (`NONE|PERCENTAGE|FIXED`), `saleValue`, `saleExpireAt`, **or** a direct `salePriceMinor`;
- `sortOrder`, `badge`, `availableFrom`, `availableUntil`;
- `maxDevices`, `offlineLeaseDays`, `licenceCategoryScope` (licence-category codes, e.g. `["AUTO"]`);
- `translations` (`{"am": {"name", "description"}, …}`).

Several packages may now share a period (the unique constraint was removed).

Summary response:
- `{ from, to, timeZone, currency }`;
- `totals{payments, revenueMinor, payers}`;
- `byPackage[{packageId, code, payments, revenueMinor}]`;
- `byMethod[{method, channel, payments, revenueMinor}]`;
- `byDay[{date, payments, revenueMinor}]`;
- `paymentsCreatedByStatus{status: n}`;
- `activeEntitledUsers`;
- `devicesSeen{last7Days, last30Days, users7Days, users30Days}`.

Revenue counts succeeded payments by `paid_at`.

---

## Environment variables (no secret has a default)

| Variable | Default | Purpose |
|---|---|---|
| `ARIFPAY_API_KEY` | **none** | The `x-arifpay-key` header. If unset, the app still boots, and ArifPay payment creation fails with 400 |
| `ARIFPAY_BASE_URL` | empty → `https://gateway.arifpay.org` (sandbox) or `https://gateway.arifpay.net` | Gateway root |
| `ARIFPAY_SANDBOX` | `true` | **Set `false` in production** |
| `ARIFPAY_SANDBOX_SIM_MODE` | empty | Sandbox only: the `x-arifpay-sim-mode` header (`SUCCESS`/`FAIL`) |
| `ARIFPAY_NOTIFY_URL` | `{BACKEND_BASE_URL}/api/v1/webhooks/billing/arifpay` | Must be reachable from the internet |
| `PUBLIC_WEB_URL` | `FRONTEND_BASE_URL`, else `http://localhost:3000` | Base of the success, cancel and error URLs (`/payment/return?ref=`) |
| `ARIFPAY_LANG` | `EN` | Checkout page language |
| `ARIFPAY_SESSION_EXPIRY_MINUTES` / `ARIFPAY_EXPIRY_GRACE_MINUTES` | 180 / 240 | Session `expireDate`; the reconciler gives up after expiry plus grace |
| `ARIFPAY_EXPIRE_ZONE` | `Africa/Addis_Ababa` | The zone `expireDate` is written in |
| `ARIFPAY_TELEBIRR_MODE` | `direct` | `direct` (one call) or `two-step` (create a session, then push) |
| `ARIFPAY_PAYMENT_METHODS` | empty (omitted) | Optional comma list sent as `paymentMethods` |
| `ARIFPAY_BENEFICIARY_ACCOUNT` / `ARIFPAY_BENEFICIARY_BANK` | empty (omitted) | Optional `beneficiaries` entry |
| `ARIFPAY_RECONCILE_INTERVAL_MS` | 120000 | Scheduler delay |
| `LICENSE_SIGNING_PRIVATE_KEY` | **none** | Base64 (or base64url) DER **PKCS#8** Ed25519 private key. **Required in the `prod`/`production` profile; boot fails without it** |
| `LICENSE_SIGNING_KEY_ID` | derived: base64url of the first 8 bytes of SHA-256(raw public key) | `kid` |
| `LICENSE_PREVIOUS_PUBLIC_KEYS` | empty | `kid1:pubB64url,kid2:pub` keys, still published during rotation |
| `LICENSE_DEV_KEY_FILE` | `./.dev-license-key` | Dev only: generated on first run. The file is gitignored |

Making a production key with Node:
```js
const k = require('crypto').generateKeyPairSync('ed25519');
console.log(k.privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64'));
```

Lease tunables live in `system_config`: `lease.default_days` (14), `lease.lifetime_days` (60), `lease.free_days` (30) and `device.default_max` (2). Missing keys use these defaults.

## ArifPay assumptions to confirm with ArifPay or the merchant dashboard

These come from public docs and SDKs; I could not check them against a live account. They are in `ArifPayProperties` and `ArifPayGatewayAdapter.F`, and the paths are configurable.

1. **Base URLs**: sandbox `https://gateway.arifpay.org`, production `https://gateway.arifpay.net`.
2. **Paths:**
   - create `POST /api/checkout/session`; with `ARIFPAY_SANDBOX=true` the create path is `POST /api/sandbox/c2b/session`;
   - status `GET /api/checkout/session/{sessionId}`, with fallback `GET /api/verify/transaction?uuid={sessionId}`;
   - Telebirr `POST /api/checkout/telebirr-ussd/transfer/direct`, or two-step via `/api/checkout/telebirr-ussd/transfer`.
3. **Request body:**
   - `cancelUrl`, `successUrl`, `errorUrl`, `notifyUrl`, `nonce` (= our paymentReference);
   - `expireDate` (`yyyy-MM-dd'T'HH:mm:ss`, no zone, Addis local time);
   - `items[{name, quantity: 1, price (birr, major units), description}]`;
   - `phone` (`2519…`), `email`, `lang`, optional `paymentMethods` and `beneficiaries`;
   - the sandbox also sends a top-level `amount`.
   - **Confirm** the price units (birr, not santim), the phone format, the beneficiary requirement, and the valid `lang` values.
4. **Response**: `data.sessionId` and `data.paymentUrl`. Alternative field names are read defensively: `sessionId|session_id|id`, `paymentUrl|payment_url|checkoutUrl|url`.
5. **Status**: `data.transaction.transactionStatus`, or `data.transactionStatus`, or `data.status`. Also `data.transaction.transactionId`, `data.totalAmount` (birr) and `data.nonce`. The mapping is in "Code" above. Unknown values stay pending; they never succeed.
6. **Webhook**: I assumed no verifiable signature, so it is used only as a trigger. If ArifPay documents an HMAC header, add it to `ArifPayGatewayAdapter.verifySignature`. That would only allow skipping a gateway call, which is not needed.
7. Is one session per payment fine with a 3-hour expiry? Can a paid session report a different amount (fees)? A mismatch currently goes to `review_required`.

## Lease test vector (frozen in `Ed25519JwsTest`; clients should test against it)

- Private seed (RFC 8032 TEST 1, public test key, never use it for real): `9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60`
- Public key, hex: `d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a`
- Public key, base64url: `11qYAYKxCrfVS_7TyWQHOg7hcvPapiMlrwIaaPcHURo`
- kid: `test-vector-1`
- Payload (exact bytes):
  `{"sub":"00000000-0000-4000-8000-000000000001","did":"00000000-0000-4000-8000-000000000002","premium":true,"ent":[{"pkg":"6_MONTH","exp":"2027-06-11T00:00:00Z"}],"free":{"topicIds":[1],"bookIds":[2],"mockTests":1,"mockTestsUsed":0},"iat":1765440000,"lease_until":1766649600,"srv_time":1765440000,"jti":"00000000-0000-4000-8000-000000000003"}`
- Token (Ed25519 is deterministic, so the token is byte-exact):

```
eyJhbGciOiJFZERTQSIsImtpZCI6InRlc3QtdmVjdG9yLTEiLCJ0eXAiOiJKV1QifQ.eyJzdWIiOiIwMDAwMDAwMC0wMDAwLTQwMDAtODAwMC0wMDAwMDAwMDAwMDEiLCJkaWQiOiIwMDAwMDAwMC0wMDAwLTQwMDAtODAwMC0wMDAwMDAwMDAwMDIiLCJwcmVtaXVtIjp0cnVlLCJlbnQiOlt7InBrZyI6IjZfTU9OVEgiLCJleHAiOiIyMDI3LTA2LTExVDAwOjAwOjAwWiJ9XSwiZnJlZSI6eyJ0b3BpY0lkcyI6WzFdLCJib29rSWRzIjpbMl0sIm1vY2tUZXN0cyI6MSwibW9ja1Rlc3RzVXNlZCI6MH0sImlhdCI6MTc2NTQ0MDAwMCwibGVhc2VfdW50aWwiOjE3NjY2NDk2MDAsInNydl90aW1lIjoxNzY1NDQwMDAwLCJqdGkiOiIwMDAwMDAwMC0wMDAwLTQwMDAtODAwMC0wMDAwMDAwMDAwMDMifQ.UBBDT4AEAgrEHfPydhZfVHmbwa5ALlWYEHrZZJrhyxWB20VQFz3bEfX9GEUUD4xlzfJ-5IAwqLBblns8FkbNAQ
```

Independently verified with Node `crypto.verify(null, …)`: `valid: true`. Verify over the ASCII bytes of `header.payload`.

Clients must **not** re-serialise the payload before checking the signature. Parse it only after verifying.

## Known issues and follow-ups

1. **Practice attempts**:
   - `revision_attempts` is unique per (user, question, session), so answering the same question twice in one offline session keeps only the first answer.
   - `points_awarded` is 0 for offline attempts.
2. **The reclaim can ping-pong** between two devices beyond the limit if both users keep pressing "use here". The `DEVICE_LIMIT` revocations are visible in the admin device list.
3. **Free mock counting** counts every `mock_tests` row, including tests taken while premium. A user whose premium lapses may therefore have no free mock left. This is intended (it prevents farming) but is a product decision.
4. **Gate status is now 403, not 402.** W-1's web code and old clients that check 402 must check 403 plus the code. BE-2's Swagger descriptions still say 402.
5. **Online flag and bookmark deletes** in BE-2's online endpoints do not write `sync_tombstones`. An online un-flag therefore does not reach other devices through pull until it is flagged or unflagged again via sync. The fix is a one-line insert in BE-2's delete paths, or a DB trigger.
6. **Boot needs non-blank R2 keys** (BE-2's S3 client). The tests used dummy values `R2_ENDPOINT=http://localhost:9 R2_ACCESS_KEY=dummy …`.
7. **Flyway**: V4 is written to apply after BE-2's V3 and is idempotent. If V3 changes the same columns later, V4's `IF NOT EXISTS` guards keep it safe.
8. **`zey-drive-be/.dev-license-key` already exists in the real tree** (created by another stream's run at 05:45). `_handoff/dev-license-public-key.txt` carries its public key (`kid=dev-3AZ0_BkdCz0`). My own smoke runs used a mirror copy with a different dev key, so do not mix tokens.
9. **The ArifPay reconciler is in-process** (`@Scheduled`). With more than one backend instance, every instance reconciles. That is safe because finalisation locks and is idempotent, but it repeats gateway calls.
10. Chapa is still wired (`ChapaGatewayAdapter`, `BillingWebhookService`), but new online payments always go to ArifPay when the method's provider is ARIFPAY.
