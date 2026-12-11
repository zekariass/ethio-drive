# UserLanguageController API Documentation

## Base Path
`/api/v1/user/languages`

**Authentication**: Required (Bearer Token)

---

## Endpoints

### 1. Create User Language Preference

**POST** `/api/v1/user/languages`

Add a language preference for the authenticated user.

#### Request Body
```json
{
  "jurisdictionId": 1,
  "languageId": 2
}
```

**CreateUserLanguageRequest**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `jurisdictionId` | Long | Yes | ID of the jurisdiction |
| `languageId` | Long | Yes | ID of the language to add |

#### Response (201 Created)
```json
{
  "success": true,
  "data": {
    "id": 5,
    "userId": "123e4567-e89b-12d3-a456-426614174000",
    "jurisdictionId": 1,
    "jurisdictionCode": "ET-AA",
    "jurisdictionName": "Addis Ababa",
    "language": {
      "id": 2,
      "code": "am",
      "name": "Amharic",
      "displayName": "አማርኛ",
      "shortDisplayName": "አማ",
      "flagUrl": "https://example.com/flags/am.png",
      "direction": "ltr",
      "deletedAt": null,
      "createdAt": "2026-03-10T12:00:00Z",
      "updatedAt": "2026-03-10T12:00:00Z"
    },
    "createdAt": "2026-03-10T14:30:00Z",
    "updatedAt": null
  },
  "message": null
}
```

---

### 2. Create Multiple User Language Preferences (Bulk)

**POST** `/api/v1/user/languages/bulk`

Add multiple language preferences for the authenticated user at once.

#### Request Body
```json
{
  "jurisdictionId": 1,
  "languageIds": [2, 3, 4]
}
```

**CreateUserLanguagesRequest**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `jurisdictionId` | Long | Yes | ID of the jurisdiction |
| `languageIds` | List<Long> | Yes | List of language IDs to add (at least one required) |

#### Response (201 Created)
```json
{
  "success": true,
  "data": [
    {
      "id": 5,
      "userId": "123e4567-e89b-12d3-a456-426614174000",
      "jurisdictionId": 1,
      "jurisdictionCode": "ET-AA",
      "jurisdictionName": "Addis Ababa",
      "language": {
        "id": 2,
        "code": "am",
        "name": "Amharic",
        "displayName": "አማርኛ",
        "shortDisplayName": "አማ",
        "flagUrl": "https://example.com/flags/am.png",
        "direction": "ltr",
        "deletedAt": null,
        "createdAt": "2026-03-10T12:00:00Z",
        "updatedAt": "2026-03-10T12:00:00Z"
      },
      "createdAt": "2026-03-10T14:30:00Z",
      "updatedAt": null
    },
    {
      "id": 6,
      "userId": "123e4567-e89b-12d3-a456-426614174000",
      "jurisdictionId": 1,
      "jurisdictionCode": "ET-AA",
      "jurisdictionName": "Addis Ababa",
      "language": {
        "id": 3,
        "code": "en",
        "name": "English",
        "displayName": "English",
        "shortDisplayName": "EN",
        "flagUrl": "https://example.com/flags/en.png",
        "direction": "ltr",
        "deletedAt": null,
        "createdAt": "2026-03-10T12:00:00Z",
        "updatedAt": "2026-03-10T12:00:00Z"
      },
      "createdAt": "2026-03-10T14:30:00Z",
      "updatedAt": null
    }
  ],
  "message": null
}
```

**Note**: If a language preference already exists for a given language ID, it will be skipped (not created again) and won't appear in the response.

---

### 3. Get User Languages (Paginated)

**GET** `/api/v1/user/languages?page=0&size=20`

Get all language preferences for the authenticated user with pagination.

#### Query Parameters
| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `page` | int | No | 0 | Page number (0-indexed) |
| `size` | int | No | 20 | Number of items per page |

#### Response (200 OK)
```json
{
  "success": true,
  "data": {
    "content": [
      {
        "id": 5,
        "userId": "123e4567-e89b-12d3-a456-426614174000",
        "jurisdictionId": 1,
        "jurisdictionCode": "ET-AA",
        "jurisdictionName": "Addis Ababa",
        "language": {
          "id": 2,
          "code": "am",
          "name": "Amharic",
          "displayName": "አማርኛ",
          "shortDisplayName": "አማ",
          "flagUrl": "https://example.com/flags/am.png",
          "direction": "ltr",
          "deletedAt": null,
          "createdAt": "2026-03-10T12:00:00Z",
          "updatedAt": "2026-03-10T12:00:00Z"
        },
        "createdAt": "2026-03-10T14:30:00Z",
        "updatedAt": null
      }
    ],
    "page": {
      "number": 0,
      "size": 20,
      "totalElements": 1,
      "totalPages": 1
    }
  },
  "message": null
}
```

---

### 4. Get User Languages (List)

**GET** `/api/v1/user/languages/list`

Get all language preferences for the authenticated user as a simple list (no pagination).

#### Response (200 OK)
```json
{
  "success": true,
  "data": [
    {
      "id": 5,
      "userId": "123e4567-e89b-12d3-a456-426614174000",
      "jurisdictionId": 1,
      "jurisdictionCode": "ET-AA",
      "jurisdictionName": "Addis Ababa",
      "language": {
        "id": 2,
        "code": "am",
        "name": "Amharic",
        "displayName": "አማርኛ",
        "shortDisplayName": "አማ",
        "flagUrl": "https://example.com/flags/am.png",
        "direction": "ltr",
        "deletedAt": null,
        "createdAt": "2026-03-10T12:00:00Z",
        "updatedAt": "2026-03-10T12:00:00Z"
      },
      "createdAt": "2026-03-10T14:30:00Z",
      "updatedAt": null
    }
  ],
  "message": null
}
```

---

### 5. Get User Languages by Jurisdiction

**GET** `/api/v1/user/languages/jurisdiction/{jurisdictionId}`

Get language preferences for a specific jurisdiction.

#### Path Parameters
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `jurisdictionId` | Long | Yes | ID of the jurisdiction |

#### Response (200 OK)
```json
{
  "success": true,
  "data": [
    {
      "id": 5,
      "userId": "123e4567-e89b-12d3-a456-426614174000",
      "jurisdictionId": 1,
      "jurisdictionCode": "ET-AA",
      "jurisdictionName": "Addis Ababa",
      "language": {
        "id": 2,
        "code": "am",
        "name": "Amharic",
        "displayName": "አማርኛ",
        "shortDisplayName": "አማ",
        "flagUrl": "https://example.com/flags/am.png",
        "direction": "ltr",
        "deletedAt": null,
        "createdAt": "2026-03-10T12:00:00Z",
        "updatedAt": "2026-03-10T12:00:00Z"
      },
      "createdAt": "2026-03-10T14:30:00Z",
      "updatedAt": null
    }
  ],
  "message": null
}
```

---

### 6. Get User Language by ID

**GET** `/api/v1/user/languages/{id}`

Get detailed information about a specific user language preference.

#### Path Parameters
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `id` | Long | Yes | User Language ID |

#### Response (200 OK)
```json
{
  "success": true,
  "data": {
    "id": 5,
    "userId": "123e4567-e89b-12d3-a456-426614174000",
    "jurisdictionId": 1,
    "jurisdictionCode": "ET-AA",
    "jurisdictionName": "Addis Ababa",
    "language": {
      "id": 2,
      "code": "am",
      "name": "Amharic",
      "displayName": "አማርኛ",
      "shortDisplayName": "አማ",
      "flagUrl": "https://example.com/flags/am.png",
      "direction": "ltr",
      "deletedAt": null,
      "createdAt": "2026-03-10T12:00:00Z",
      "updatedAt": "2026-03-10T12:00:00Z"
    },
    "createdAt": "2026-03-10T14:30:00Z",
    "updatedAt": null
  },
  "message": null
}
```

---

### 7. Delete User Language Preference

**DELETE** `/api/v1/user/languages/{id}`

Remove a language preference for the authenticated user.

#### Path Parameters
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `id` | Long | Yes | User Language ID to delete |

#### Response (200 OK)
```json
{
  "success": true,
  "data": null,
  "message": null
}
```

---

## Data Models

### UserLanguageResponse
| Field | Type | Description |
|-------|------|-------------|
| `id` | Long | Unique identifier for the user language preference |
| `userId` | UUID | ID of the user |
| `jurisdictionId` | Long | ID of the jurisdiction |
| `jurisdictionCode` | String | Code of the jurisdiction (e.g., "ET-AA") |
| `jurisdictionName` | String | Name of the jurisdiction |
| `language` | LanguageResponse | Complete language details |
| `createdAt` | Instant | Timestamp when preference was created (auto-populated) |
| `updatedAt` | Instant | Timestamp when preference was last updated (null initially) |

### LanguageResponse
| Field | Type | Description |
|-------|------|-------------|
| `id` | Long | Unique identifier for the language |
| `code` | String | ISO 639-1 two-letter language code |
| `name` | String | Internal name of the language |
| `displayName` | String | Full display name (e.g., "English", "አማርኛ") |
| `shortDisplayName` | String | Short/abbreviated display name (e.g., "EN", "አማ") |
| `flagUrl` | String | URL to the language flag icon |
| `direction` | String | Text direction: "ltr" or "rtl" |
| `deletedAt` | Instant | Soft delete timestamp (null if active) |
| `createdAt` | Instant | Timestamp when language was created |
| `updatedAt` | Instant | Timestamp when language was last updated |

---

## Error Responses

### 400 Bad Request
```json
{
  "success": false,
  "data": null,
  "message": "Validation error message"
}
```

### 401 Unauthorized
```json
{
  "success": false,
  "data": null,
  "message": "Authentication required"
}
```

### 404 Not Found
```json
{
  "success": false,
  "data": null,
  "message": "Resource not found"
}
```

---

## Notes

- All endpoints require authentication via Bearer token
- User can only manage their own language preferences
- `createdAt` is automatically set to current timestamp on creation
- `updatedAt` is null initially and only populated when the record is modified
- Language preferences are scoped to jurisdictions (user can select different languages for different jurisdictions)
