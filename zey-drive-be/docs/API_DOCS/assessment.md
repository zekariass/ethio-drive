# Assessment API

Mock test management and attempts.

**Base Path:** `/api/v1/mock-tests`  
**Authentication:** Bearer JWT required

---

## Endpoints

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/questions` | Get mock test questions (sampled) |
| POST | `/submit` | Submit all mock test answers at once |
| GET | `/` | List user's mock tests |
| GET | `/{id}` | Get mock test details |
| GET | `/{id}/questions` | Get all questions for a mock test |
| POST | `/{id}/answer` | Submit answer for a single question |
| POST | `/{id}/submit` | Submit and complete mock test |
| PATCH | `/{id}/abandon` | Abandon an in-progress mock test |
| GET | `/{id}/results` | Get detailed test results |

---

## POST /questions

Get uniformly sampled questions for a mock test. No test record is created — frontend manages test state.

**Request Body:** `GetMockTestQuestionsRequest`

```json
{
  "jurisdictionId": 1,
  "licenceCategoryId": 1,
  "questionCount": 50
}
```

**Response:** `ApiResponse<GetMockTestQuestionsResponse>`

```json
{
  "success": true,
  "data": {
    "questions": [
      {
        "id": 1,
        "text": "What does this sign mean?",
        "imageUrl": "https://...",
        "options": [
          { "id": 1, "text": "Stop", "imageUrl": null },
          { "id": 2, "text": "Yield", "imageUrl": null }
        ]
      }
    ],
    "totalQuestions": 50,
    "timeLimitMinutes": 57,
    "passingScore": 43
  }
}
```

---

## POST /submit

Submit all answers at once. Creates MockTest and MockTestItem records, calculates score, and returns results with explanations.

**Request Body:** `SubmitMockTestAnswersRequest`

```json
{
  "jurisdictionId": 1,
  "licenceCategoryId": 1,
  "answers": [
    { "questionId": 1, "selectedOptionId": 3 },
    { "questionId": 2, "selectedOptionId": 7 }
  ],
  "durationSeconds": 1200
}
```

**Response:** `ApiResponse<SubmitMockTestAnswersResponse>` (HTTP 201 Created)

```json
{
  "success": true,
  "data": {
    "mockTestId": 42,
    "totalQuestions": 50,
    "correctAnswers": 45,
    "score": 90,
    "passingScore": 86,
    "passed": true,
    "results": [
      {
        "questionId": 1,
        "selectedOptionId": 3,
        "correctOptionId": 3,
        "correct": true,
        "explanation": "..."
      }
    ]
  }
}
```

---

## GET /

List user's mock tests with pagination and optional status filter.

**Query Parameters:**

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| status | String | — | Filter: `in_progress`, `completed`, `abandoned` |
| page | int | `0` | Page number (0-indexed) |
| size | int | `10` | Page size |
| sort | String | `startedAt,desc` | Sort field and direction |

**Response:** `ApiResponse<PageResponse<MockTestSummaryResponse>>`

---

## GET /{id}

Get detailed mock test information with current progress.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| id | Long | Mock test ID |

**Response:** `ApiResponse<MockTestDetailResponse>`

---

## GET /{id}/questions

Get ALL questions with options for a mock test. Correct answers are not shown until submitted.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| id | Long | Mock test ID |

**Response:** `ApiResponse<MockTestQuestionsResponse>`

---

## POST /{id}/answer

Submit or update an answer for a specific question in a mock test.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| id | Long | Mock test ID |

**Request Body:** `AnswerQuestionRequest`

```json
{
  "questionId": 1,
  "selectedOptionId": 3
}
```

**Response:** `ApiResponse<AnswerQuestionResponse>`

---

## POST /{id}/submit

Submit and complete a mock test. Calculates score and pass/fail status.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| id | Long | Mock test ID |

**Response:** `ApiResponse<SubmitMockTestResponse>`

---

## PATCH /{id}/abandon

Abandon an in-progress mock test.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| id | Long | Mock test ID |

**Response:** `ApiResponse<AbandonMockTestResponse>`

---

## GET /{id}/results

Get detailed results for a completed mock test (only available after submission).

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| id | Long | Mock test ID |

**Response:** `ApiResponse<MockTestResultsResponse>`
