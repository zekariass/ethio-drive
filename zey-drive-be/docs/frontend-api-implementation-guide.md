# Frontend API Implementation Guide

## Admin Question Endpoints

This document describes the API endpoints for retrieving questions by ID and searching questions by text.

---

## 1. Get Question by ID

### Endpoint
```
GET /api/v1/admin/questions/{id}
```

### Authentication
- **Required**: Yes
- **Type**: Bearer Token
- **Role**: ADMIN

### Path Parameters
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `id` | Long | Yes | The unique identifier of the question |

### Request Example
```
GET /api/v1/admin/questions/123
Authorization: Bearer <your-token>
```

### Response Structure

#### Success Response (200 OK)
```json
{
  "success": true,
  "data": {
    "id": 123,
    "categoryId": 5,
    "categoryName": "Traffic Signs",
    "jurisdictionId": 1,
    "jurisdictionCode": "UK",
    "jurisdictionName": "United Kingdom",
    "question": "What does this traffic sign mean?",
    "translations": {
      "am": "ይህ የትራፊክ ምልክት ምን ማለት ነው?",
      "or": "Mallattoon tiraafikaa kun maal jechuudha?"
    },
    "assets": [
      {
        "url": "https://cdn.example.com/questions/123/image.jpg",
        "type": "image",
        "size": 45678,
        "order": 1,
        "alt": "Traffic sign image",
        "caption": "Stop sign"
      }
    ],
    "active": true,
    "options": [
      {
        "id": 456,
        "text": "Stop immediately",
        "translations": {
          "am": "ወዲያውኑ ቁም",
          "or": "Battalumatti dhaabbadhu"
        },
        "assets": [
          {
            "url": "https://cdn.example.com/options/456/image.jpg",
            "type": "image",
            "size": 12345,
            "order": 1
          }
        ],
        "isCorrect": true,
        "position": 1
      },
      {
        "id": 457,
        "text": "Slow down",
        "translations": null,
        "assets": null,
        "isCorrect": false,
        "position": 2
      }
    ],
    "licenceCategories": [
      {
        "id": 10,
        "code": "B",
        "name": "Car"
      }
    ],
    "createdAt": "2026-03-15T10:30:00Z",
    "updatedAt": "2026-03-20T14:45:00Z",
    "deletedAt": null
  },
  "message": null,
  "error": null
}
```

#### Error Response (404 Not Found)
```json
{
  "success": false,
  "data": null,
  "message": null,
  "error": {
    "code": "RESOURCE_NOT_FOUND",
    "message": "Question with id 123 not found"
  }
}
```

---

## 2. Search Questions by Text

### Endpoint
```
GET /api/v1/admin/questions/search
```

### Authentication
- **Required**: Yes
- **Type**: Bearer Token
- **Role**: ADMIN

### Query Parameters
| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `text` | String | Yes | - | Search text to find in question field (case-insensitive, partial match) |
| `page` | Integer | No | 0 | Page number (0-indexed) |
| `size` | Integer | No | 20 | Number of items per page |

### Request Example
```
GET /api/v1/admin/questions/search?text=traffic&page=0&size=20
Authorization: Bearer <your-token>
```

### Response Structure

#### Success Response (200 OK)
```json
{
  "success": true,
  "data": {
    "content": [
      {
        "id": 123,
        "categoryId": 5,
        "categoryName": "Traffic Signs",
        "jurisdictionId": 1,
        "jurisdictionCode": "UK",
        "jurisdictionName": "United Kingdom",
        "question": "What does this traffic sign mean?",
        "translations": {
          "am": "ይህ የትራፊክ ምልክት ምን ማለት ነው?",
          "or": "Mallattoon tiraafikaa kun maal jechuudha?"
        },
        "assets": [
          {
            "url": "https://cdn.example.com/questions/123/image.jpg",
            "type": "image",
            "size": 45678,
            "order": 1,
            "alt": "Traffic sign image",
            "caption": "Stop sign"
          }
        ],
        "active": true,
        "options": [
          {
            "id": 456,
            "text": "Stop immediately",
            "translations": {
              "am": "ወዲያውኑ ቁም",
              "or": "Battalumatti dhaabbadhu"
            },
            "assets": null,
            "isCorrect": true,
            "position": 1
          }
        ],
        "licenceCategories": [
          {
            "id": 10,
            "code": "B",
            "name": "Car"
          }
        ],
        "createdAt": "2026-03-15T10:30:00Z",
        "updatedAt": "2026-03-20T14:45:00Z",
        "deletedAt": null
      }
    ],
    "pageable": {
      "sort": {
        "sorted": true,
        "unsorted": false,
        "empty": false
      },
      "pageNumber": 0,
      "pageSize": 20,
      "offset": 0,
      "paged": true,
      "unpaged": false
    },
    "totalPages": 5,
    "totalElements": 87,
    "last": false,
    "first": true,
    "size": 20,
    "number": 0,
    "sort": {
      "sorted": true,
      "unsorted": false,
      "empty": false
    },
    "numberOfElements": 20,
    "empty": false
  },
  "message": null,
  "error": null
}
```

---

## Response Object Details

### QuestionAdminResponse Object
| Field | Type | Nullable | Description |
|-------|------|----------|-------------|
| `id` | Long | No | Unique question identifier |
| `categoryId` | Long | Yes | Category ID the question belongs to |
| `categoryName` | String | Yes | Name of the category |
| `jurisdictionId` | Long | Yes | Jurisdiction ID |
| `jurisdictionCode` | String | Yes | Jurisdiction code (e.g., "UK", "ET") |
| `jurisdictionName` | String | Yes | Full jurisdiction name |
| `question` | String | No | The question text |
| `translations` | Object | Yes | Key-value pairs of language codes and translated text |
| `assets` | Array | Yes | Array of asset objects (images, videos, etc.) |
| `active` | Boolean | No | Whether the question is active |
| `options` | Array | No | Array of answer options |
| `licenceCategories` | Array | No | Array of licence categories this question applies to |
| `createdAt` | String (ISO 8601) | No | Creation timestamp |
| `updatedAt` | String (ISO 8601) | No | Last update timestamp |
| `deletedAt` | String (ISO 8601) | Yes | Soft delete timestamp (null if not deleted) |

### OptionResponse Object
| Field | Type | Nullable | Description |
|-------|------|----------|-------------|
| `id` | Long | No | Unique option identifier |
| `text` | String | No | Option text |
| `translations` | Object | Yes | Key-value pairs of language codes and translated text |
| `assets` | Array | Yes | Array of asset objects for this option |
| `isCorrect` | Boolean | No | Whether this is the correct answer |
| `position` | Integer | No | Display order of the option |

### Asset Object
| Field | Type | Nullable | Description |
|-------|------|----------|-------------|
| `url` | String | No | Full URL to the asset |
| `type` | String | No | Asset type (image, video, document, diagram) |
| `size` | Long | No | File size in bytes |
| `order` | Integer | No | Display order |
| `alt` | String | Yes | Alternative text for accessibility |
| `caption` | String | Yes | Caption text |

### LicenceCategoryInfo Object
| Field | Type | Nullable | Description |
|-------|------|----------|-------------|
| `id` | Long | No | Licence category identifier |
| `code` | String | No | Category code (e.g., "A", "B", "C") |
| `name` | String | No | Category name (e.g., "Car", "Motorcycle") |

### Page Object (for search endpoint)
| Field | Type | Description |
|-------|------|-------------|
| `content` | Array | Array of QuestionAdminResponse objects |
| `totalPages` | Integer | Total number of pages |
| `totalElements` | Long | Total number of items across all pages |
| `size` | Integer | Page size |
| `number` | Integer | Current page number (0-indexed) |
| `first` | Boolean | Whether this is the first page |
| `last` | Boolean | Whether this is the last page |
| `numberOfElements` | Integer | Number of elements in current page |
| `empty` | Boolean | Whether the page is empty |

---

## Implementation Notes

### Search Functionality
- The search is **case-insensitive**
- Performs **partial matching** (LIKE query with wildcards)
- Searches only in the `question` field (not in translations or options)
- Excludes soft-deleted questions automatically
- Results are sorted by `createdAt` in descending order (newest first)

### Pagination
- Both endpoints support pagination
- Page numbers are **0-indexed** (first page is 0)
- Default page size is 20 items
- Use `totalPages` and `totalElements` to build pagination UI

### Error Handling
- **401 Unauthorized**: Missing or invalid authentication token
- **403 Forbidden**: User does not have ADMIN role
- **404 Not Found**: Question with specified ID does not exist (Get by ID only)
- **400 Bad Request**: Invalid parameters (e.g., missing required `text` parameter)

### Frontend Implementation Checklist
1. ✅ Add authentication header to all requests
2. ✅ Handle pagination state (current page, page size, total pages)
3. ✅ Implement search debouncing for text search (recommended: 300-500ms)
4. ✅ Display loading states during API calls
5. ✅ Handle error responses and display user-friendly messages
6. ✅ Parse and display nested objects (options, assets, licence categories)
7. ✅ Handle null/undefined values gracefully
8. ✅ Format timestamps for display (ISO 8601 to local format)
9. ✅ Implement empty state UI when no results found
