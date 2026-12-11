# Jurisdiction API

Public endpoints for browsing jurisdictions and managing user jurisdiction selections.

**Base URL:** `/api/v1`

---

## Table of Contents

- [Common Response Wrappers](#common-response-wrappers)
- [Compliance Endpoints (Public, No Auth)](#compliance-endpoints-public-no-auth)
  - [GET /jurisdictions](#get-jurisdictions)
  - [GET /jurisdictions/:id](#get-jurisdictionsid)
  - [GET /jurisdictions/:jurisdictionId/languages](#get-jurisdictionsjurisdictionidlanguages)
  - [GET /countries/:countryId/jurisdictions](#get-countriescountryidjurisdictions)
- [User Jurisdiction Endpoints (Auth Required)](#user-jurisdiction-endpoints-auth-required)
  - [GET /users/me/jurisdictions](#get-usersmejurisdictions)
  - [POST /users/me/jurisdictions](#post-usersmejurisdictions)
  - [PATCH /users/me/jurisdictions/:id/activate](#patch-usersmejurisdictionsidactivate)
  - [DELETE /users/me/jurisdictions/:id](#delete-usersmejurisdictionsid)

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
  "code": "RESOURCE_NOT_FOUND",
  "message": "Jurisdiction not found with id: 99"
}
```

### PageResponse\<T\>

Used for paginated list endpoints.

```json
{
  "content": ["<T>", "..."],
  "page": {
    "number": 0,
    "size": 20,
    "totalElements": 42,
    "totalPages": 3
  }
}
```

| Field               | Type   | Description                 |
|---------------------|--------|-----------------------------|
| content             | T[]    | Items on the current page   |
| page.number         | int    | Current page (0-indexed)    |
| page.size           | int    | Requested page size         |
| page.totalElements  | long   | Total items across all pages|
| page.totalPages     | int    | Total number of pages       |

---

## Data Objects

### JurisdictionResponse

Returned by the compliance endpoints.

```json
{
  "id": 1,
  "code": "UK",
  "name": "United Kingdom",
  "country": {
    "id": 1,
    "code": "GB",
    "name": "Great Britain"
  },
  "regionCode": "EU",
  "translations": { "am": "ዩናይትድ ኪንግደም" },
  "active": true,
  "categoryCount": 14,
  "questionCount": 320,
  "languages": [
    {
      "id": 1,
      "code": "en",
      "name": "English",
      "displayName": "English",
      "shortDisplayName": "EN",
      "flagUrl": "https://example.com/flags/gb.svg",
      "direction": "ltr",
      "isPrimary": true,
      "isActive": true
    }
  ],
  "createdAt": "2025-01-15T10:30:00Z",
  "updatedAt": "2025-04-20T08:00:00Z"
}
```

| Field          | Type            | Description                                  |
|----------------|-----------------|----------------------------------------------|
| id             | Long            | Jurisdiction ID                              |
| code           | String          | Short code (e.g. `"UK"`)                     |
| name           | String          | Display name                                 |
| country        | CountryInfo     | Parent country                               |
| regionCode     | String          | Region identifier                            |
| translations   | Map\<String, Object\> | Locale-keyed translations              |
| active         | Boolean         | Whether the jurisdiction is active           |
| categoryCount  | Integer         | Number of question categories                |
| questionCount  | Integer         | Total number of questions                    |
| languages      | LanguageInfo[]  | Available languages for this jurisdiction    |
| createdAt      | Instant (ISO-8601) | Creation timestamp                        |
| updatedAt      | Instant (ISO-8601) | Last update timestamp                     |

### CountryInfo (nested)

| Field | Type   | Description       |
|-------|--------|-------------------|
| id    | Long   | Country ID        |
| code  | String | ISO country code  |
| name  | String | Country name      |

### LanguageInfo (nested)

| Field            | Type    | Description                        |
|------------------|---------|------------------------------------|
| id               | Long    | Language ID                        |
| code             | String  | Language code (e.g. `"en"`)        |
| name             | String  | Language name                      |
| displayName      | String  | Full display name                  |
| shortDisplayName | String  | Abbreviated display name           |
| flagUrl          | String  | URL to flag icon                   |
| direction        | String  | Text direction (`"ltr"` / `"rtl"`) |
| isPrimary        | Boolean | Whether this is the primary language |
| isActive         | Boolean | Whether this language is active    |

### UserJurisdictionResponse

Returned by the user jurisdiction endpoints.

```json
{
  "id": 10,
  "jurisdictionId": 1,
  "jurisdictionCode": "UK",
  "jurisdictionName": "United Kingdom",
  "countryCode": "GB",
  "isActive": true,
  "languages": [
    {
      "id": 1,
      "code": "en",
      "name": "English",
      "displayName": "English",
      "shortDisplayName": "EN",
      "flagUrl": "https://example.com/flags/gb.svg",
      "direction": "ltr",
      "isPrimary": true,
      "isActive": true
    }
  ],
  "createdAt": "2025-03-01T12:00:00Z"
}
```

| Field             | Type            | Description                                     |
|-------------------|-----------------|-------------------------------------------------|
| id                | Long            | User-jurisdiction mapping ID                    |
| jurisdictionId    | Long            | Jurisdiction ID                                 |
| jurisdictionCode  | String          | Jurisdiction short code                         |
| jurisdictionName  | String          | Jurisdiction display name                       |
| countryCode       | String          | ISO country code                                |
| isActive          | Boolean         | Whether this is the user's active jurisdiction  |
| languages         | LanguageInfo[]  | Available languages (same shape as above)       |
| createdAt         | Instant (ISO-8601) | When the user added this jurisdiction        |

---

## Compliance Endpoints (Public, No Auth)

### GET /jurisdictions

List all jurisdictions with optional filters and pagination.

**Query Parameters**

| Param     | Type    | Required | Default | Description                  |
|-----------|---------|----------|---------|------------------------------|
| countryId | Long    | No       | –       | Filter by country ID         |
| active    | Boolean | No       | `true`  | Filter by active status      |
| page      | int     | No       | `0`     | Page number (0-indexed)      |
| size      | int     | No       | `20`    | Page size                    |

Results are sorted by `name` ascending.

**Response:** `ApiResponse<PageResponse<JurisdictionResponse>>`

```json
{
  "success": true,
  "data": {
    "content": [ /* JurisdictionResponse[] */ ],
    "page": { "number": 0, "size": 20, "totalElements": 5, "totalPages": 1 }
  }
}
```

---

### GET /jurisdictions/:id

Get a single jurisdiction by ID.

**Path Parameters**

| Param | Type | Description     |
|-------|------|-----------------|
| id    | Long | Jurisdiction ID |

**Response:** `ApiResponse<JurisdictionResponse>`

```json
{
  "success": true,
  "data": { /* JurisdictionResponse */ }
}
```

**Errors**

| Status | Code               | When                       |
|--------|--------------------|----------------------------|
| 404    | RESOURCE_NOT_FOUND | Jurisdiction does not exist |

---

### GET /jurisdictions/:jurisdictionId/languages

Get all active languages for a jurisdiction.

**Path Parameters**

| Param          | Type | Description     |
|----------------|------|-----------------|
| jurisdictionId | Long | Jurisdiction ID |

**Response:** `ApiResponse<LanguageInfo[]>`

```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "code": "en",
      "name": "English",
      "displayName": "English",
      "shortDisplayName": "EN",
      "flagUrl": "https://example.com/flags/gb.svg",
      "direction": "ltr",
      "isPrimary": true,
      "isActive": true
    }
  ]
}
```

**Errors**

| Status | Code               | When                       |
|--------|--------------------|----------------------------|
| 404    | RESOURCE_NOT_FOUND | Jurisdiction does not exist |

---

### GET /countries/:countryId/jurisdictions

Get jurisdictions for a specific country (paginated).

**Path Parameters**

| Param     | Type | Description |
|-----------|------|-------------|
| countryId | Long | Country ID  |

**Query Parameters**

| Param  | Type    | Required | Default | Description             |
|--------|---------|----------|---------|-------------------------|
| active | Boolean | No       | `true`  | Filter by active status |
| page   | int     | No       | `0`     | Page number (0-indexed) |
| size   | int     | No       | `20`    | Page size               |

Results are sorted by `name` ascending.

**Response:** `ApiResponse<PageResponse<JurisdictionResponse>>`

**Errors**

| Status | Code               | When                  |
|--------|--------------------|-----------------------|
| 404    | RESOURCE_NOT_FOUND | Country does not exist |

---

## User Jurisdiction Endpoints (Auth Required)

All endpoints below require a valid Bearer token in the `Authorization` header.

**Base path:** `/api/v1/users/me`

---

### GET /users/me/jurisdictions

Get all jurisdictions associated with the authenticated user.

**Response:** `ApiResponse<UserJurisdictionResponse[]>`

```json
{
  "success": true,
  "data": [ /* UserJurisdictionResponse[] */ ]
}
```

---

### POST /users/me/jurisdictions

Add a jurisdiction to the authenticated user. The first jurisdiction added is automatically activated.

**Request Body:** `AddJurisdictionRequest`

```json
{
  "jurisdictionId": 1
}
```

| Field          | Type | Required | Description              |
|----------------|------|----------|--------------------------|
| jurisdictionId | Long | **Yes**  | ID of jurisdiction to add |

**Response:** `ApiResponse<UserJurisdictionResponse>`

```json
{
  "success": true,
  "data": { /* UserJurisdictionResponse */ }
}
```

**Errors**

| Status | Code               | When                                  |
|--------|--------------------|---------------------------------------|
| 400    | BAD_REQUEST        | Jurisdiction already added to user    |
| 404    | RESOURCE_NOT_FOUND | User or jurisdiction does not exist   |

---

### PATCH /users/me/jurisdictions/:id/activate

Set a jurisdiction as the user's active jurisdiction. All other jurisdictions are deactivated.

**Path Parameters**

| Param | Type | Description                        |
|-------|------|------------------------------------|
| id    | Long | User-jurisdiction mapping ID       |

**Response:** `ApiResponse<Void>`

```json
{
  "success": true,
  "message": "Jurisdiction activated"
}
```

**Errors**

| Status | Code               | When                              |
|--------|--------------------|-----------------------------------|
| 401    | UNAUTHORIZED       | Mapping belongs to another user   |
| 404    | RESOURCE_NOT_FOUND | User-jurisdiction mapping not found |

---

### DELETE /users/me/jurisdictions/:id

Remove a jurisdiction from the authenticated user.

**Path Parameters**

| Param | Type | Description                        |
|-------|------|------------------------------------|
| id    | Long | User-jurisdiction mapping ID       |

**Response:** `ApiResponse<Void>`

```json
{
  "success": true,
  "message": "Jurisdiction removed"
}
```

**Errors**

| Status | Code               | When                              |
|--------|--------------------|-----------------------------------|
| 404    | RESOURCE_NOT_FOUND | User-jurisdiction mapping not found |
