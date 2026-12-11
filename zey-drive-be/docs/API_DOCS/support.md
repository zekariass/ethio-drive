# Support API

Contact message threads (authenticated and guest) and issue reporting.

**Base Path:** `/api/v1`

---

## Endpoints Overview

### Contact Threads (Bearer required)
**Base Path:** `/api/v1/contact`

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/` | Create contact thread |
| GET | `/{id}` | Get thread by ID |
| GET | `/` | Get all threads |
| POST | `/{id}/reply` | Reply to thread |

### Guest Contact (Public — no auth)
**Base Path:** `/api/v1/guest/contact`

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/` | Create guest contact thread |
| GET | `/{reference}` | Get guest thread by reference |
| GET | `/` | Get all guest threads |
| POST | `/{reference}/reply` | Reply to guest thread |

### Report Issues (Bearer required)
**Base Path:** `/api/v1/report-issues`

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/` | Report an issue |
| GET | `/{id}` | Get report by ID |
| GET | `/` | Get all reports |

---

## Contact Threads

### POST /contact

Create a new contact message thread.

**Request Body:** `CreateContactThreadRequest`

```json
{
  "subject": "Cannot access mock tests",
  "message": "I'm unable to start a mock test after payment...",
  "category": "BILLING"
}
```

**Response:** `ApiResponse<ContactThreadResponse>` (HTTP 201 Created)

```json
{
  "success": true,
  "data": {
    "id": 1,
    "reference": "CT-20250501-ABC123",
    "subject": "Cannot access mock tests",
    "status": "OPEN",
    "messages": [
      {
        "id": 1,
        "message": "I'm unable to start a mock test after payment...",
        "senderType": "USER",
        "createdAt": "2025-05-01T10:00:00Z"
      }
    ],
    "createdAt": "2025-05-01T10:00:00Z"
  }
}
```

---

### GET /contact/{id}

Get a specific contact thread with all messages.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| id | Long | Thread ID |

**Response:** `ApiResponse<ContactThreadResponse>`

---

### GET /contact

Get all contact threads for the current user with pagination and optional status filter.

**Query Parameters:**

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| status | ContactMessageStatus | — | Filter: `OPEN`, `REPLIED`, `CLOSED`, etc. |
| page | int | `0` | Page number |
| size | int | `20` | Page size |

**Response:** `ApiResponse<PageResponse<ContactThreadResponse>>`

---

### POST /contact/{id}/reply

Reply to an existing contact thread.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| id | Long | Thread ID |

**Request Body:** `ReplyContactThreadRequest`

```json
{
  "message": "Thank you, I will check my payment status."
}
```

**Response:** `ApiResponse<ContactThreadResponse>`

---

## Guest Contact

### POST /guest/contact

Create a new contact message thread as a guest (no authentication required).

**Request Body:** `CreateGuestContactThreadRequest`

```json
{
  "guestEmail": "guest@example.com",
  "guestName": "Jane Doe",
  "subject": "App question",
  "message": "How do I download the app?"
}
```

**Response:** `ApiResponse<ContactThreadResponse>` (HTTP 201 Created)

---

### GET /guest/contact/{reference}

Get a specific guest contact thread by reference number and guest email.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| reference | String | Thread reference |

**Query Parameters:**

| Param | Type | Required | Description |
|-------|------|----------|-------------|
| guestEmail | String | **Yes** | Guest email address |

**Response:** `ApiResponse<ContactThreadResponse>`

---

### GET /guest/contact

Get all contact threads for a guest email with pagination.

**Query Parameters:**

| Param | Type | Default | Required | Description |
|-------|------|---------|----------|-------------|
| guestEmail | String | — | **Yes** | Guest email address |
| status | ContactMessageStatus | — | No | Filter by status |
| page | int | `0` | No | Page number |
| size | int | `20` | No | Page size |

**Response:** `ApiResponse<PageResponse<ContactThreadResponse>>`

---

### POST /guest/contact/{reference}/reply

Reply to an existing guest contact thread.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| reference | String | Thread reference |

**Request Body:** `ReplyGuestContactThreadRequest`

```json
{
  "guestEmail": "guest@example.com",
  "message": "Thanks for the info!"
}
```

**Response:** `ApiResponse<ContactThreadResponse>`

---

## Report Issues

### POST /report-issues

Create a new issue report for a question.

**Request Body:** `CreateReportIssueRequest`

```json
{
  "questionId": 42,
  "issueType": "INCORRECT_ANSWER",
  "description": "The correct answer marked is wrong..."
}
```

**Response:** `ApiResponse<ReportIssueResponse>` (HTTP 201 Created)

---

### GET /report-issues/{id}

Get a specific issue report.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| id | Long | Report ID |

**Response:** `ApiResponse<ReportIssueResponse>`

---

### GET /report-issues

Get all issue reports for the current user with pagination.

**Query Parameters:**

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| status | ReportIssueStatus | — | Filter by status |
| page | int | `0` | Page number |
| size | int | `20` | Page size |

**Response:** `ApiResponse<PageResponse<ReportIssueResponse>>`
