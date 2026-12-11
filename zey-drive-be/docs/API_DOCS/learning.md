# Learning API

Revision sessions, answer submissions, and question flags/bookmarks.

**Base Path:** `/api/v1`  
**Authentication:** Bearer JWT required

---

## Endpoints

### Revision Sessions

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/revision/sessions/get` | Get or create revision session |
| GET | `/revision/sessions/{sessionId}/questions` | Get attempted questions for session |
| POST | `/revision/sessions/{sessionId}/submit` | Submit answer for question in session |
| PATCH | `/revision/sessions/{sessionId}/complete` | Mark session as complete |

### Question Flags

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/flags` | Get all flagged questions |
| POST | `/flags/{questionId}` | Flag/bookmark a question |
| DELETE | `/flags/{questionId}` | Unflag a question |

---

## Revision Sessions

### POST /revision/sessions/get

Get an existing incomplete session or create a new session with questions based on parameters.

**Request Body:** `StartRevisionRequest`

```json
{
  "categoryId": 1,
  "licenceCategoryId": 1,
  "mode": "all"
}
```

**Response:** `ApiResponse<SessionQuestionsResponse>`

```json
{
  "success": true,
  "data": {
    "sessionId": "550e8400-e29b-41d4-a716-446655440000",
    "status": "in_progress",
    "questions": [
      {
        "id": 1,
        "text": "What does this sign mean?",
        "options": [
          { "id": 1, "text": "Stop" },
          { "id": 2, "text": "Yield" }
        ]
      }
    ],
    "totalQuestions": 20
  }
}
```

---

### GET /revision/sessions/{sessionId}/questions

Get all attempted questions with summary statistics.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| sessionId | UUID | Session ID |

**Response:** `ApiResponse<SessionAttemptedQuestionsResponse>`

---

### POST /revision/sessions/{sessionId}/submit

Submit an answer and calculate points based on attempt count, speed, and help usage.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| sessionId | UUID | Session ID |

**Request Body:** `SubmitAnswerRequest`

```json
{
  "questionId": 1,
  "selectedOptionId": 3,
  "timeSpentSeconds": 15,
  "usedExplanation": false,
  "usedTip": false
}
```

**Response:** `ApiResponse<SubmitAnswerResponse>`

```json
{
  "success": true,
  "data": {
    "correct": true,
    "correctOptionId": 3,
    "pointsEarned": 10,
    "explanation": "This sign means...",
    "attemptNumber": 1
  }
}
```

---

### PATCH /revision/sessions/{sessionId}/complete

Mark session as complete and return summary statistics.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| sessionId | UUID | Session ID |

**Response:** `ApiResponse<CompleteSessionResponse>`

---

## Question Flags

### GET /flags

Get paginated list of flagged/bookmarked questions.

**Query Parameters:**

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| categoryId | Long | — | Filter by category ID |
| page | int | `0` | Page number (0-indexed) |
| size | int | `20` | Page size |

**Response:** `ApiResponse<PageResponse<FlaggedQuestionResponse>>`

---

### POST /flags/{questionId}

Flag a question for later review.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| questionId | Long | Question ID |

**Response:** `ApiResponse<FlagResponse>` (HTTP 201 Created)

---

### DELETE /flags/{questionId}

Remove flag/bookmark from a question.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| questionId | Long | Question ID |

**Response:** `ApiResponse<Void>`

```json
{
  "success": true,
  "message": "Question unflagged successfully"
}
```
