# Licence Category Management API

This document describes the Admin API endpoints for managing licence categories and their question assignments.

**Base URL:** `/api/v1/admin`

**Authentication:** All endpoints require Bearer token authentication with `ADMIN` role.

---

## Table of Contents

1. [Licence Category CRUD Operations](#licence-category-crud-operations)
   - [Create Licence Category](#1-create-licence-category)
   - [List Licence Categories](#2-list-licence-categories)
   - [Get Licence Category Details](#3-get-licence-category-details)
   - [Update Licence Category](#4-update-licence-category)
   - [Delete Licence Category](#5-delete-licence-category)
2. [Question Assignment Operations](#question-assignment-operations)
   - [Assign Questions to Licence Category](#6-assign-questions-to-licence-category)
   - [Remove Questions from Licence Category](#7-remove-questions-from-licence-category)
   - [Get Questions by Licence Category](#8-get-questions-by-licence-category)
   - [Get Licence Categories by Question](#9-get-licence-categories-by-question)
   - [Search Questions for Assignment](#10-search-questions-for-assignment)

---

## Licence Category CRUD Operations

### 1. Create Licence Category

Create a new licence category for a jurisdiction.

**Endpoint:** `POST /licence-categories`

**Request Body:**
```json
{
  "jurisdictionId": 1,
  "code": "CAT_B",
  "name": "Category B",
  "description": "Standard car licence category",
  "isDefault": false
}
```

**Request Fields:**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `jurisdictionId` | Long | Yes | ID of the jurisdiction |
| `code` | String | Yes | Unique code for the licence category within jurisdiction |
| `name` | String | Yes | Display name of the licence category |
| `description` | String | No | Detailed description |
| `isDefault` | Boolean | No | Whether this is the default category (default: false) |

**Response:** `201 CREATED`
```json
{
  "success": true,
  "data": {
    "id": 1,
    "jurisdictionId": 1,
    "jurisdictionCode": "UK",
    "jurisdictionName": "United Kingdom",
    "code": "CAT_B",
    "name": "Category B",
    "description": "Standard car licence category",
    "isDefault": false,
    "questionCount": 0,
    "createdAt": "2026-03-14T22:00:00Z",
    "updatedAt": "2026-03-14T22:00:00Z"
  },
  "message": null
}
```

---

### 2. List Licence Categories

Get a paginated list of licence categories with optional jurisdiction filter.

**Endpoint:** `GET /licence-categories`

**Query Parameters:**
| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `jurisdictionId` | Long | No | - | Filter by jurisdiction ID |
| `page` | int | No | 0 | Page number (0-indexed) |
| `size` | int | No | 20 | Page size |

**Example Request:**
```
GET /licence-categories?jurisdictionId=1&page=0&size=20
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "content": [
      {
        "id": 1,
        "jurisdictionId": 1,
        "jurisdictionCode": "UK",
        "jurisdictionName": "United Kingdom",
        "code": "CAT_B",
        "name": "Category B",
        "description": "Standard car licence category",
        "isDefault": true,
        "questionCount": 150,
        "createdAt": "2026-03-14T22:00:00Z",
        "updatedAt": "2026-03-14T22:00:00Z"
      }
    ],
    "pageable": {
      "pageNumber": 0,
      "pageSize": 20
    },
    "totalElements": 1,
    "totalPages": 1
  },
  "message": null
}
```

---

### 3. Get Licence Category Details

Get detailed information about a specific licence category including all assigned question IDs.

**Endpoint:** `GET /licence-categories/{id}`

**Path Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| `id` | Long | Licence category ID |

**Example Request:**
```
GET /licence-categories/1
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "id": 1,
    "jurisdictionId": 1,
    "jurisdictionCode": "UK",
    "jurisdictionName": "United Kingdom",
    "code": "CAT_B",
    "name": "Category B",
    "description": "Standard car licence category",
    "isDefault": true,
    "questionIds": [101, 102, 103, 104, 105],
    "questionCount": 5,
    "createdAt": "2026-03-14T22:00:00Z",
    "updatedAt": "2026-03-14T22:00:00Z"
  },
  "message": null
}
```

---

### 4. Update Licence Category

Update licence category details. All fields are optional.

**Endpoint:** `PATCH /licence-categories/{id}`

**Path Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| `id` | Long | Licence category ID |

**Request Body:**
```json
{
  "code": "CAT_B_NEW",
  "name": "Category B - Updated",
  "description": "Updated description",
  "isDefault": true
}
```

**Request Fields:**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `code` | String | No | New code (must be unique within jurisdiction) |
| `name` | String | No | New name |
| `description` | String | No | New description |
| `isDefault` | Boolean | No | Set as default (unsets other defaults in jurisdiction) |

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "id": 1,
    "jurisdictionId": 1,
    "jurisdictionCode": "UK",
    "jurisdictionName": "United Kingdom",
    "code": "CAT_B_NEW",
    "name": "Category B - Updated",
    "description": "Updated description",
    "isDefault": true,
    "questionCount": 150,
    "createdAt": "2026-03-14T22:00:00Z",
    "updatedAt": "2026-03-14T22:15:00Z"
  },
  "message": null
}
```

---

### 5. Delete Licence Category

Delete a licence category and all its question mappings.

**Endpoint:** `DELETE /licence-categories/{id}`

**Path Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| `id` | Long | Licence category ID |

**Example Request:**
```
DELETE /licence-categories/1
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": null,
  "message": null
}
```

---

## Question Assignment Operations

### 6. Assign Questions to Licence Category

Assign multiple questions to a licence category. Questions must belong to the same jurisdiction as the licence category.

**Endpoint:** `POST /licence-categories/assign-questions`

**Request Body:**
```json
{
  "licenceCategoryId": 1,
  "questionIds": [101, 102, 103, 104, 105]
}
```

**Request Fields:**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `licenceCategoryId` | Long | Yes | ID of the licence category |
| `questionIds` | List<Long> | Yes | List of question IDs to assign (at least one required) |

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "id": 1,
    "jurisdictionId": 1,
    "jurisdictionCode": "UK",
    "jurisdictionName": "United Kingdom",
    "code": "CAT_B",
    "name": "Category B",
    "description": "Standard car licence category",
    "isDefault": true,
    "questionIds": [101, 102, 103, 104, 105],
    "questionCount": 5,
    "createdAt": "2026-03-14T22:00:00Z",
    "updatedAt": "2026-03-14T22:00:00Z"
  },
  "message": null
}
```

---

### 7. Remove Questions from Licence Category

Remove multiple questions from a licence category.

**Endpoint:** `DELETE /licence-categories/{licenceCategoryId}/questions`

**Path Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| `licenceCategoryId` | Long | Licence category ID |

**Query Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `questionIds` | List<Long> | Yes | Comma-separated list of question IDs to remove |

**Example Request:**
```
DELETE /licence-categories/1/questions?questionIds=101,102,103
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "id": 1,
    "jurisdictionId": 1,
    "jurisdictionCode": "UK",
    "jurisdictionName": "United Kingdom",
    "code": "CAT_B",
    "name": "Category B",
    "description": "Standard car licence category",
    "isDefault": true,
    "questionIds": [104, 105],
    "questionCount": 2,
    "createdAt": "2026-03-14T22:00:00Z",
    "updatedAt": "2026-03-14T22:00:00Z"
  },
  "message": null
}
```

---

### 8. Get Questions by Licence Category

Get a paginated list of questions assigned to a licence category (basic info only).

**Endpoint:** `GET /licence-categories/{licenceCategoryId}/questions`

**Path Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| `licenceCategoryId` | Long | Licence category ID |

**Query Parameters:**
| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `page` | int | No | 0 | Page number (0-indexed) |
| `size` | int | No | 20 | Page size |

**Example Request:**
```
GET /licence-categories/1/questions?page=0&size=20
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "content": [
      {
        "id": 101,
        "categoryId": 5,
        "categoryName": "Road Signs",
        "question": "What does this traffic sign mean?",
        "active": true,
        "createdAt": "2026-03-14T20:00:00Z",
        "updatedAt": "2026-03-14T20:00:00Z"
      }
    ],
    "pageable": {
      "pageNumber": 0,
      "pageSize": 20
    },
    "totalElements": 150,
    "totalPages": 8
  },
  "message": null
}
```

---

### 9. Get Licence Categories by Question

Get all licence categories that a specific question is assigned to.

**Endpoint:** `GET /questions/{questionId}/licence-categories`

**Path Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| `questionId` | Long | Question ID |

**Example Request:**
```
GET /questions/101/licence-categories
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "jurisdictionId": 1,
      "jurisdictionCode": "UK",
      "jurisdictionName": "United Kingdom",
      "code": "CAT_B",
      "name": "Category B",
      "description": "Standard car licence category",
      "isDefault": true,
      "questionCount": 150,
      "createdAt": "2026-03-14T22:00:00Z",
      "updatedAt": "2026-03-14T22:00:00Z"
    },
    {
      "id": 2,
      "jurisdictionId": 1,
      "jurisdictionCode": "UK",
      "jurisdictionName": "United Kingdom",
      "code": "CAT_C",
      "name": "Category C",
      "description": "Truck licence category",
      "isDefault": false,
      "questionCount": 200,
      "createdAt": "2026-03-14T22:00:00Z",
      "updatedAt": "2026-03-14T22:00:00Z"
    }
  ],
  "message": null
}
```

---

### 10. Search Questions for Assignment

Search for questions with advanced filtering options. Useful for finding questions to assign to a licence category.

**Endpoint:** `GET /licence-categories/questions/search`

**Query Parameters:**
| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `jurisdictionId` | Long | **Yes** | - | Filter by jurisdiction ID (mandatory) |
| `licenceCategoryId` | Long | No | - | Licence category to check assignment status against |
| `searchText` | String | No | - | Search text to filter by question text (case-insensitive) |
| `categoryId` | Long | No | - | Filter by question category ID |
| `assignmentStatus` | Enum | No | NOT_ASSIGNED | Filter by assignment status: `ASSIGNED`, `NOT_ASSIGNED`, or `ALL` (only used when `licenceCategoryId` is provided) |
| `page` | int | No | 0 | Page number (0-indexed) |
| `size` | int | No | 20 | Page size |

**Behavior:**
- **When `licenceCategoryId` is provided:** Returns questions with `assignedToLicenceCategory` boolean flag indicating assignment status. The `assignmentStatus` filter is applied.
- **When `licenceCategoryId` is NOT provided:** Returns all matching questions based on other filters. The `assignedToLicenceCategory` field will be `null` (omitted from JSON). The `assignmentStatus` parameter is ignored.

**Example Request 1:** Search unassigned questions for a licence category
```
GET /licence-categories/questions/search?jurisdictionId=1&licenceCategoryId=1&searchText=traffic&assignmentStatus=NOT_ASSIGNED&page=0&size=20
```

**Response 1:** `200 OK`
```json
{
  "success": true,
  "data": {
    "content": [
      {
        "id": 201,
        "categoryId": 5,
        "categoryName": "Road Signs",
        "question": "What does this traffic sign indicate?",
        "active": true,
        "assignedToLicenceCategory": false,
        "createdAt": "2026-03-14T20:00:00Z",
        "updatedAt": "2026-03-14T20:00:00Z"
      },
      {
        "id": 202,
        "categoryId": 6,
        "categoryName": "Traffic Rules",
        "question": "When should you stop at a traffic light?",
        "active": true,
        "assignedToLicenceCategory": false,
        "createdAt": "2026-03-14T20:00:00Z",
        "updatedAt": "2026-03-14T20:00:00Z"
      }
    ],
    "pageable": {
      "pageNumber": 0,
      "pageSize": 20
    },
    "totalElements": 45,
    "totalPages": 3
  },
  "message": null
}
```

**Example Request 2:** Search all questions by jurisdiction and category (no licence category filter)
```
GET /licence-categories/questions/search?jurisdictionId=1&categoryId=5&searchText=sign&page=0&size=10
```

**Response 2:** `200 OK`
```json
{
  "success": true,
  "data": {
    "content": [
      {
        "id": 101,
        "categoryId": 5,
        "categoryName": "Road Signs",
        "question": "What does this sign mean?",
        "active": true,
        "createdAt": "2026-03-14T20:00:00Z",
        "updatedAt": "2026-03-14T20:00:00Z"
      },
      {
        "id": 102,
        "categoryId": 5,
        "categoryName": "Road Signs",
        "question": "Identify this warning sign",
        "active": true,
        "createdAt": "2026-03-14T20:00:00Z",
        "updatedAt": "2026-03-14T20:00:00Z"
      }
    ],
    "pageable": {
      "pageNumber": 0,
      "pageSize": 10
    },
    "totalElements": 25,
    "totalPages": 3
  },
  "message": null
}
```

**Note:** When `licenceCategoryId` is not provided, the `assignedToLicenceCategory` field is omitted from the response (due to `@JsonInclude(NON_NULL)`).

---

## Response Objects

### LicenceCategoryResponse
```json
{
  "id": 1,
  "jurisdictionId": 1,
  "jurisdictionCode": "UK",
  "jurisdictionName": "United Kingdom",
  "code": "CAT_B",
  "name": "Category B",
  "description": "Standard car licence category",
  "isDefault": true,
  "questionCount": 150,
  "createdAt": "2026-03-14T22:00:00Z",
  "updatedAt": "2026-03-14T22:00:00Z"
}
```

### LicenceCategoryDetailResponse
```json
{
  "id": 1,
  "jurisdictionId": 1,
  "jurisdictionCode": "UK",
  "jurisdictionName": "United Kingdom",
  "code": "CAT_B",
  "name": "Category B",
  "description": "Standard car licence category",
  "isDefault": true,
  "questionIds": [101, 102, 103, 104, 105],
  "questionCount": 5,
  "createdAt": "2026-03-14T22:00:00Z",
  "updatedAt": "2026-03-14T22:00:00Z"
}
```

### QuestionBasicResponse
```json
{
  "id": 101,
  "categoryId": 5,
  "categoryName": "Road Signs",
  "question": "What does this traffic sign mean?",
  "active": true,
  "createdAt": "2026-03-14T20:00:00Z",
  "updatedAt": "2026-03-14T20:00:00Z"
}
```

### QuestionWithAssignmentResponse
```json
{
  "id": 101,
  "categoryId": 5,
  "categoryName": "Road Signs",
  "question": "What does this traffic sign mean?",
  "active": true,
  "assignedToLicenceCategory": false,
  "createdAt": "2026-03-14T20:00:00Z",
  "updatedAt": "2026-03-14T20:00:00Z"
}
```

---

## Error Responses

All endpoints return standard error responses:

**404 Not Found:**
```json
{
  "success": false,
  "data": null,
  "message": "Licence category with id 999 not found"
}
```

**400 Bad Request:**
```json
{
  "success": false,
  "data": null,
  "message": "Validation failed: Code is required"
}
```

**409 Conflict:**
```json
{
  "success": false,
  "data": null,
  "message": "Licence category with code 'CAT_B' already exists in jurisdiction United Kingdom"
}
```

**401 Unauthorized:**
```json
{
  "success": false,
  "data": null,
  "message": "Unauthorized"
}
```

**403 Forbidden:**
```json
{
  "success": false,
  "data": null,
  "message": "Access denied"
}
```
