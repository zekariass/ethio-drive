# Public Contact Us - Implementation Guide

## Overview
This document provides implementation instructions for the Contact Us feature for both **guest users** (not logged in) and **logged-in users**.

---

## 1. Guest Users Contact Form

### Location & Navigation

**Landing Page (`/`):**
- Add "Contact Us" link in **top navigation** (desktop view only)
- Add "Contact Us" link in **footer navigation** (all screen sizes)

### Contact Form Page

**Route:** `/contact` (public, no authentication required)

**Form Fields:**
```
Your Name: [Text Input - Required, max 255 chars]
Your Email: [Email Input - Required, valid email format, max 255 chars]
Subject: [Text Input - Required, max 255 chars]
Message: [Textarea - Required, max 5000 chars]
```

**Buttons:**
- Cancel (navigate back to home)
- Send Message

**Validation:**
- All fields are required
- Email must be valid format
- Name max 255 characters
- Email max 255 characters
- Subject max 255 characters
- Message max 5000 characters

### API Integration

**Endpoint:**
```http
POST /api/v1/guest/contact
Content-Type: application/json
```

**Request Body:**
```json
{
  "guestName": "John Doe",
  "guestEmail": "john@example.com",
  "subject": "Question about driving test",
  "message": "I would like to know when the next available test date is..."
}
```

**Success Response (201 Created):**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "userId": null,
    "guestEmail": "john@example.com",
    "guestName": "John Doe",
    "reference": "10000001",
    "status": "NEW",
    "subject": "Question about driving test",
    "messages": [
      {
        "id": 1,
        "threadId": 1,
        "senderType": "GUEST",
        "senderId": null,
        "message": "I would like to know when the next available test date is...",
        "createdAt": "2026-03-07T18:00:00Z"
      }
    ],
    "createdAt": "2026-03-07T18:00:00Z",
    "updatedAt": "2026-03-07T18:00:00Z"
  }
}
```

### Success Page

**Display:**
- Heading: "Message Sent Successfully!"
- Reference Number: "Your reference number is: **10000001**"
- Instructions: "Please save this reference number to track your message."
- Confirmation: "We've sent a confirmation email to your email address."
- Button: "Back to Home" (navigate to `/`)

### Error Page

**Display:**
- Heading: "Failed to Send Message"
- Error message from API
- Button: "Try Again" (back to form)
- Button: "Back to Home" (navigate to `/`)

---

## 2. Track Guest Message

### Route
`/contact/track` (public, no authentication required)

### Form Fields
```
Reference Number: [Text Input - Required, 8 digits]
Your Email: [Email Input - Required]
```

### API Integration

**Endpoint:**
```http
GET /api/v1/guest/contact/{reference}?guestEmail={email}
```

**Example:**
```http
GET /api/v1/guest/contact/10000001?guestEmail=john@example.com
```

**Success Response:**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "userId": null,
    "guestEmail": "john@example.com",
    "guestName": "John Doe",
    "reference": "10000001",
    "status": "REPLIED",
    "subject": "Question about driving test",
    "messages": [
      {
        "id": 1,
        "threadId": 1,
        "senderType": "GUEST",
        "senderId": null,
        "message": "I would like to know when the next available test date is...",
        "createdAt": "2026-03-07T18:00:00Z"
      },
      {
        "id": 2,
        "threadId": 1,
        "senderType": "ADMIN",
        "senderId": "admin-uuid-here",
        "message": "Thank you for contacting us. The next available test date is March 15, 2026.",
        "createdAt": "2026-03-07T19:00:00Z"
      }
    ],
    "createdAt": "2026-03-07T18:00:00Z",
    "updatedAt": "2026-03-07T19:00:00Z"
  }
}
```

### Message Thread Display

**Layout:**
- Show subject at top
- Display reference number
- Show status badge (NEW, READ, REPLIED, CLOSED)
- List all messages in chronological order
- Each message shows:
  - Sender type (You/Admin)
  - Message content
  - Timestamp

**Reply Form (if status is not CLOSED):**
```
Your Email: [Pre-filled from tracking form]
Message: [Textarea - Required, max 5000 chars]
```

**Reply API:**
```http
POST /api/v1/guest/contact/{reference}/reply
Content-Type: application/json
```

**Request Body:**
```json
{
  "guestEmail": "john@example.com",
  "message": "Thank you for the information!"
}
```

---

## 3. Logged-In Users Contact

### Location & Navigation

**File:** `components/layout/dashboard-shell.tsx`  
**Add Side Nav Item:** "Contact Us"

### Contact Form Page

**Route:** `/contact` (requires authentication)

**Form Fields:**
```
Subject: [Text Input - Required, max 255 chars]
Message: [Textarea - Required, max 5000 chars]
```

**Note:** User name and email are automatically retrieved from authenticated user session.

**Buttons:**
- Cancel
- Send Message

### API Integration

**Endpoint:**
```http
POST /api/v1/contact
Authorization: Bearer {token}
Content-Type: application/json
```

**Request Body:**
```json
{
  "subject": "Question about my test results",
  "message": "I took the test yesterday but haven't received my results yet..."
}
```

**Success Response (201 Created):**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "userId": "uuid-here",
    "guestEmail": null,
    "guestName": null,
    "reference": "10000001",
    "status": "NEW",
    "subject": "Question about my test results",
    "messages": [
      {
        "id": 1,
        "threadId": 1,
        "senderType": "USER",
        "senderId": "uuid-here",
        "message": "I took the test yesterday but haven't received my results yet...",
        "createdAt": "2026-03-07T18:00:00Z"
      }
    ],
    "createdAt": "2026-03-07T18:00:00Z",
    "updatedAt": "2026-03-07T18:00:00Z"
  }
}
```

**On Success:**
- Redirect to `/profile` (Messages section)
- Show success toast: "Message sent successfully. Reference: 10000001"

---

## 4. Messages Section in Profile

### Location
**Route:** `/profile`  
**Add Section:** "My Messages"

### Messages List

**API Endpoint:**
```http
GET /api/v1/contact?page=0&size=20
Authorization: Bearer {token}
```

**Query Parameters:**
- `status` (optional): Filter by status (NEW, READ, REPLIED, CLOSED)
- `page` (optional): Page number (default: 0)
- `size` (optional): Page size (default: 20)

**Response:**
```json
{
  "success": true,
  "data": {
    "content": [
      {
        "id": 1,
        "userId": "uuid-here",
        "guestEmail": null,
        "guestName": null,
        "reference": "10000001",
        "status": "REPLIED",
        "subject": "Question about my test results",
        "messages": [...],
        "createdAt": "2026-03-07T18:00:00Z",
        "updatedAt": "2026-03-07T19:00:00Z"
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

### List Display

**Each Thread Card Shows:**
- Subject (bold)
- Reference number
- Status badge with color:
  - NEW: Blue
  - READ: Gray
  - REPLIED: Green
  - CLOSED: Red
- Last message preview (first 100 chars)
- Created date
- Click to view full thread

### Thread Detail View

**Display:**
- Subject at top
- Reference number
- Status badge
- All messages in chronological order
- Each message shows:
  - Sender (You/Admin)
  - Message content
  - Timestamp

**Reply Form (if status is not CLOSED):**
```
Message: [Textarea - Required, max 5000 chars]
```

**Reply API:**
```http
POST /api/v1/contact/{id}/reply
Authorization: Bearer {token}
Content-Type: application/json
```

**Request Body:**
```json
{
  "message": "Thank you for your help!"
}
```

**Success Response:**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "userId": "uuid-here",
    "guestEmail": null,
    "guestName": null,
    "reference": "10000001",
    "status": "REPLIED",
    "subject": "Question about my test results",
    "messages": [
      {
        "id": 1,
        "threadId": 1,
        "senderType": "USER",
        "senderId": "uuid-here",
        "message": "I took the test yesterday but haven't received my results yet...",
        "createdAt": "2026-03-07T18:00:00Z"
      },
      {
        "id": 2,
        "threadId": 1,
        "senderType": "ADMIN",
        "senderId": "admin-uuid-here",
        "message": "Your results have been sent to your email.",
        "createdAt": "2026-03-07T19:00:00Z"
      },
      {
        "id": 3,
        "threadId": 1,
        "senderType": "USER",
        "senderId": "uuid-here",
        "message": "Thank you for your help!",
        "createdAt": "2026-03-07T20:00:00Z"
      }
    ],
    "createdAt": "2026-03-07T18:00:00Z",
    "updatedAt": "2026-03-07T20:00:00Z"
  }
}
```

---

## Status Values

- **NEW**: Message just created, not yet read by admin
- **READ**: Admin has viewed the message
- **REPLIED**: Admin has sent a reply
- **CLOSED**: Thread is closed, no more replies allowed

---

## Error Handling

All endpoints return standard error format:
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [
      {
        "field": "guestEmail",
        "message": "Invalid email format"
      }
    ]
  }
}
```

**Common Error Codes:**
- `VALIDATION_ERROR`: Invalid input data
- `NOT_FOUND`: Thread not found
- `UNAUTHORIZED`: Authentication required
- `FORBIDDEN`: Not authorized to access this thread

---

## UI/UX Notes

1. **Email Notifications (handled by backend):**
   - Guests receive confirmation email when creating thread
   - Users/guests receive email when admin replies
   - Include reference number in all emails

2. **Mobile Responsiveness:**
   - Forms should be mobile-friendly
   - Message threads should be readable on small screens
   - Navigation should adapt to screen size

3. **Loading States:**
   - Show loading spinner while submitting forms
   - Show loading state while fetching messages

4. **Empty States:**
   - Show helpful message when user has no messages
   - Provide "Contact Us" button in empty state
