# HabeshaDrive Theory Test API Documentation

> **Base URL:** `/api/v1`
> **Authentication:** Bearer JWT token in `Authorization` header (unless marked as Public)

## Standard Response Wrapper

All responses use the `ApiResponse<T>` wrapper:

```json
{
  "success": true,
  "data": { ... },
  "message": "optional message",
  "error": {
    "code": "ERROR_CODE",
    "message": "Error description"
  }
}
```

## Paginated Response

Paginated endpoints return `PageResponse<T>`:

```json
{
  "content": [ ... ],
  "page": {
    "number": 0,
    "size": 20,
    "totalElements": 100,
    "totalPages": 5
  }
}
```

## API Modules

| Module | File | Base Path | Auth |
|--------|------|-----------|------|
| [Authentication](auth.md) | `auth.md` | `/api/v1/auth` | Public / Bearer |
| [Compliance](compliance.md) | `compliance.md` | `/api/v1/countries`, `/api/v1/jurisdictions` | Public |
| [Content](content.md) | `content.md` | `/api/v1/categories`, `/api/v1/questions`, etc. | Bearer |
| [Assessment](assessment.md) | `assessment.md` | `/api/v1/mock-tests` | Bearer |
| [Learning](learning.md) | `learning.md` | `/api/v1/revision`, `/api/v1/flags` | Bearer |
| [Gamification](gamification.md) | `gamification.md` | `/api/v1/leaderboard` | Bearer |
| [Payment](payment.md) | `payment.md` | `/api/v1/payments`, `/api/v1/entitlements`, etc. | Bearer / Public (webhooks) |
| [Support](support.md) | `support.md` | `/api/v1/contact`, `/api/v1/report-issues` | Bearer / Public (guest) |
| [User](user.md) | `user.md` | `/api/v1/users/me`, `/api/v1/user/languages` | Bearer |
| [Guest Migration](guest_migration.md) | `guest_migration.md` | `/api/v1/users/guest` | Bearer |
| [System Config](system.md) | `system.md` | `/api/v1/system-config`, `/api/v1/system/config` | Bearer / Admin |
| [Admin](admin.md) | `admin.md` | `/api/v1/admin/*` | Admin |
