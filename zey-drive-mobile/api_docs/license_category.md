# Licence Category API

Public endpoints for browsing licence categories by jurisdiction.

**Base URL:** `/api/v1/content`

---

## Table of Contents

- [Common Response Wrappers](#common-response-wrappers)
- [Licence Category Endpoints (Auth Required)](#licence-category-endpoints-auth-required)
  - [GET /jurisdictions/:jurisdictionId/licence-categories](#get-jurisdictionsjurisdictionidlicence-categories)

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

---

## Data Objects

### LicenceCategoryResponse

```json
{
  "id": 1,
  "code": "CAR",
  "name": "Car",
  "description": "Car driving licence category",
  "translations": { "am": "መኪና" },
  "isDefault": true,
  "localIconUrl": "https://example.com/icons/car.svg",
  "questionCount": 320
}
```

| Field          | Type                 | Description                                  |
|----------------|----------------------|----------------------------------------------|
| id             | Long                 | Licence category ID                           |
| code           | String               | Short code (e.g. `"CAR"`)                    |
| name           | String               | Display name                                 |
| description    | String               | Description of the licence category          |
| translations   | Map\<String, Object\> | Locale-keyed translations              |
| isDefault      | Boolean              | Whether this is the default category         |
| localIconUrl   | String               | URL to category icon                         |
| questionCount  | Integer              | Total number of questions in this category   |

---

## Licence Category Endpoints (Auth Required)

All endpoints below require a valid Bearer token in the `Authorization` header.

**Base path:** `/api/v1/content`

---

### GET /jurisdictions/:jurisdictionId/licence-categories

Get all licence categories available for a specific jurisdiction.

**Path Parameters**

| Param          | Type | Description     |
|----------------|------|-----------------|
| jurisdictionId | Long | Jurisdiction ID |

**Response:** `ApiResponse<LicenceCategoryResponse[]>`

```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "code": "CAR",
      "name": "Car",
      "description": "Car driving licence category",
      "translations": { "am": "መኪና" },
      "isDefault": true,
      "localIconUrl": "https://example.com/icons/car.svg",
      "questionCount": 320
    },
    {
      "id": 2,
      "code": "MOTORCYCLE",
      "name": "Motorcycle",
      "description": "Motorcycle driving licence category",
      "translations": { "am": "ሞተርሳይክል" },
      "isDefault": false,
      "localIconUrl": "https://example.com/icons/motorcycle.svg",
      "questionCount": 180
    }
  ]
}
```

**Errors**

| Status | Code               | When                       |
|--------|--------------------|----------------------------|
| 404    | RESOURCE_NOT_FOUND | Jurisdiction does not exist |
