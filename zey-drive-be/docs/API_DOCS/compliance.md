# Compliance API

Public endpoints for countries, jurisdictions, and jurisdiction languages.

**Base Path:** `/api/v1`  
**Authentication:** None required (public endpoints)

---

## Endpoints

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/countries` | List all countries |
| GET | `/countries/{id}` | Get country by ID |
| GET | `/countries/{countryId}/jurisdictions` | Get jurisdictions by country |
| GET | `/jurisdictions` | List jurisdictions |
| GET | `/jurisdictions/{id}` | Get jurisdiction by ID |
| GET | `/jurisdictions/{jurisdictionId}/languages` | Get languages for a jurisdiction |

---

## GET /countries

List all countries with optional active filter.

**Query Parameters:**

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| active | Boolean | `true` | Filter by active status |

**Response:** `ApiResponse<List<CountryResponse>>`

```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "code": "GB",
      "name": "Great Britain",
      "flagUrl": "https://example.com/flags/gb.svg",
      "mainLanguageCode": "en",
      "active": true
    }
  ]
}
```

---

## GET /countries/{id}

Get a single country by ID.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| id | Long | Country ID |

**Response:** `ApiResponse<CountryResponse>`

---

## GET /countries/{countryId}/jurisdictions

Get all jurisdictions for a specific country with pagination.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| countryId | Long | Country ID |

**Query Parameters:**

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| active | Boolean | `true` | Filter by active status |
| page | int | `0` | Page number (0-indexed) |
| size | int | `20` | Page size |

**Response:** `ApiResponse<PageResponse<JurisdictionResponse>>`

```json
{
  "success": true,
  "data": {
    "content": [
      {
        "id": 1,
        "code": "UK",
        "name": "United Kingdom",
        "country": { "id": 1, "code": "GB", "name": "Great Britain" },
        "languages": [
          { "id": 1, "code": "en", "name": "English" }
        ],
        "active": true
      }
    ],
    "page": {
      "number": 0,
      "size": 20,
      "totalElements": 5,
      "totalPages": 1
    }
  }
}
```

---

## GET /jurisdictions

List jurisdictions with optional filters and pagination.

**Query Parameters:**

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| countryId | Long | — | Filter by country ID |
| active | Boolean | `true` | Filter by active status |
| page | int | `0` | Page number (0-indexed) |
| size | int | `20` | Page size |

**Response:** `ApiResponse<PageResponse<JurisdictionResponse>>`

---

## GET /jurisdictions/{id}

Get a single jurisdiction by ID.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| id | Long | Jurisdiction ID |

**Response:** `ApiResponse<JurisdictionResponse>`

---

## GET /jurisdictions/{jurisdictionId}/languages

Get all languages available for a specific jurisdiction.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| jurisdictionId | Long | Jurisdiction ID |

**Response:** `ApiResponse<List<LanguageInfo>>`

```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "code": "en",
      "name": "English"
    }
  ]
}
```
