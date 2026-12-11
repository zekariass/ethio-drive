# Admin Report Issue Management - Implementation Guide

## Overview
This document provides implementation instructions for the admin backoffice feature to manage report issues submitted by users about questions.

---

## 1. Location & Navigation

### Route
`/backoffice/report-issues`

### Access Control
- Only accessible to users with ADMIN role
- Redirect to login if not authenticated
- Show 403 error if authenticated but not admin

---

## 2. Report Issues List

### API Integration

**Endpoint:**
```http
GET /api/v1/admin/report-issues?status=NEW&page=0&size=20
Authorization: Bearer {admin-token}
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
        "description": "According to the traffic law section 5.2, answer B is the correct answer, not C.",
        "status": "NEW",
        "adminResponse": null,
        "resolvedBy": null,
        "resolvedAt": null,
        "createdAt": "2026-03-07T18:00:00Z",
        "updatedAt": "2026-03-07T18:00:00Z"
      },
      {
        "id": 457,
        "jurisdictionId": 1,
        "jurisdictionName": "Ethiopia",
        "questionId": 124,
        "questionText": "What is the speed limit in residential areas?",
        "userId": "uuid-here-2",
        "issueType": "TRANSLATION_ERROR",
        "description": "The Amharic translation is incorrect. It says 40 km/h but should be 30 km/h.",
        "status": "IN_PROGRESS",
        "adminResponse": null,
        "resolvedBy": null,
        "resolvedAt": null,
        "createdAt": "2026-03-06T15:00:00Z",
        "updatedAt": "2026-03-07T10:00:00Z"
      }
    ],
    "page": {
      "number": 0,
      "size": 20,
      "totalElements": 67,
      "totalPages": 4
    }
  }
}
```

---

## 3. List Display Layout

### Page Header
```
┌─────────────────────────────────────────────────────────┐
│  Report Issues                       [Filter: All ▼]    │
│  Manage user-reported question issues                   │
└─────────────────────────────────────────────────────────┘
```

### Filter Options
- **All** (no status filter)
- **NEW** (new reports)
- **IN_PROGRESS** (being reviewed)
- **RESOLVED** (fixed with response)
- **CLOSED** (closed without fix)

### Additional Filters
- **Issue Type**: All, INCORRECT_ANSWER, INCORRECT_QUESTION, TRANSLATION_ERROR, IMAGE_VIDEO_ISSUE, EXPLANATION_ERROR, OTHER
- **Jurisdiction**: Filter by jurisdiction
- **Date Range**: Last 7 days, Last 30 days, Custom range

### Table/List View

**Columns:**
1. **ID** - Report ID
2. **Question** - Question text (truncated) + Question ID
3. **Issue Type** - Badge with issue type
4. **Status** - Status badge
5. **Description** - Preview of issue description
6. **Date** - Created date
7. **Actions** - View button

**Example Row:**
```
┌─────┬──────────────────────┬─────────────────┬────────────┬──────────────┬────────────┬─────────┐
│ 456 │ What does a red...   │ INCORRECT_      │ NEW        │ According to │ 2h ago     │ [View]  │
│     │ (Q#123)              │ ANSWER          │            │ traffic law..│            │         │
├─────┼──────────────────────┼─────────────────┼────────────┼──────────────┼────────────┼─────────┤
│ 457 │ What is the speed... │ TRANSLATION_    │ IN_PROGRESS│ The Amharic  │ 1d ago     │ [View]  │
│     │ (Q#124)              │ ERROR           │            │ translation..│            │         │
└─────┴──────────────────────┴─────────────────┴────────────┴──────────────┴────────────┴─────────┘
```

### Status Color Coding
- **NEW**: Blue (#3B82F6)
- **IN_PROGRESS**: Yellow (#F59E0B)
- **RESOLVED**: Green (#10B981)
- **CLOSED**: Gray (#6B7280)

### Issue Type Badges
- **INCORRECT_ANSWER**: Red
- **INCORRECT_QUESTION**: Orange
- **TRANSLATION_ERROR**: Purple
- **IMAGE_VIDEO_ISSUE**: Blue
- **EXPLANATION_ERROR**: Pink
- **OTHER**: Gray

---

## 4. Report Detail View

### Route
`/backoffice/report-issues/{id}`

### API Integration

**Endpoint:**
```http
GET /api/v1/admin/report-issues/{id}
Authorization: Bearer {admin-token}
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
    "status": "NEW",
    "adminResponse": null,
    "resolvedBy": null,
    "resolvedAt": null,
    "createdAt": "2026-03-07T18:00:00Z",
    "updatedAt": "2026-03-07T18:00:00Z"
  }
}
```

### Layout

```
┌─────────────────────────────────────────────────────────────┐
│  ← Back to List                                             │
├─────────────────────────────────────────────────────────────┤
│  Report #456                         Status: [NEW]          │
│  Issue Type: [INCORRECT_ANSWER]                             │
│  Created: March 7, 2026 6:00 PM                            │
│  Updated: March 7, 2026 6:00 PM                            │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  Question Information                                       │
│  ─────────────────────────────────────────────────────────  │
│                                                             │
│  Question ID: 123                                           │
│  Jurisdiction: Ethiopia                                     │
│                                                             │
│  Question Text:                                             │
│  What does a red octagonal sign mean?                       │
│                                                             │
│  [View Question in System] (link to question edit page)     │
│                                                             │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  Issue Details                                              │
│  ─────────────────────────────────────────────────────────  │
│                                                             │
│  Reported by: User Name (user@email.com)                    │
│  User ID: uuid-here                                         │
│                                                             │
│  Description:                                               │
│  According to the traffic law section 5.2, answer B is     │
│  the correct answer, not C. The current answer marked as   │
│  correct is C, but according to Article 5.2 of the traffic │
│  regulations, answer B should be the correct one.          │
│                                                             │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  Admin Response                                             │
│  ─────────────────────────────────────────────────────────  │
│                                                             │
│  Response: [Textarea - Required]                            │
│                                                             │
│  Status: [Dropdown: NEW/IN_PROGRESS/RESOLVED/CLOSED]       │
│                                                             │
│  [Cancel]                                    [Send Reply]   │
│                                                             │
├─────────────────────────────────────────────────────────────┤
│  Previous Responses (if any)                                │
│  ─────────────────────────────────────────────────────────  │
│                                                             │
│  Admin Name - March 8, 2026 10:00 AM                       │
│  Thank you for reporting. We have reviewed and corrected.   │
│  Status changed to: RESOLVED                                │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## 5. View Question in Context

### Quick View Panel (Optional)

Display question details inline:
- Question text
- All answer options
- Correct answer marked
- Explanation
- Images/videos (if any)
- Translations (Amharic, Tigrinya)

**Implementation:**
- Fetch question details from question API
- Display in expandable panel
- Allow admin to see what user is reporting about

---

## 6. Reply to Report

### Reply Form

**Fields:**
```
Admin Response: [Textarea - Required, max 2000 chars]
Status: [Dropdown - Required]
  Options:
  - IN_PROGRESS
  - RESOLVED
  - CLOSED
```

**Buttons:**
- Cancel (clear form)
- Send Reply (submit)

### API Integration

**Endpoint:**
```http
POST /api/v1/admin/report-issues/{id}/reply
Authorization: Bearer {admin-token}
Content-Type: application/json
```

**Request Body:**
```json
{
  "adminResponse": "Thank you for reporting this issue. We have reviewed the question and corrected the answer. The correct answer is now B as per Article 5.2.",
  "status": "RESOLVED"
}
```

**Success Response:**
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
    "status": "RESOLVED",
    "adminResponse": "Thank you for reporting this issue. We have reviewed the question and corrected the answer. The correct answer is now B as per Article 5.2.",
    "resolvedBy": "admin-uuid",
    "resolvedAt": "2026-03-08T10:00:00Z",
    "createdAt": "2026-03-07T18:00:00Z",
    "updatedAt": "2026-03-08T10:00:00Z"
  }
}
```

### Success Handling
- Clear reply form
- Show success toast: "Reply sent successfully"
- Update status badge
- Show admin response in UI
- Email notification sent to user (handled by backend)

---

## 7. Update Report Status Only

### Status Update (Without Response)

**Endpoint:**
```http
PATCH /api/v1/admin/report-issues/{id}/status
Authorization: Bearer {admin-token}
Content-Type: application/json
```

**Request Body:**
```json
{
  "status": "IN_PROGRESS"
}
```

**Use Case:**
- Mark as IN_PROGRESS when starting to review
- Mark as CLOSED without providing response
- Change status without adding new response

---

## 8. Issue Type Descriptions

Display these to help admin understand the issue:

- **INCORRECT_ANSWER**: The correct answer marked is wrong
- **INCORRECT_QUESTION**: The question text has errors
- **TRANSLATION_ERROR**: Translation is incorrect or unclear
- **IMAGE_VIDEO_ISSUE**: Image or video is missing, broken, or wrong
- **EXPLANATION_ERROR**: The explanation provided is incorrect
- **OTHER**: Other issues not listed above

---

## 9. Search & Filter

### Search Bar
- Search by report ID
- Search by question ID
- Search by question text
- Search by description

### Advanced Filter Panel
```
┌─────────────────────────────────────┐
│ Filters                             │
│ ─────────────────────────────────── │
│                                     │
│ Status: [All ▼]                     │
│ Issue Type: [All ▼]                 │
│ Jurisdiction: [All ▼]               │
│ Date Range: [Last 7 days ▼]        │
│                                     │
│ [Clear Filters] [Apply]             │
└─────────────────────────────────────┘
```

---

## 10. Bulk Actions (Optional)

### Selection
- Checkbox for each report
- Select all checkbox in header

### Bulk Actions
- Mark as IN_PROGRESS
- Mark as CLOSED
- Export selected (CSV/Excel)

---

## 11. Statistics Dashboard (Optional)

### Metrics Cards
```
┌──────────────┬──────────────┬──────────────┬──────────────┐
│ Total        │ New          │ In Progress  │ Resolved     │
│ 234          │ 45           │ 67           │ 122          │
└──────────────┴──────────────┴──────────────┴──────────────┘
```

### Charts
- Reports over time (line chart)
- Status distribution (pie chart)
- Issue type distribution (bar chart)
- Top reported questions (table)

---

## 12. Integration with Question Management

### Quick Actions
- **View Question**: Link to question detail page
- **Edit Question**: Link to question edit page
- **View All Reports for Question**: Filter by question ID

### Workflow
1. Admin views report
2. Clicks "View Question in System"
3. Opens question in new tab/modal
4. Reviews and fixes question
5. Returns to report
6. Sends response to user
7. Marks as RESOLVED

---

## 13. Email Notifications

**Backend automatically sends emails when:**
1. Admin replies to report
2. Status changes to RESOLVED or CLOSED

**Email includes:**
- Report ID
- Question text
- Admin's response
- Link to view report in profile

---

## 14. Response Templates (Optional)

### Pre-defined Templates
```
┌─────────────────────────────────────┐
│ Quick Response Templates            │
│ ─────────────────────────────────── │
│                                     │
│ • Thank you, we've fixed it         │
│ • Under review                      │
│ • Cannot reproduce issue            │
│ • Working as intended               │
│ • Will fix in next update           │
│                                     │
│ [Insert Template ▼]                 │
└─────────────────────────────────────┘
```

**Templates:**

1. **Fixed:**
   ```
   Thank you for reporting this issue. We have reviewed and corrected the question. The changes are now live.
   ```

2. **Under Review:**
   ```
   Thank you for your report. We are currently reviewing this issue and will update you once we have more information.
   ```

3. **Cannot Reproduce:**
   ```
   Thank you for reporting. We have reviewed the question but could not reproduce the issue you described. Could you provide more details?
   ```

4. **Working as Intended:**
   ```
   Thank you for your feedback. After review, we've determined that the question is correct as per the official regulations.
   ```

5. **Future Update:**
   ```
   Thank you for reporting. We acknowledge this issue and will address it in a future content update.
   ```

---

## 15. Error Handling

**Standard Error Response:**
```json
{
  "success": false,
  "error": {
    "code": "NOT_FOUND",
    "message": "Report issue not found"
  }
}
```

**Common Error Codes:**
- `NOT_FOUND`: Report not found
- `UNAUTHORIZED`: Not authenticated
- `FORBIDDEN`: Not admin
- `VALIDATION_ERROR`: Invalid input

---

## 16. UI/UX Guidelines

### Loading States
- Skeleton loaders for list
- Spinner for report detail
- Loading button state during submission

### Empty States
```
┌─────────────────────────────────────┐
│         📝                          │
│   No Report Issues                  │
│                                     │
│   User-reported issues will         │
│   appear here.                      │
└─────────────────────────────────────┘
```

### Confirmation Dialogs
- Confirm before marking as CLOSED without response
- Confirm bulk actions

### Keyboard Shortcuts
- `P` - Mark as in progress
- `R` - Mark as resolved
- `C` - Close report
- `/` - Focus search
- `Esc` - Close modals

---

## 17. Mobile Responsiveness

- Stack columns vertically on mobile
- Collapsible filters
- Bottom sheet for reply form
- Swipe actions for quick status change
- Touch-friendly buttons

---

## 18. Accessibility

- Keyboard navigation
- Screen reader support
- ARIA labels
- Focus management
- Color contrast compliance
- Alt text for icons

---

## 19. Performance Optimization

- Pagination for large lists
- Debounced search
- Optimistic UI updates
- Cache report list
- Lazy load report details

---

## 20. Permissions

**Admin can:**
- View all report issues
- Reply to reports
- Update status
- Close reports
- Search and filter
- View question details

**Admin cannot:**
- Delete reports
- Edit user descriptions
- Impersonate users

---

## 21. Reporting & Analytics

### Export Options
- Export to CSV
- Export to Excel
- Export to PDF (report summary)

### Report Metrics
- Average resolution time
- Reports by issue type
- Reports by jurisdiction
- Most reported questions
- Admin response rate

---

## 22. Priority Levels (Optional Enhancement)

Add priority field to help admins triage:
- **HIGH**: Critical issues affecting many users
- **MEDIUM**: Important but not urgent
- **LOW**: Minor issues or suggestions

**Visual Indicators:**
- High: Red flag icon
- Medium: Yellow flag icon
- Low: Gray flag icon
