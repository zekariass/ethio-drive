# Phone OTP Authentication API

Phone-based authentication using Ethiopian phone numbers and one-time passwords (OTP). Users sign in with their phone number — no separate registration endpoint is needed. If no account exists for the phone number, one is created automatically on successful OTP verification.

**Base URL:** `/api/v1/auth`

**Auth required:** None (both endpoints are public)

---

## Table of Contents

- [Overview](#overview)
- [Ethiopian Phone Number Format](#ethiopian-phone-number-format)
- [Configuration & Limits](#configuration--limits)
- [Endpoints](#endpoints)
  - [POST /phone/request-otp](#post-phonerequest-otp)
  - [POST /phone/verify-otp](#post-phoneverify-otp)
- [Data Objects](#data-objects)
- [Error Responses](#error-responses)
- [Frontend Integration Guide](#frontend-integration-guide)

---

## Overview

The phone OTP authentication flow is a two-step process:

1. **Request OTP** — The user submits their Ethiopian phone number. The server validates it, generates a 6-digit OTP, and sends it via SMS. The response is always a generic success message — it does **not** reveal whether the phone number belongs to an existing user.

2. **Verify OTP** — The user submits their phone number along with the 6-digit OTP they received. If the OTP is valid and not expired, the server either:
   - **Authenticates** the existing user associated with that phone number, or
   - **Creates a new account** automatically (`auth_provider = "phone"`, `role = "student"`, `is_guest = false`) and authenticates it.

   In both cases, the response returns JWT `accessToken` and `refreshToken`.

### Key Behaviors

| Behavior | Description |
|----------|-------------|
| Auto-account creation | No separate registration step. A new user is created on first successful OTP verification. |
| OTP storage | Only the SHA-256 hash of the OTP is stored in the database — never the plaintext OTP. |
| OTP expiry | Each OTP is valid for **10 minutes** from the time of request. |
| OTP consumption | An OTP is consumed (single-use) immediately upon successful verification. It cannot be reused. |
| Previous OTP invalidation | Requesting a new OTP invalidates all previously active OTPs for that phone number. |
| Resend cooldown | After requesting an OTP, the user must wait **60 seconds** before requesting another. |
| Attempt limit | A single OTP allows up to **5** verification attempts. After that, a new OTP must be requested. |
| Rate limiting | Per-phone: **5 OTP requests per hour**. Per-IP: **20 OTP requests per hour**. |
| User existence | The `request-otp` response never reveals whether a user account exists for the given phone number. |
| Non-Ethiopian numbers | Only Ethiopian phone numbers (starting with `09`, `07`, `+2519`, or `+2517`) are supported. Other numbers are rejected with a `BAD_REQUEST` error. |

---

## Ethiopian Phone Number Format

The server accepts Ethiopian phone numbers in the following formats and normalizes them to the canonical `251XXXXXXXXX` format internally:

| Input format | Example | Canonical (stored) |
|--------------|---------|---------------------|
| `0` + 9 digits | `0912345678` | `251912345678` |
| 9 digits (no prefix) | `912345678` | `251912345678` |
| `251` + 9 digits | `251912345678` | `251912345678` |
| `+251` + 9 digits | `+251912345678` | `251912345678` |

**Valid Ethiopian mobile numbers** start with `9` or `7` after the country code `251`:

- `2519XXXXXXXX` — Ethio Telecom / Safaricom (9-series)
- `2517XXXXXXXX` — Safaricom (7-series)

The frontend may send any of the above formats. The server normalizes before processing. Spaces, dashes, and other non-digit characters are stripped automatically.

**Invalid examples** (will be rejected):

| Input | Reason |
|-------|--------|
| `+1234567890` | Non-Ethiopian country code |
| `251812345678` | Invalid prefix (must start with 9 or 7) |
| `0812345678` | Invalid prefix (must start with 09 or 07) |
| `12345` | Too short / not an Ethiopian number |

---

## Configuration & Limits

These values are configurable on the backend via environment variables. The defaults are shown below:

| Setting | Default | Env Variable |
|---------|---------|--------------|
| OTP expiry | 10 minutes | `SMS_OTP_EXPIRY_MINUTES` |
| Resend cooldown | 60 seconds | `SMS_OTP_RESEND_COOLDOWN_SECONDS` |
| Max verification attempts per OTP | 5 | `SMS_OTP_MAX_ATTEMPTS` |
| Rate limit per phone (per hour) | 5 | `SMS_OTP_RATE_LIMIT_PER_PHONE` |
| Rate limit per IP (per hour) | 20 | `SMS_OTP_RATE_LIMIT_PER_IP` |
| SMS provider | `dummy` (logs only) | `SMS_PROVIDER` |
| Expose OTP in dev logs | `false` | `SMS_EXPOSE_OTP_IN_DEV` |

> **Note:** In development with `SMS_PROVIDER=dummy` and `SMS_EXPOSE_OTP_IN_DEV=true`, the generated OTP is printed in the server logs. In production, the OTP is never exposed in logs or API responses.

---

## Endpoints

### POST /phone/request-otp

Request a 6-digit OTP to be sent to an Ethiopian phone number via SMS.

**Auth required:** No

**Rate limited:** Yes (per phone and per IP)

#### Request

```
POST /api/v1/auth/phone/request-otp
Content-Type: application/json
```

**Request Body:** `RequestOtpRequest`

| Field        | Type   | Required | Validation | Description |
|--------------|--------|----------|------------|-------------|
| `phoneNumber` | String | Yes      | Not blank  | Ethiopian phone number in any accepted format (see [Phone Number Format](#ethiopian-phone-number-format)) |

**Example Request:**

```json
{
  "phoneNumber": "0912345678"
}
```

Other valid `phoneNumber` values:

```json
{ "phoneNumber": "912345678" }
{ "phoneNumber": "251912345678" }
{ "phoneNumber": "+251912345678" }
{ "phoneNumber": "0712345678" }
{ "phoneNumber": "+251 912 345 678" }
```

#### Response

**HTTP 200 OK**

**Response Body:** `ApiResponse<PhoneOtpResponse>`

```json
{
  "success": true,
  "data": {
    "message": "If the phone number is valid, an OTP has been sent.",
    "resendCooldownSeconds": 60
  }
}
```

| Field                  | Type    | Description |
|------------------------|---------|-------------|
| `success`              | boolean | `true` on success |
| `data.message`         | String  | Generic success message. Does **not** reveal whether a user account exists for this phone. |
| `data.resendCooldownSeconds` | int | Number of seconds the client must wait before requesting another OTP for the same phone number. Use this to drive a countdown timer in the UI. |

> **Important:** The server always returns `200 OK` with the same generic message for valid Ethiopian phone numbers, regardless of whether a user account exists. This prevents user enumeration. Invalid (non-Ethiopian) phone numbers return a `400 BAD_REQUEST` error.

#### Error Responses

| HTTP Status | Error Code | When | Example Message |
|-------------|------------|------|-----------------|
| 400 | `BAD_REQUEST` | Invalid or non-Ethiopian phone number | `"Invalid Ethiopian phone number. Only Ethiopian numbers starting with 09, 07, +2519, or +2517 are supported."` |
| 400 | `VALIDATION_ERROR` | `phoneNumber` field is blank or missing | `"Phone number is required"` |
| 429 | `TOO_MANY_REQUESTS` | Resend cooldown not elapsed | `"Please wait 45 seconds before requesting a new OTP."` |
| 429 | `TOO_MANY_REQUESTS` | Per-phone rate limit exceeded (5/hour) | `"Too many OTP requests for this phone number. Please try again later."` |
| 429 | `TOO_MANY_REQUESTS` | Per-IP rate limit exceeded (20/hour) | `"Too many OTP requests from this IP. Please try again later."` |

**Example Error Response (429 — Cooldown):**

```json
{
  "success": false,
  "error": {
    "code": "TOO_MANY_REQUESTS",
    "message": "Please wait 45 seconds before requesting a new OTP."
  }
}
```

---

### POST /phone/verify-otp

Verify the OTP sent to a phone number and authenticate the user. If no user account exists for the phone number, a new account is created automatically.

**Auth required:** No

#### Request

```
POST /api/v1/auth/phone/verify-otp
Content-Type: application/json
```

**Request Body:** `VerifyOtpRequest`

| Field        | Type   | Required | Validation | Description |
|--------------|--------|----------|------------|-------------|
| `phoneNumber` | String | Yes      | Not blank  | Ethiopian phone number in any accepted format |
| `otp`         | String | Yes      | Not blank, exactly 6 characters | The 6-digit OTP code received via SMS |

**Example Request:**

```json
{
  "phoneNumber": "0912345678",
  "otp": "123456"
}
```

#### Response

**HTTP 200 OK**

**Response Body:** `ApiResponse<AuthResponse>`

```json
{
  "success": true,
  "data": {
    "userId": "550e8400-e29b-41d4-a716-446655440000",
    "email": null,
    "fullName": null,
    "role": "student",
    "authProvider": "phone",
    "guest": false,
    "emailVerified": false,
    "activeJurisdictionId": null,
    "activeJurisdiction": null,
    "userLanguages": null,
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "message": "Phone authentication successful."
  }
}
```

| Field                  | Type              | Description |
|------------------------|-------------------|-------------|
| `success`              | boolean           | `true` on success |
| `data.userId`          | UUID (String)     | Unique user identifier |
| `data.email`           | String \| null    | User email (will be `null` for phone-only accounts) |
| `data.fullName`        | String \| null    | User's full name (will be `null` for newly created phone accounts) |
| `data.role`            | String            | User role — `"student"` for phone-created accounts |
| `data.authProvider`    | String            | Authentication provider — `"phone"` for phone OTP accounts |
| `data.guest`           | boolean           | Always `false` for phone OTP accounts |
| `data.emailVerified`   | boolean           | `false` for phone-only accounts (no email to verify) |
| `data.activeJurisdictionId` | Long \| null | ID of the user's active jurisdiction (will be `null` for new accounts until they select one) |
| `data.activeJurisdiction` | Object \| null   | Active jurisdiction details (will be `null` for new accounts) |
| `data.userLanguages`   | Array \| null     | User's language preferences (will be `null` for new accounts) |
| `data.accessToken`     | String            | JWT access token. Include in `Authorization: Bearer <token>` header for authenticated requests. Valid for 15 minutes. |
| `data.refreshToken`    | String            | JWT refresh token. Use with `POST /api/v1/auth/refresh` to obtain a new access token. Valid for 7 days. |
| `data.message`         | String            | `"Phone authentication successful."` |

> **Note for new users:** Fields like `email`, `fullName`, `activeJurisdictionId`, `activeJurisdiction`, and `userLanguages` will be `null` for newly created phone accounts. The frontend should guide the user through an onboarding/profile-completion flow (e.g., selecting a jurisdiction and language) after their first phone login.

#### Error Responses

| HTTP Status | Error Code | When | Example Message |
|-------------|------------|------|-----------------|
| 400 | `BAD_REQUEST` | Invalid or non-Ethiopian phone number | `"Invalid Ethiopian phone number. Only Ethiopian numbers starting with 09, 07, +2519, or +2517 are supported."` |
| 400 | `VALIDATION_ERROR` | Missing/blank fields or OTP not 6 digits | `"OTP must be 6 digits"` / `"Phone number is required"` |
| 401 | `UNAUTHORIZED` | No active (non-expired, non-consumed) OTP found | `"Invalid or expired OTP"` |
| 401 | `UNAUTHORIZED` | Wrong OTP (attempt count incremented) | `"Invalid or expired OTP"` |
| 429 | `TOO_MANY_REQUESTS` | Max verification attempts exceeded (5 per OTP) | `"Too many OTP attempts. Please request a new OTP."` |

**Example Error Response (401 — Invalid OTP):**

```json
{
  "success": false,
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Invalid or expired OTP"
  }
}
```

**Example Error Response (429 — Too Many Attempts):**

```json
{
  "success": false,
  "error": {
    "code": "TOO_MANY_REQUESTS",
    "message": "Too many OTP attempts. Please request a new OTP."
  }
}
```

---

## Data Objects

### PhoneOtpResponse

Returned by `POST /phone/request-otp`.

```json
{
  "message": "If the phone number is valid, an OTP has been sent.",
  "resendCooldownSeconds": 60
}
```

| Field                  | Type   | Description |
|------------------------|--------|-------------|
| `message`              | String | Generic success message (never reveals user existence) |
| `resendCooldownSeconds`| int    | Seconds to wait before requesting a new OTP |

### AuthResponse

Returned by `POST /phone/verify-otp`. See the [response table above](#response-1) for field details.

This is the same `AuthResponse` object used by all other authentication endpoints (`/register`, `/login`, `/google`, `/apple`, etc.). For phone OTP accounts, the following fields will typically be `null` on first login:

- `email` — no email associated with phone-only accounts
- `fullName` — not collected during phone OTP flow
- `activeJurisdictionId` — user hasn't selected a jurisdiction yet
- `activeJurisdiction` — same as above
- `userLanguages` — user hasn't selected languages yet

---

## Error Responses

All errors follow the standard `ApiResponse` error format:

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable error message"
  }
}
```

| Error Code | HTTP Status | Description |
|------------|-------------|-------------|
| `BAD_REQUEST` | 400 | Invalid phone number format or non-Ethiopian number |
| `VALIDATION_ERROR` | 400 | Missing required fields or invalid field values |
| `UNAUTHORIZED` | 401 | Invalid, expired, or already-used OTP |
| `TOO_MANY_REQUESTS` | 429 | Rate limit exceeded (cooldown, per-phone, per-IP, or attempt limit) |

---

## Frontend Integration Guide

### Recommended UX Flow

1. **Phone Input Screen**
   - Show a phone number input field with an Ethiopian flag prefix (+251) or a plain text field.
   - Validate client-side that the number starts with `09`, `07`, `+2519`, `+2517`, `2519`, or `2517`.
   - On submit, call `POST /phone/request-otp`.
   - On success, read `resendCooldownSeconds` from the response and start a countdown timer.
   - Show the OTP input screen.

2. **OTP Input Screen**
   - Show a 6-digit OTP input (typically 6 separate boxes or a single 6-character input).
   - Display the countdown timer from step 1. When it reaches 0, enable a "Resend OTP" button.
   - On submit, call `POST /phone/verify-otp` with the phone number and the entered OTP.
   - On success, store `accessToken` and `refreshToken` (e.g., in localStorage or secure storage).
   - Check if `activeJurisdictionId` is `null` — if so, redirect to an onboarding flow (jurisdiction/language selection).

3. **Error Handling**
   - **400 BAD_REQUEST**: Show the error message to the user (invalid phone format).
   - **401 UNAUTHORIZED**: Show "Invalid or expired OTP" and let the user re-enter or request a new OTP.
   - **429 TOO_MANY_REQUESTS (cooldown)**: Show the remaining wait time from the error message. Keep the resend button disabled.
   - **429 TOO_MANY_REQUESTS (rate limit)**: Show "Too many attempts, please try again later" and discourage rapid retries.

### Resend OTP

To resend an OTP, simply call `POST /phone/request-otp` again with the same phone number. The server will:
- Enforce the resend cooldown (60 seconds by default).
- Invalidate any previously active OTPs for that phone.
- Generate and send a new OTP.

### Token Usage

After successful verification, use the returned tokens for authenticated requests:

```
Authorization: Bearer <accessToken>
```

When the access token expires (after 15 minutes), refresh it using:

```
POST /api/v1/auth/refresh
Content-Type: application/json

{
  "refreshToken": "<refreshToken>"
}
```

### Phone Number Input Tips

- The frontend does **not** need to normalize the phone number — the server handles all normalization.
- Accept any of these user inputs: `0912345678`, `912345678`, `251912345678`, `+251912345678`, `+251 912 345 678`.
- If using a formatted input with country code prefix (`+251`), strip the prefix before sending if the user enters `09...` or `07...`.
- Do **not** send the `+` prefix separately — the server handles it.

### Example: Full Flow (cURL)

```bash
# Step 1: Request OTP
curl -X POST https://api.example.com/api/v1/auth/phone/request-otp \
  -H "Content-Type: application/json" \
  -d '{"phoneNumber": "0912345678"}'

# Response:
# {
#   "success": true,
#   "data": {
#     "message": "If the phone number is valid, an OTP has been sent.",
#     "resendCooldownSeconds": 60
#   }
# }

# Step 2: Verify OTP
curl -X POST https://api.example.com/api/v1/auth/phone/verify-otp \
  -H "Content-Type: application/json" \
  -d '{"phoneNumber": "0912345678", "otp": "123456"}'

# Response:
# {
#   "success": true,
#   "data": {
#     "userId": "550e8400-e29b-41d4-a716-446655440000",
#     "email": null,
#     "fullName": null,
#     "role": "student",
#     "authProvider": "phone",
#     "guest": false,
#     "emailVerified": false,
#     "activeJurisdictionId": null,
#     "activeJurisdiction": null,
#     "userLanguages": null,
#     "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
#     "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
#     "message": "Phone authentication successful."
#   }
# }
```

### Example: Error Cases (cURL)

```bash
# Invalid (non-Ethiopian) phone number
curl -X POST https://api.example.com/api/v1/auth/phone/request-otp \
  -H "Content-Type: application/json" \
  -d '{"phoneNumber": "+1234567890"}'

# Response (400):
# {
#   "success": false,
#   "error": {
#     "code": "BAD_REQUEST",
#     "message": "Invalid Ethiopian phone number. Only Ethiopian numbers starting with 09, 07, +2519, or +2517 are supported."
#   }
# }

# Resend cooldown not elapsed
curl -X POST https://api.example.com/api/v1/auth/phone/request-otp \
  -H "Content-Type: application/json" \
  -d '{"phoneNumber": "0912345678"}'

# Response (429):
# {
#   "success": false,
#   "error": {
#     "code": "TOO_MANY_REQUESTS",
#     "message": "Please wait 45 seconds before requesting a new OTP."
#   }
# }

# Wrong OTP
curl -X POST https://api.example.com/api/v1/auth/phone/verify-otp \
  -H "Content-Type: application/json" \
  -d '{"phoneNumber": "0912345678", "otp": "000000"}'

# Response (401):
# {
#   "success": false,
#   "error": {
#     "code": "UNAUTHORIZED",
#     "message": "Invalid or expired OTP"
#   }
# }
```
