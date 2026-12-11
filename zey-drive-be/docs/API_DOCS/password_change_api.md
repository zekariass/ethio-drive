# Change Password API

Authenticated endpoint for changing the currently logged-in user's password.

**Base URL:** `/api/v1/auth`

---

## PUT /change-password

Change the password for the authenticated user. The user must provide their current password for verification before setting a new one.

**Authentication:** Required — Bearer JWT token in `Authorization` header.

### Headers

| Header        | Type   | Required | Description       |
|---------------|--------|----------|-------------------|
| Authorization | String | **Yes**  | `Bearer {token}`  |

### Request Body — `ChangePasswordRequest`

```json
{
  "current_password": "OldSecurePass1!",
  "new_password": "NewSecurePass1!"
}
```

| Field            | Type   | Required | Constraints                                                                                  |
|------------------|--------|----------|----------------------------------------------------------------------------------------------|
| current_password | String | **Yes**  | Must not be blank                                                                            |
| new_password     | String | **Yes**  | 8–128 characters; at least one uppercase, one lowercase, one digit, one special char (`@$!%*?&`) |

### Password Requirements

- Minimum 8 characters, maximum 128 characters
- At least one uppercase letter (`A-Z`)
- At least one lowercase letter (`a-z`)
- At least one digit (`0-9`)
- At least one special character (`@$!%*?&`)
- Must be different from the current password

### Response — `ApiResponse<Void>` (HTTP 200)

```json
{
  "success": true,
  "message": "Password changed successfully"
}
```

A password-changed confirmation email is sent to the user upon success.

### Errors

| Status | Code          | When                                                                        |
|--------|---------------|-----------------------------------------------------------------------------|
| 400    | BAD_REQUEST   | Current password is incorrect                                               |
| 400    | BAD_REQUEST   | New password does not meet complexity requirements                          |
| 400    | BAD_REQUEST   | New password is the same as the current password                            |
| 400    | BAD_REQUEST   | Account is a guest account (guests have no password)                        |
| 400    | BAD_REQUEST   | Account uses a social-only provider (Google/Apple) without a linked password |
| 401    | UNAUTHORIZED  | Missing or invalid Bearer token                                            |
| 404    | NOT_FOUND     | User account not found or deleted                                           |

### Business Rules

1. **Authentication required** — Only logged-in users can change their password.
2. **Current password verification** — The supplied `current_password` must match the stored hash.
3. **Password-enabled accounts only** — Accounts using social-only providers (`google`, `apple`) or guest accounts are rejected. Linked accounts (`email_google`, `email_apple`, `email`) are allowed.
4. **No password reuse** — The new password must differ from the current one.
5. **Confirmation email** — A password-changed notification email is sent after a successful change.

### Example — cURL

```bash
curl -X PUT https://api.example.com/api/v1/auth/change-password \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIs..." \
  -H "Content-Type: application/json" \
  -d '{
    "current_password": "OldSecurePass1!",
    "new_password": "NewSecurePass1!"
  }'
```
