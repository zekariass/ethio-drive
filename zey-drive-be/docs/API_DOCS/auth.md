# Authentication API

Public endpoints for user authentication, registration, password management, and social sign-in.

**Base URL:** `/api/v1/auth`

---

## Table of Contents

- [Common Response Wrappers](#common-response-wrappers)
- [Data Objects](#data-objects)
- [Authentication Endpoints](#authentication-endpoints)
  - [POST /register](#post-register)
  - [POST /login](#post-login)
  - [POST /refresh](#post-refresh)
  - [POST /logout](#post-logout)
- [Password Management Endpoints](#password-management-endpoints)
  - [POST /forgot-password](#post-forgot-password)
  - [POST /reset-password](#post-reset-password)
- [Email Verification](#email-verification)
  - [POST /verify-email](#post-verify-email)
- [Guest Authentication](#guest-authentication)
  - [POST /guest](#post-guest)
  - [POST /upgrade](#post-upgrade)
- [Social Authentication](#social-authentication)
  - [POST /google](#post-google)
  - [POST /apple](#post-apple)

---

## Common Response Wrappers

### ApiResponse\<T\>

All endpoints return responses wrapped in this envelope. Fields with `null` values are omitted.

```json
{
  "success": true,
  "data": "<T>",
  "message": "optional message",
  "error": null
}
```

| Field     | Type      | Description                         |
|-----------|-----------|-------------------------------------|
| success   | boolean   | `true` on success, `false` on error |
| data      | T \| null | Response payload                    |
| message   | string?   | Optional human-readable message     |
| error     | object?   | Present only on failure             |

### ErrorResponse

```json
{
  "code": "INVALID_CREDENTIALS",
  "message": "Invalid email or password"
}
```

---

## Data Objects

### AuthResponse

Returned by authentication endpoints (register, login, refresh, guest, social, upgrade).

```json
{
  "userId": "550e8400-e29b-41d4-a716-446655440000",
  "email": "user@example.com",
  "fullName": "John Doe",
  "role": "USER",
  "authProvider": "LOCAL",
  "guest": false,
  "emailVerified": true,
  "activeJurisdictionId": 1,
  "activeJurisdiction": {
    "id": 1,
    "code": "UK",
    "name": "United Kingdom",
    "country": {
      "id": 1,
      "code": "GB",
      "name": "Great Britain",
      "flagUrl": "https://example.com/flags/gb.svg",
      "mainLanguageCode": "en"
    }
  },
  "userLanguages": [
    {
      "id": 10,
      "jurisdictionId": 1,
      "jurisdictionCode": "UK",
      "language": {
        "id": 1,
        "code": "en",
        "name": "English",
        "displayName": "English",
        "shortDisplayName": "EN",
        "flagUrl": "https://example.com/flags/gb.svg",
        "direction": "ltr"
      }
    }
  ],
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "message": "Registration successful"
}
```

| Field               | Type              | Description                                  |
|---------------------|-------------------|----------------------------------------------|
| userId              | UUID              | User ID                                      |
| email               | String            | User email address                           |
| fullName            | String?           | User's full name                             |
| role                | String            | User role (e.g. `"USER"`, `"ADMIN"`)         |
| authProvider        | String            | Auth provider (`"LOCAL"`, `"GOOGLE"`, `"APPLE"`) |
| guest               | Boolean           | Whether this is a guest account              |
| emailVerified       | Boolean           | Whether email is verified                    |
| activeJurisdictionId| Long?             | ID of active jurisdiction                    |
| activeJurisdiction  | JurisdictionInfo? | Active jurisdiction details                   |
| userLanguages       | UserLanguageInfo[]| User's language preferences                  |
| accessToken         | String            | JWT access token (for authenticated requests) |
| refreshToken        | String            | JWT refresh token (for token refresh)        |
| message             | String?           | Optional informational message               |

### JurisdictionInfo (nested)

| Field   | Type        | Description        |
|---------|-------------|--------------------|
| id      | Long        | Jurisdiction ID    |
| code    | String      | Jurisdiction code  |
| name    | String      | Jurisdiction name  |
| country | CountryInfo | Country details    |

### CountryInfo (nested)

| Field             | Type    | Description            |
|-------------------|---------|------------------------|
| id                | Long    | Country ID             |
| code              | String  | ISO country code       |
| name              | String  | Country name           |
| flagUrl           | String  | URL to country flag    |
| mainLanguageCode  | String  | Primary language code  |

### UserLanguageInfo (nested)

| Field            | Type         | Description                |
|------------------|--------------|----------------------------|
| id               | Long         | User-language mapping ID   |
| jurisdictionId   | Long         | Jurisdiction ID            |
| jurisdictionCode | String       | Jurisdiction code          |
| language         | LanguageInfo | Language details          |

### LanguageInfo (nested)

| Field            | String  | Description                    |
|------------------|---------|--------------------------------|
| id               | Long    | Language ID                    |
| code             | String  | Language code (e.g. `"en"`)   |
| name             | String  | Language name                  |
| displayName      | String  | Display name                   |
| shortDisplayName | String  | Abbreviated display name       |
| flagUrl          | String  | URL to language flag           |
| direction        | String  | Text direction (`"ltr"`/`"rtl"`)|

---

## Authentication Endpoints

### POST /register

Register a new user account.

**Request Body:** `RegisterRequest`

```json
{
  "email": "user@example.com",
  "password": "SecurePass123",
  "fullName": "John Doe",
  "jurisdictionId": 1,
  "languageIds": [1, 2]
}
```

| Field          | Type    | Required | Description                               |
|----------------|---------|----------|-------------------------------------------|
| email          | String  | **Yes**  | User email (must be valid email format)   |
| password       | String  | **Yes**  | Password (8-128 characters)               |
| fullName       | String?  | No       | User's full name                          |
| jurisdictionId | Long    | **Yes**  | Initial jurisdiction ID                   |
| languageIds    | Long[]  | No       | Initial language preference IDs            |

**Response:** `ApiResponse<AuthResponse>` (HTTP 201 Created)

```json
{
  "success": true,
  "data": { /* AuthResponse */ }
}
```

**Errors**

| Status | Code               | When                                 |
|--------|--------------------|--------------------------------------|
| 400    | BAD_REQUEST        | Invalid email format or password too short |
| 400    | EMAIL_ALREADY_EXISTS | Email already registered           |
| 404    | RESOURCE_NOT_FOUND | Jurisdiction or language does not exist |

---

### POST /login

Login with email and password.

**Request Body:** `LoginRequest`

```json
{
  "email": "user@example.com",
  "password": "SecurePass123"
}
```

| Field     | Type   | Required | Description                  |
|-----------|--------|----------|------------------------------|
| email     | String | **Yes**  | User email (valid format)    |
| password  | String | **Yes**  | User password               |

**Response:** `ApiResponse<AuthResponse>`

```json
{
  "success": true,
  "data": { /* AuthResponse */ }
}
```

**Errors**

| Status | Code               | When                          |
|--------|--------------------|-------------------------------|
| 400    | INVALID_CREDENTIALS | Invalid email or password    |
| 403    | ACCOUNT_DISABLED   | Account is disabled           |
| 403    | EMAIL_NOT_VERIFIED | Email not yet verified        |

---

### POST /refresh

Refresh an access token using a refresh token.

**Behavior differs by user type:**

- **Registered users:** Standard JWT refresh. Requires a valid (non-expired) refresh token. If the token is expired, returns an auth error.
- **Guest users:** Uses persistent `guest_sessions` for recovery. Even if the JWT refresh token is expired, the endpoint will recover the same guest identity and issue new tokens — as long as the guest session is not revoked or expired.

**Request Body:** `RefreshTokenRequest`

```json
{
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

| Field        | Type   | Required | Description        |
|--------------|--------|----------|--------------------|
| refreshToken | String | **Yes**  | Refresh token      |

**Response:** `ApiResponse<AuthResponse>`

```json
{
  "success": true,
  "data": { /* AuthResponse */ }
}
```

**Guest refresh details:**
- The same `userId` (guest identity) is always preserved.
- A new `accessToken` and `refreshToken` are issued on each refresh.
- The `guest` field will be `true` in the response.
- The refresh token hash is rotated in the backend on every refresh.
- Revoked guest sessions cannot be refreshed.

**Errors**

| Status | Code               | When                                        |
|--------|--------------------|---------------------------------------------|
| 401    | UNAUTHORIZED       | Refresh token is invalid or malformed       |
| 401    | UNAUTHORIZED       | Refresh token expired (registered users)    |
| 401    | UNAUTHORIZED       | Guest session revoked or expired            |
| 401    | UNAUTHORIZED       | User account is deleted                     |

---

### POST /logout

Logout the authenticated user. Requires Bearer token in Authorization header.

**Headers**

| Header         | Type   | Required | Description        |
|---------------|--------|----------|--------------------|
| Authorization | String | **Yes**  | `Bearer {token}`  |

**Response:** `ApiResponse<Void>`

```json
{
  "success": true,
  "message": "Successfully logged out"
}
```

---

## Password Management Endpoints

### POST /forgot-password

Request a password reset link for the provided email. Always returns success to prevent email enumeration.

**Request Body:** `ForgotPasswordRequest`

```json
{
  "email": "user@example.com"
}
```

| Field | Type   | Required | Description              |
|-------|--------|----------|--------------------------|
| email | String | **Yes**  | User email (valid format)|

**Response:** `ApiResponse<Void>`

```json
{
  "success": true,
  "message": "If an account exists with this email, a password reset link has been sent."
}
```

---

### POST /reset-password

Reset password using the token received from the forgot-password flow.

**Request Body:** `ResetPasswordRequest`

```json
{
  "token": "reset-token-abc123",
  "newPassword": "NewSecurePass123"
}
```

| Field       | Type   | Required | Description                                                              |
|-------------|--------|----------|--------------------------------------------------------------------------|
| token       | String | **Yes**  | Password reset token from email                                         |
| newPassword | String | **Yes**  | New password (8-128 chars, must contain uppercase, lowercase, number, special char) |

**Password Requirements:**
- Minimum 8 characters, maximum 128 characters
- At least one uppercase letter
- At least one lowercase letter
- At least one number
- At least one special character (@$!%*?&)

**Response:** `ApiResponse<Void>`

```json
{
  "success": true,
  "message": "Password successfully reset. Please login with your new password."
}
```

**Errors**

| Status | Code               | When                      |
|--------|--------------------|---------------------------|
| 400    | INVALID_TOKEN      | Reset token is invalid    |
| 400    | TOKEN_EXPIRED      | Reset token has expired   |
| 400    | BAD_REQUEST        | Password doesn't meet requirements |

---

## Email Verification

### POST /verify-email

Verify a user's email address using the verification token sent during registration.

**Request Body:** `VerifyEmailRequest`

```json
{
  "token": "verification-token-abc123"
}
```

| Field | Type   | Required | Description            |
|-------|--------|----------|------------------------|
| token | String | **Yes**  | Email verification token|

**Response:** `ApiResponse<Void>`

```json
{
  "success": true,
  "message": "Email successfully verified"
}
```

**Errors**

| Status | Code               | When                      |
|--------|--------------------|---------------------------|
| 400    | INVALID_TOKEN      | Verification token is invalid |
| 400    | TOKEN_EXPIRED      | Verification token has expired |

---

## Guest Authentication

### POST /guest

Create a guest session. No email or password required.

**Request Body:** `GuestAuthRequest`

```json
{
  "jurisdictionId": 1,
  "languageIds": [1, 2]
}
```

| Field          | Type    | Required | Description                  |
|----------------|---------|----------|------------------------------|
| jurisdictionId | Long    | **Yes**  | Initial jurisdiction ID      |
| languageIds    | Long[]  | No       | Initial language preference IDs|

**Response:** `ApiResponse<AuthResponse>` (HTTP 201 Created)

```json
{
  "success": true,
  "data": { /* AuthResponse with guest: true */ }
}
```

---

### POST /upgrade

Upgrade a guest account to a full account. Requires guest JWT in Authorization header.

**Headers**

| Header         | Type   | Required | Description        |
|---------------|--------|----------|--------------------|
| Authorization | String | **Yes**  | `Bearer {token}`  |

**Request Body:** `GuestUpgradeRequest`

```json
{
  "provider": "google",
  "idToken": "google-id-token-abc123",
  "email": null,
  "password": null,
  "fullName": null,
  "jurisdictionId": 1,
  "languageIds": [1, 2]
}
```

| Field          | Type    | Required | Description                                                  |
|----------------|---------|----------|--------------------------------------------------------------|
| provider       | String  | **Yes**  | Provider type: `"google"`, `"apple"`, or `"email"`          |
| idToken        | String?  | No       | ID token from social provider (required for google/apple)   |
| email          | String?  | No       | Email (required for email provider)                         |
| password       | String?  | No       | Password (required for email provider)                      |
| fullName       | String?  | No       | User's full name                                            |
| jurisdictionId | Long?   | No       | Jurisdiction ID (if different from guest)                  |
| languageIds    | Long[]  | No       | Language preference IDs (if different from guest)           |

**Response:** `ApiResponse<AuthResponse>`

```json
{
  "success": true,
  "data": { /* AuthResponse with guest: false */ }
}
```

**Errors**

| Status | Code               | When                              |
|--------|--------------------|-----------------------------------|
| 400    | BAD_REQUEST        | Invalid provider or missing required fields |
| 400    | EMAIL_ALREADY_EXISTS | Email already registered (for email provider) |

---

## Social Authentication

### POST /google

Authenticate with Google Sign-In. If the caller is an authenticated guest, the guest account is upgraded.

**Headers**

| Header         | Type   | Required | Description                              |
|---------------|--------|----------|------------------------------------------|
| Authorization | String | No       | `Bearer {token}` (optional, for guest upgrade) |

**Request Body:** `SocialAuthRequest`

```json
{
  "idToken": "google-id-token-abc123",
  "jurisdictionId": 1,
  "languageIds": [1, 2]
}
```

| Field          | Type    | Required | Description                  |
|----------------|---------|----------|------------------------------|
| idToken        | String  | **Yes**  | Google ID token             |
| jurisdictionId | Long?   | No       | Jurisdiction ID (for new users) |
| languageIds    | Long[]  | No       | Language preference IDs (for new users) |

**Response:** `ApiResponse<AuthResponse>`

```json
{
  "success": true,
  "data": { /* AuthResponse */ }
}
```

**Errors**

| Status | Code               | When                          |
|--------|--------------------|-------------------------------|
| 400    | INVALID_TOKEN      | Google ID token is invalid    |
| 401    | AUTHENTICATION_FAILED | Failed to authenticate with Google |

---

### POST /apple

Authenticate with Apple Sign-In. If the caller is an authenticated guest, the guest account is upgraded.

**Headers**

| Header         | Type   | Required | Description                              |
|---------------|--------|----------|------------------------------------------|
| Authorization | String | No       | `Bearer {token}` (optional, for guest upgrade) |

**Request Body:** `SocialAuthRequest`

```json
{
  "idToken": "apple-id-token-abc123",
  "jurisdictionId": 1,
  "languageIds": [1, 2]
}
```

| Field          | Type    | Required | Description                  |
|----------------|---------|----------|------------------------------|
| idToken        | String  | **Yes**  | Apple identity token        |
| jurisdictionId | Long?   | No       | Jurisdiction ID (for new users) |
| languageIds    | Long[]  | No       | Language preference IDs (for new users) |

**Response:** `ApiResponse<AuthResponse>`

```json
{
  "success": true,
  "data": { /* AuthResponse */ }
}
```

**Errors**

| Status | Code               | When                          |
|--------|--------------------|-------------------------------|
| 400    | INVALID_TOKEN      | Apple ID token is invalid     |
| 401    | AUTHENTICATION_FAILED | Failed to authenticate with Apple |
