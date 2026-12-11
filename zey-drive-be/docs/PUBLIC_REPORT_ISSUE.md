# Public Report Issue - Implementation Guide

## Overview
This document provides implementation instructions for the Report Issue feature that allows users to report problems with questions during practice/revision.

---

## 1. Report Issue Button

### Location
**Route:** `/revision/practice` (question practice page)

**Placement:**
- Under each question
- Next to existing buttons: "Show Explanation" and "Show Tips"
- Add button: **"Report Issue"**

### Button Behavior
- On click: Open modal dialog
- Modal should overlay the current page
- User can close modal without submitting

---

## 2. Report Issue Modal

### Modal Title
"Report Issue with Question"

### Form Fields

```
Issue Type: [Dropdown - Required]
  Options:
  - INCORRECT_ANSWER
  - INCORRECT_QUESTION
  - TRANSLATION_ERROR
  - IMAGE_VIDEO_ISSUE
  - EXPLANATION_ERROR
  - OTHER

Description: [Textarea - Required, max 2000 chars]
  Placeholder: "Please describe the issue in detail. Include what you think is wrong and why."
```

### Buttons
- Cancel (close modal)
- Submit Report

### Validation
- Issue Type: Required
- Description: Required, max 2000 characters

### Issue Type Descriptions

Display these descriptions to help users choose:
- **INCORRECT_ANSWER**: The correct answer marked is wrong
- **INCORRECT_QUESTION**: The question text has errors
- **TRANSLATION_ERROR**: Translation is incorrect or unclear
- **IMAGE_VIDEO_ISSUE**: Image or video is missing, broken, or wrong
- **EXPLANATION_ERROR**: The explanation provided is incorrect
- **OTHER**: Other issues not listed above

---

## 3. API Integration

### Submit Report

**Endpoint:**
```http
POST /api/v1/report-issues
Authorization: Bearer {token}
Content-Type: application/json
```

**Request Body:**
```json
{
  "jurisdictionId": 1,
  "questionId": 123,
  "issueType": "INCORRECT_ANSWER",
  "description": "According to the traffic law section 5.2, answer B is the correct answer, not C."
}
```

**Field Details:**
- `jurisdictionId`: Get from current user's jurisdiction (from user context)
- `questionId`: Get from current question being displayed
- `issueType`: Selected from dropdown
- `description`: User input from textarea

**Success Response (201 Created):**
```json
{
  "success": true,
  "data": {
    "id": 456,
    "jurisdictionId": 1,
    "jurisdictionName": "Ethiopia",
    "questionId": 123,
    "questionText": "What does a red octagonal sign mean?",
    "userId": "uuid-here",
    "issueType": "INCORRECT_ANSWER",
    "description": "According to the traffic law section 5.2...",
    "status": "NEW",
    "adminResponse": null,
    "resolvedBy": null,
    "resolvedAt": null,
    "createdAt": "2026-03-07T18:00:00Z",
    "updatedAt": "2026-03-07T18:00:00Z"
  }
}
```

### Success Handling
- Close modal
- Show success toast: "Issue reported successfully. We'll review it soon."
- User can continue practicing

### Error Handling
- Show error message in modal
- Keep modal open
- Allow user to retry or cancel

---

## 4. My Reported Issues Section

### Location
**Route:** `/profile`  
**Add Section:** "My Reported Issues"

### Issues List

**API Endpoint:**
```http
GET /api/v1/report-issues?status=NEW&page=0&size=20
Authorization: Bearer {token}
```

**Query Parameters:**
- `status` (optional): Filter by status (NEW, IN_PROGRESS, RESOLVED, CLOSED)
- `page` (optional): Page number (default: 0)
- `size` (optional): Page size (default: 20)

**Response:**
```json
{
  "success": true,
  "data": {
    "content": [
      {
        "id": 456,
        "jurisdictionId": 1,
        "jurisdictionName": "Ethiopia",
        "questionId": 123,
        "questionText": "What does a red octagonal sign mean?",
        "userId": "uuid-here",
        "issueType": "INCORRECT_ANSWER",
        "description": "According to the traffic law section 5.2...",
        "status": "RESOLVED",
        "adminResponse": "Thank you for reporting. We have corrected the answer.",
        "resolvedBy": "admin-uuid",
        "resolvedAt": "2026-03-08T10:00:00Z",
        "createdAt": "2026-03-07T18:00:00Z",
        "updatedAt": "2026-03-08T10:00:00Z"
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

**Each Issue Card Shows:**
- Question text (truncated to 100 chars)
- Issue type badge
- Status badge with color:
  - **NEW**: Blue
  - **IN_PROGRESS**: Yellow
  - **RESOLVED**: Green
  - **CLOSED**: Gray
- Created date
- Click to view full details

**Filter Options:**
- All Issues
- NEW
- IN_PROGRESS
- RESOLVED
- CLOSED

---

## 5. Issue Detail View

### Display Information

**Question Information:**
- Question ID
- Question text (full)
- Jurisdiction name

**Issue Information:**
- Issue type
- Description (full text)
- Status
- Created date
- Updated date

**Admin Response (if available):**
- Admin response text
- Resolved by (admin name if available)
- Resolved date

### API Endpoint

```http
GET /api/v1/report-issues/{id}
Authorization: Bearer {token}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 456,
    "jurisdictionId": 1,
    "jurisdictionName": "Ethiopia",
    "questionId": 123,
    "questionText": "What does a red octagonal sign mean?",
    "userId": "uuid-here",
    "issueType": "INCORRECT_ANSWER",
    "description": "According to the traffic law section 5.2, answer B is the correct answer, not C. The current answer marked as correct is C, but according to Article 5.2 of the traffic regulations, answer B should be the correct one.",
    "status": "RESOLVED",
    "adminResponse": "Thank you for reporting this issue. We have reviewed the question and corrected the answer. The correct answer is now B as per Article 5.2.",
    "resolvedBy": "admin-uuid",
    "resolvedAt": "2026-03-08T10:00:00Z",
    "createdAt": "2026-03-07T18:00:00Z",
    "updatedAt": "2026-03-08T10:00:00Z"
  }
}
```

### Layout

**Card/Panel Structure:**

```
┌─────────────────────────────────────────┐
│ Issue #456                              │
│ Status: [RESOLVED]                      │
│                                         │
│ Question Information                    │
│ ─────────────────────                   │
│ ID: 123                                 │
│ Jurisdiction: Ethiopia                  │
│ Question: What does a red octagonal...  │
│                                         │
│ Issue Details                           │
│ ─────────────────────                   │
│ Type: INCORRECT_ANSWER                  │
│ Description: According to the traffic...│
│                                         │
│ Admin Response                          │
│ ─────────────────────                   │
│ Thank you for reporting this issue...   │
│ Resolved by: Admin Name                 │
│ Resolved on: March 8, 2026 10:00 AM    │
│                                         │
│ Created: March 7, 2026 6:00 PM         │
│ Updated: March 8, 2026 10:00 AM        │
└─────────────────────────────────────────┘
```

---

## 6. Status Definitions

- **NEW**: Issue just reported, not yet reviewed
- **IN_PROGRESS**: Admin is reviewing/working on the issue
- **RESOLVED**: Issue has been fixed, admin provided response
- **CLOSED**: Issue is closed (may or may not be fixed)

---

## 7. Issue Types Reference

```typescript
enum ReportIssueType {
  INCORRECT_ANSWER = "INCORRECT_ANSWER",
  INCORRECT_QUESTION = "INCORRECT_QUESTION",
  TRANSLATION_ERROR = "TRANSLATION_ERROR",
  IMAGE_VIDEO_ISSUE = "IMAGE_VIDEO_ISSUE",
  EXPLANATION_ERROR = "EXPLANATION_ERROR",
  OTHER = "OTHER"
}
```

---

## 8. Error Handling

**Standard Error Response:**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [
      {
        "field": "description",
        "message": "Description is required"
      }
    ]
  }
}
```

**Common Error Codes:**
- `VALIDATION_ERROR`: Invalid input data
- `NOT_FOUND`: Issue or question not found
- `UNAUTHORIZED`: User not authenticated
- `FORBIDDEN`: User not authorized to view this issue

---

## 9. UI/UX Guidelines

### Modal Design
- Use overlay with backdrop
- Center modal on screen
- Make it responsive for mobile
- Close on backdrop click or ESC key
- Show loading state during submission

### Status Colors
- **NEW**: Blue (#3B82F6)
- **IN_PROGRESS**: Yellow (#F59E0B)
- **RESOLVED**: Green (#10B981)
- **CLOSED**: Gray (#6B7280)

### Issue Type Badges
- Use different colors for each type
- Make them easily distinguishable
- Show icon if possible

### Empty State
When user has no reported issues:
```
┌─────────────────────────────────────┐
│         📝                          │
│   No Issues Reported Yet            │
│                                     │
│   Found a problem with a question?  │
│   Click "Report Issue" during       │
│   practice to let us know.          │
└─────────────────────────────────────┘
```

### Loading States
- Show skeleton loaders while fetching issues
- Show spinner in modal during submission
- Disable submit button while processing

### Notifications
- Success: Green toast notification
- Error: Red toast notification
- Auto-dismiss after 5 seconds

---

## 10. Email Notifications

Users receive email notifications when:
1. Issue is successfully submitted (confirmation)
2. Admin responds to the issue
3. Issue status changes to RESOLVED or CLOSED

**Note:** Email templates are handled by backend.

---

## 11. Accessibility

- Modal should be keyboard accessible (Tab, ESC)
- Form fields should have proper labels
- Error messages should be announced to screen readers
- Status badges should have aria-labels
- Focus management when opening/closing modal

---

## 12. Mobile Considerations

- Modal should be full-screen on mobile
- Form fields should be touch-friendly
- Textarea should expand appropriately
- Status badges should be readable on small screens
- List cards should stack vertically
