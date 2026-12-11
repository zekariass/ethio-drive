# User API

User profile management, jurisdiction management, language preferences, and settings.

**Authentication:** Bearer JWT required

---

## Endpoints Overview

### User Profile
**Base Path:** `/api/v1/users/me`

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/` | Get current user profile |
| PATCH | `/` | Update user profile |
| PATCH | `/password` | Change password |
| DELETE | `/` | Deactivate account |
| GET | `/jurisdictions` | Get user jurisdictions |
| POST | `/jurisdictions` | Add jurisdiction to user |
| PATCH | `/jurisdictions/{id}/activate` | Activate jurisdiction |
| DELETE | `/jurisdictions/{id}` | Remove jurisdiction |
| GET | `/settings` | Get all user settings |
| PUT | `/settings/{name}` | Update setting |
| DELETE | `/settings/{name}` | Delete setting |

### User Languages
**Base Path:** `/api/v1/user/languages`

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/` | Create user language preference |
| POST | `/bulk` | Create multiple language preferences |
| GET | `/` | Get user languages (paginated) |
| GET | `/list` | Get user languages (list) |
| GET | `/jurisdiction/{jurisdictionId}` | Get languages by jurisdiction |
| GET | `/{id}` | Get user language by ID |
| DELETE | `/{id}` | Delete user language preference |

---

## User Profile

### GET /users/me

Get current user profile.

**Response:** `ApiResponse<UserProfileResponse>`

```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "email": "user@example.com",
    "fullName": "John Doe",
    "role": "USER",
    "authProvider": "LOCAL",
    "guest": false,
    "emailVerified": true,
    "activeJurisdictionId": 1,
    "createdAt": "2025-01-01T00:00:00Z"
  }
}
```

---

### PATCH /users/me

Update user profile.

**Request Body:** `UpdateProfileRequest`

```json
{
  "fullName": "John Updated",
  "email": "newemail@example.com"
}
```

**Response:** `ApiResponse<UserProfileResponse>`

---

### PATCH /users/me/password

Change password.

**Request Body:** `ChangePasswordRequest`

```json
{
  "currentPassword": "OldPass123!",
  "newPassword": "NewPass456!"
}
```

**Response:** `ApiResponse<Void>`

```json
{
  "success": true,
  "message": "Password successfully changed"
}
```

---

### DELETE /users/me

Deactivate the current user's account.

**Response:** `ApiResponse<Void>`

```json
{
  "success": true,
  "message": "Account successfully deactivated"
}
```

---

## User Jurisdictions

### GET /users/me/jurisdictions

Get all jurisdictions for the user.

**Response:** `ApiResponse<List<UserJurisdictionResponse>>`

---

### POST /users/me/jurisdictions

Add a jurisdiction to the user.

**Request Body:** `AddJurisdictionRequest`

```json
{
  "jurisdictionId": 2
}
```

**Response:** `ApiResponse<UserJurisdictionResponse>`

---

### PATCH /users/me/jurisdictions/{id}/activate

Activate a jurisdiction (set as the user's active jurisdiction).

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| id | Long | User-jurisdiction mapping ID |

**Response:** `ApiResponse<Void>`

```json
{
  "success": true,
  "message": "Jurisdiction activated"
}
```

---

### DELETE /users/me/jurisdictions/{id}

Remove a jurisdiction from the user.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| id | Long | User-jurisdiction mapping ID |

**Response:** `ApiResponse<Void>`

```json
{
  "success": true,
  "message": "Jurisdiction removed"
}
```

---

## User Settings

### GET /users/me/settings

Get all user settings.

**Response:** `ApiResponse<List<UserSettingResponse>>`

```json
{
  "success": true,
  "data": [
    {
      "name": "dark_mode",
      "value": "true"
    }
  ]
}
```

---

### PUT /users/me/settings/{name}

Update a user setting.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| name | String | Setting name |

**Request Body:** `UpdateSettingRequest`

```json
{
  "value": "false"
}
```

**Response:** `ApiResponse<UserSettingResponse>`

---

### DELETE /users/me/settings/{name}

Delete a user setting.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| name | String | Setting name |

**Response:** `ApiResponse<Void>`

```json
{
  "success": true,
  "message": "Setting deleted"
}
```

---

## User Languages

### POST /user/languages

Add a language preference for the authenticated user.

**Request Body:** `CreateUserLanguageRequest`

```json
{
  "languageId": 1,
  "jurisdictionId": 1
}
```

**Response:** `ApiResponse<UserLanguageResponse>` (HTTP 201 Created)

---

### POST /user/languages/bulk

Add multiple language preferences at once.

**Request Body:** `CreateUserLanguagesRequest`

```json
{
  "languages": [
    { "languageId": 1, "jurisdictionId": 1 },
    { "languageId": 2, "jurisdictionId": 1 }
  ]
}
```

**Response:** `ApiResponse<List<UserLanguageResponse>>` (HTTP 201 Created)

---

### GET /user/languages

Get all language preferences (paginated).

**Query Parameters:**

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| page | int | `0` | Page number |
| size | int | `20` | Page size |

**Response:** `ApiResponse<PageResponse<UserLanguageResponse>>`

---

### GET /user/languages/list

Get all language preferences as a flat list (no pagination).

**Response:** `ApiResponse<List<UserLanguageResponse>>`

---

### GET /user/languages/jurisdiction/{jurisdictionId}

Get language preferences for a specific jurisdiction.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| jurisdictionId | Long | Jurisdiction ID |

**Response:** `ApiResponse<List<UserLanguageResponse>>`

---

### GET /user/languages/{id}

Get detailed information about a specific user language preference.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| id | Long | User Language ID |

**Response:** `ApiResponse<UserLanguageResponse>`

---

### DELETE /user/languages/{id}

Remove a language preference.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| id | Long | User Language ID |

**Response:** `ApiResponse<Void>`
