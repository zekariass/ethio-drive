# Content API

Endpoints for categories, questions, explanations, tips, licence categories, mock test configuration, traffic sign categories, and traffic signs.

**Authentication:** Bearer JWT required unless noted as public.

---

## Endpoints Overview

### Categories & Questions (Bearer required)
**Base Path:** `/api/v1`

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/categories` | List categories for user's jurisdiction |
| GET | `/categories/{id}` | Get category by ID with stats |
| GET | `/questions/{id}` | Get single question with options |
| GET | `/questions/{id}/explanation` | Get question explanation |
| GET | `/questions/{id}/tips` | Get question tips |

### Explanations (Public)
**Base Path:** `/api/v1/explanations`

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/question/{questionId}` | Get explanation by question ID |

### Licence Categories (Bearer required)
**Base Path:** `/api/v1/content`

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/jurisdictions/{jurisdictionId}/licence-categories` | Get licence categories by jurisdiction |

### Mock Test Configuration (Public)
**Base Path:** `/api/v1/mock-test-config`

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/jurisdiction/{jurisdictionId}/licence-category/{licenceCategoryId}` | Get mock test config |

### Traffic Sign Categories (Public)
**Base Path:** `/api/v1/traffic-sign-categories`

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/{id}` | Get traffic sign category by ID |
| GET | `/jurisdiction/{jurisdictionId}` | Get categories by jurisdiction |

### Traffic Signs (Public)
**Base Path:** `/api/v1/traffic-signs`

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/{id}` | Get traffic sign by ID |
| GET | `/category/{categoryId}` | Get signs by category |

---

## Categories

### GET /api/v1/categories

List categories for the user's active jurisdiction with optional user progress stats.

**Query Parameters:**

| Param | Type | Default | Required | Description |
|-------|------|---------|----------|-------------|
| includeStats | Boolean | `true` | No | Include user progress stats |
| parentOnly | Boolean | — | No | `true` = only parents, `false` = only children, `null` = all |
| licenceCategoryId | Long | — | **Yes** | Filter by licence category |

**Response:** `ApiResponse<List<CategoryResponse>>`

```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "name": "Road Signs",
      "description": "Questions about road signs",
      "parentCategoryId": null,
      "subcategories": [],
      "totalQuestions": 50,
      "answeredQuestions": 30,
      "correctAnswers": 25,
      "progressPercentage": 60.0
    }
  ]
}
```

---

### GET /api/v1/categories/{id}

Get detailed category info with user progress, filtered by licence category.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| id | Long | Category ID |

**Query Parameters:**

| Param | Type | Required | Description |
|-------|------|----------|-------------|
| licenceCategoryId | Long | **Yes** | Filter by licence category |

**Response:** `ApiResponse<CategoryResponse>`

---

## Questions

### GET /api/v1/questions/{id}

Get a single question with options for standalone viewing (not revision flow).

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| id | Long | Question ID |

**Response:** `ApiResponse<QuestionResponse>`

```json
{
  "success": true,
  "data": {
    "id": 1,
    "text": "What does this sign mean?",
    "imageUrl": "https://...",
    "options": [
      {
        "id": 1,
        "text": "Stop",
        "imageUrl": null
      }
    ]
  }
}
```

---

### GET /api/v1/questions/{id}/explanation

Get explanation for a question. Marks the explanation as viewed in the current attempt.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| id | Long | Question ID |

**Response:** `ApiResponse<ExplanationResponse>`

```json
{
  "success": true,
  "data": {
    "id": 1,
    "questionId": 1,
    "text": "This sign means you must stop...",
    "assets": []
  }
}
```

---

### GET /api/v1/questions/{id}/tips

Get all active tips for a question. Marks tips as viewed in the current attempt.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| id | Long | Question ID |

**Response:** `ApiResponse<List<TipResponse>>`

---

## Explanations (Public)

### GET /api/v1/explanations/question/{questionId}

Get the explanation for a specific question (public endpoint).

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| questionId | Long | Question ID |

**Response:** `ApiResponse<ExplanationResponse>`

---

## Licence Categories

### GET /api/v1/content/jurisdictions/{jurisdictionId}/licence-categories

Get all licence categories available for a specific jurisdiction.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| jurisdictionId | Long | Jurisdiction ID |

**Response:** `ApiResponse<List<LicenceCategoryResponse>>`

```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "code": "CAR",
      "name": "Car",
      "description": "Category B - Cars",
      "isDefault": true
    }
  ]
}
```

---

## Mock Test Configuration

### GET /api/v1/mock-test-config/jurisdiction/{jurisdictionId}/licence-category/{licenceCategoryId}

Get active mock test configuration for a specific jurisdiction and licence category. **Public endpoint — no authentication required.**

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| jurisdictionId | Long | Jurisdiction ID |
| licenceCategoryId | Long | Licence Category ID |

**Response:** `ApiResponse<MockTestConfigResponse>`

```json
{
  "success": true,
  "data": {
    "id": 1,
    "jurisdictionId": 1,
    "licenceCategoryId": 1,
    "totalQuestions": 50,
    "passingScore": 43,
    "timeLimitMinutes": 57,
    "active": true
  }
}
```

---

## Traffic Sign Categories

### GET /api/v1/traffic-sign-categories/{id}

Get traffic sign category details.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| id | Long | Category ID |

**Response:** `ApiResponse<TrafficSignCategoryResponse>`

---

### GET /api/v1/traffic-sign-categories/jurisdiction/{jurisdictionId}

Get all active traffic sign categories for a jurisdiction.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| jurisdictionId | Long | Jurisdiction ID |

**Response:** `ApiResponse<List<TrafficSignCategoryResponse>>`

---

## Traffic Signs

### GET /api/v1/traffic-signs/{id}

Get traffic sign details.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| id | Long | Sign ID |

**Response:** `ApiResponse<TrafficSignResponse>`

---

### GET /api/v1/traffic-signs/category/{categoryId}

Get all active traffic signs for a category with pagination.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| categoryId | Long | Category ID |

**Query Parameters:**

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| page | int | `0` | Page number |
| size | int | `20` | Page size |

**Response:** `ApiResponse<PageResponse<TrafficSignResponse>>`
