# Language API

Public endpoints for managing user language preferences.

**Base URL:** `/api/v1`

> **Note:** This API documentation covers **User Language** endpoints only. The base `Language` and `JurisdictionLanguage` entities are admin-only and not exposed via public APIs. For jurisdiction language information, see the [Jurisdiction API](./jurisdiction.md) endpoint `GET /jurisdictions/:jurisdictionId/languages`.

---

## Table of Contents

- [Common Response Wrappers](#common-response-wrappers)
- [User Language Endpoints (Auth Required)](#user-language-endpoints-auth-required)
  - [POST /user/languages](#post-userlanguages)
  - [POST /user/languages/bulk](#post-userlanguagesbulk)
  - [GET /user/languages](#get-userlanguages)
  - [GET /user/languages/list](#get-userlanguageslist)
  - [GET /user/languages/jurisdiction/:jurisdictionId](#get-userlanguagesjurisdictionjurisdictionid)
  - [GET /user/languages/:id](#get-userlanguagesid)
  - [DELETE /user/languages/:id](#delete-userlanguagesid)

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
  "message": "User language not found with id: 99"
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

### UserLanguageResponse

```json
{
  "id": 10,
  "userId": "550e8400-e29b-41d4-a716-446655440000",
  "jurisdictionId": 1,
  "jurisdictionCode": "UK",
  "jurisdictionName": "United Kingdom",
  "language": {
    "id": 1,
    "code": "en",
    "name": "English",
    "displayName": "English",
    "shortDisplayName": "EN",
    "flagUrl": "https://example.com/flags/gb.svg",
    "direction": "ltr",
    "deletedAt": null,
    "createdAt": "2025-01-15T10:30:00Z",
    "updatedAt": "2025-04-20T08:00:00Z"
  },
  "createdAt": "2025-03-01T12:00:00Z",
  "updatedAt": "2025-03-01T12:00:00Z"
}
```

| Field             | Type            | Description                                  |
|-------------------|-----------------|----------------------------------------------|
| id                | Long            | User-language mapping ID                     |
| userId            | UUID            | User ID                                      |
| jurisdictionId    | Long            | Jurisdiction ID                               |
| jurisdictionCode  | String          | Jurisdiction short code                       |
| jurisdictionName  | String          | Jurisdiction display name                    |
| language          | LanguageResponse| Language details                              |
| createdAt         | Instant (ISO-8601) | When the user added this language         |
| updatedAt         | Instant (ISO-8601) | Last update timestamp                     |

### LanguageResponse (nested)

```json
{
  "id": 1,
  "code": "en",
  "name": "English",
  "displayName": "English",
  "shortDisplayName": "EN",
  "flagUrl": "https://example.com/flags/gb.svg",
  "direction": "ltr",
  "deletedAt": null,
  "createdAt": "2025-01-15T10:30:00Z",
  "updatedAt": "2025-04-20T08:00:00Z"
}
```

| Field            | Type            | Description                        |
|------------------|-----------------|------------------------------------|
| id               | Long            | Language ID                        |
| code             | String          | Language code (e.g. `"en"`)        |
| name             | String          | Language name                      |
| displayName      | String          | Full display name                  |
| shortDisplayName | String          | Abbreviated display name           |
| flagUrl          | String          | URL to flag icon                   |
| direction        | String          | Text direction (`"ltr"` / `"rtl"`) |
| deletedAt        | Instant?        | Soft delete timestamp (if deleted) |
| createdAt        | Instant (ISO-8601) | Creation timestamp            |
| updatedAt        | Instant (ISO-8601) | Last update timestamp         |

---

## User Language Endpoints (Auth Required)

All endpoints below require a valid Bearer token in the `Authorization` header.

**Base path:** `/api/v1/user/languages`

---

### POST /user/languages

Create a user language preference for the authenticated user.

**Request Body:** `CreateUserLanguageRequest`

```json
{
  "jurisdictionId": 1,
  "languageId": 1
}
```

| Field          | Type | Required | Description              |
|----------------|------|----------|--------------------------|
| jurisdictionId | Long | **Yes**  | ID of jurisdiction       |
| languageId     | Long | **Yes**  | ID of language           |

**Response:** `ApiResponse<UserLanguageResponse>` (HTTP 201 Created)

```json
{
  "success": true,
  "data": { /* UserLanguageResponse */ }
}
```

**Errors**

| Status | Code               | When                                 |
|--------|--------------------|--------------------------------------|
| 400    | BAD_REQUEST        | Jurisdiction or language does not exist |
| 400    | BAD_REQUEST        | Language not available for jurisdiction |
| 400    | BAD_REQUEST        | User language already exists         |

---

### POST /user/languages/bulk

Create multiple user language preferences for the authenticated user at once.

**Request Body:** `CreateUserLanguagesRequest`

```json
{
  "jurisdictionId": 1,
  "languageIds": [1, 2, 3]
}
```

| Field          | Type    | Required | Description                             |
|----------------|---------|----------|-----------------------------------------|
| jurisdictionId | Long    | **Yes**  | ID of jurisdiction                      |
| languageIds    | Long[]  | **Yes**  | IDs of languages to add (non-empty list)|

**Response:** `ApiResponse<UserLanguageResponse[]>` (HTTP 201 Created)

```json
{
  "success": true,
  "data": [ /* UserLanguageResponse[] */ ]
}
```

**Errors**

| Status | Code               | When                                 |
|--------|--------------------|--------------------------------------|
| 400    | BAD_REQUEST        | Jurisdiction does not exist          |
| 400    | BAD_REQUEST        | One or more languages not available   |
| 400    | BAD_REQUEST        | Empty languageIds array              |

---

### GET /user/languages

Get all language preferences for the authenticated user (paginated).

**Query Parameters**

| Param | Type | Required | Default | Description          |
|-------|------|----------|---------|----------------------|
| page  | int  | No       | `0`     | Page number (0-indexed) |
| size  | int  | No       | `20`    | Page size            |

**Response:** `ApiResponse<PageResponse<UserLanguageResponse>>`

```json
{
  "success": true,
  "data": {
    "content": [ /* UserLanguageResponse[] */ ],
    "page": { "number": 0, "size": 20, "totalElements": 5, "totalPages": 1 }
  }
}
```

---

### GET /user/languages/list

Get all language preferences for the authenticated user as a list (non-paginated).

**Response:** `ApiResponse<UserLanguageResponse[]>`

```json
{
  "success": true,
  "data": [ /* UserLanguageResponse[] */ ]
}
```

---

### GET /user/languages/jurisdiction/:jurisdictionId

Get language preferences for a specific jurisdiction for the authenticated user.

**Path Parameters**

| Param          | Type | Description     |
|----------------|------|-----------------|
| jurisdictionId | Long | Jurisdiction ID |

**Response:** `ApiResponse<UserLanguageResponse[]>`

```json
{
  "success": true,
  "data": [ /* UserLanguageResponse[] */ ]
}
```

**Errors**

| Status | Code               | When                  |
|--------|--------------------|-----------------------|
| 404    | RESOURCE_NOT_FOUND | Jurisdiction does not exist |

---

### GET /user/languages/:id

Get detailed information about a specific user language preference.

**Path Parameters**

| Param | Type | Description        |
|-------|------|--------------------|
| id    | Long | User Language ID   |

**Response:** `ApiResponse<UserLanguageResponse>`

```json
{
  "success": true,
  "data": { /* UserLanguageResponse */ }
}
```

**Errors**

| Status | Code               | When                              |
|--------|--------------------|-----------------------------------|
| 404    | RESOURCE_NOT_FOUND | User language does not exist      |
| 403    | FORBIDDEN          | User language belongs to another user |

---

### DELETE /user/languages/:id

Remove a language preference for the authenticated user.

**Path Parameters**

| Param | Type | Description        |
|-------|------|--------------------|
| id    | Long | User Language ID   |

**Response:** `ApiResponse<Void>`

```json
{
  "success": true
}
```

**Errors**

| Status | Code               | When                              |
|--------|--------------------|-----------------------------------|
| 404    | RESOURCE_NOT_FOUND | User language does not exist      |
| 403    | FORBIDDEN          | User language belongs to another user |
