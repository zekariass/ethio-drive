# Guest Migration API

> **Base Path:** `/api/v1/users/guest`
> **Authentication:** Bearer JWT token (required)

---

## POST `/api/v1/users/guest/migrate-history`

Migrate all history, subscriptions, entitlements, learning progress, and related records from an old guest user account to the currently authenticated new guest user account.

### Authentication

| Header          | Value                  | Required |
|-----------------|------------------------|----------|
| `Authorization` | `Bearer <access_token>` | ✅ Yes   |

- The **new (destination) user ID** is extracted from the access token automatically.
- The frontend **must not** send the new user ID in the request body.
- The backend will reject the request if the token is missing or invalid.

---

### Request

**Method:** `POST`
**Content-Type:** `application/json`

#### Request Body

```json
{
  "old_user_id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890"
}
```

| Field         | Type     | Required | Description                                                                 |
|---------------|----------|----------|-----------------------------------------------------------------------------|
| `old_user_id` | `string` (UUID) | ✅ Yes   | The UUID of the old guest user whose history should be migrated to the current user. This is the guest user ID that was stored locally on the device before the new guest session was created. |

---

### Response

**Status:** `200 OK`

```json
{
  "success": true,
  "data": {
    "old_user_id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    "new_user_id": "f9e8d7c6-b5a4-3210-fedc-ba9876543210",
    "migrated_counts": {
      "revenuecat_events_app_user_id": 3,
      "revenuecat_events_resolved_user_id": 3,
      "entitlements": 1,
      "contact_messages": 0,
      "contact_threads": 0,
      "email_verification_tokens": 0,
      "leaderboard_entries": 2,
      "mock_tests": 5,
      "payments": 1,
      "question_flags": 12,
      "question_reports": 0,
      "report_issues": 0,
      "revision_attempts": 48,
      "revision_sessions": 6,
      "user_activities": 15,
      "user_settings": 3
    },
    "skipped": [
      "question_flags: 2 conflicting rows deleted (new user already flagged same questions)",
      "entitlements: 1 duplicate active entitlements soft-deleted (same subscription already exists on new user)"
    ]
  },
  "message": "Guest history migrated successfully"
}
```

#### Response Fields

| Field                                          | Type            | Description |
|------------------------------------------------|-----------------|-------------|
| `old_user_id`                                  | `string` (UUID) | The old guest user whose records were migrated. |
| `new_user_id`                                  | `string` (UUID) | The current authenticated user who received the records. |
| `migrated_counts`                              | `object`        | Number of rows successfully migrated per table/column. |
| `migrated_counts.revenuecat_events_app_user_id`| `integer`       | RevenueCat events updated by `app_user_id`. |
| `migrated_counts.revenuecat_events_resolved_user_id` | `integer` | RevenueCat events updated by `resolved_user_id`. |
| `migrated_counts.entitlements`                 | `integer`       | Entitlement records reassigned to the new user. |
| `migrated_counts.contact_messages`             | `integer`       | Contact messages reassigned. |
| `migrated_counts.contact_threads`              | `integer`       | Contact threads reassigned. |
| `migrated_counts.email_verification_tokens`    | `integer`       | Email verification tokens reassigned. |
| `migrated_counts.leaderboard_entries`          | `integer`       | Leaderboard entries reassigned. |
| `migrated_counts.mock_tests`                   | `integer`       | Mock tests reassigned. |
| `migrated_counts.payments`                     | `integer`       | Payment records reassigned. |
| `migrated_counts.question_flags`               | `integer`       | Question flags reassigned. |
| `migrated_counts.question_reports`             | `integer`       | Question reports reassigned. |
| `migrated_counts.report_issues`                | `integer`       | Report issues reassigned. |
| `migrated_counts.revision_attempts`            | `integer`       | Revision attempts reassigned. |
| `migrated_counts.revision_sessions`            | `integer`       | Revision sessions reassigned. |
| `migrated_counts.user_activities`              | `integer`       | User activity logs reassigned. |
| `migrated_counts.user_settings`                | `integer`       | User settings reassigned. |
| `skipped`                                      | `string[]` or `null` | List of human-readable notes about skipped/conflicting rows. `null` if no conflicts occurred. |

---

### Error Responses

#### 400 Bad Request — Validation Errors

```json
{
  "success": false,
  "error": {
    "code": "BAD_REQUEST",
    "message": "old_user_id is required"
  }
}
```

| Scenario | Error Message |
|----------|---------------|
| `old_user_id` is missing or null | `old_user_id is required` |
| `old_user_id` equals the current user | `old_user_id must be different from the current authenticated user` |
| Old user is not a guest | `Old user is not a guest user. Migration from registered users is not allowed.` |
| Current user is not a guest | `Current user is not a guest user. Migration into registered users is not supported.` |
| Old user was already merged/deleted | `Old guest user has already been merged or deleted.` |

#### 401 Unauthorized — Missing or Invalid Token

```json
{
  "success": false,
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Authentication required"
  }
}
```

#### 404 Not Found — User Does Not Exist

```json
{
  "success": false,
  "error": {
    "code": "NOT_FOUND",
    "message": "User not found with id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'"
  }
}
```

---

### Conflict Handling

Some tables have unique constraints involving `user_id`. When a record from the old user conflicts with an existing record on the new user:

| Table                | Unique Constraint                              | Strategy |
|----------------------|------------------------------------------------|----------|
| `user_settings`      | `(user_id, setting_name)`                      | Old user's conflicting setting is **deleted**; new user's setting is kept. |
| `leaderboard_entries`| `(user_id, jurisdiction_id, period_type)`       | Old user's conflicting entry is **deleted**; new user's entry is kept. |
| `question_flags`     | `(user_id, question_id)`                       | Old user's conflicting flag is **deleted**; new user's flag is kept. |
| `entitlements`       | Same original transaction or subscription ID   | Old user's duplicate active entitlement is **soft-deleted** (status set to `merged`); new user's entitlement is kept. No duplicate active subscriptions. |
| `revision_attempts`  | `(user_id, question_id, session_id)`           | No conflict possible — sessions are unique per user and are migrated together with attempts. |

All conflicts are reported in the `skipped` array of the response.

---

### Side Effects

- **Old guest user is soft-deleted** after successful migration (`deleted_at` is set). It cannot be used again.
- **All operations run in a single database transaction.** If any step fails, everything is rolled back — no partial migration.
- The old user's access and refresh tokens will no longer work for authenticated endpoints after soft-deletion.

---

### Frontend Integration Guide

#### When to Call

Call this endpoint immediately after a new guest session is created, if the app has a previously stored guest user ID in local storage.

#### Example Flow

1. App detects no valid session (token expired, app reinstalled, etc.).
2. App stores the current `pendingMigrationOldUserId` from local storage.
3. App calls `POST /api/v1/auth/guest` to create a new guest session → receives new tokens.
4. App calls `POST /api/v1/users/guest/migrate-history` with the stored `pendingMigrationOldUserId` using the new access token.
5. On success, app clears the stored `pendingMigrationOldUserId` from local storage.
6. On `400`/`404` error, app logs the error and continues without migration (data is lost but the user can keep going).

#### Example Request (cURL)

```bash
curl -X POST https://api.example.com/api/v1/users/guest/migrate-history \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIs..." \
  -H "Content-Type: application/json" \
  -d '{"old_user_id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890"}'
```

#### Important Notes

- **Do not send `new_user_id`** — the backend extracts it from the token.
- **This endpoint is idempotent in effect** — calling it twice with the same `old_user_id` will return a `400` on the second call because the old user is already soft-deleted.
- **Do not retry on `400` errors** — they indicate a permanent validation failure.
- **Retry on `5xx` errors** — the transaction will have rolled back, so it is safe to retry.
