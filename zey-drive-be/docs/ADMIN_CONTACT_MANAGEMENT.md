# Admin Contact Message Management - Implementation Guide

## Overview
This document provides implementation instructions for the admin backoffice feature to manage contact messages from both users and guests.

---

## 1. Location & Navigation

### Route
`/backoffice/contact-messages`

### Access Control
- Only accessible to users with ADMIN role
- Redirect to login if not authenticated
- Show 403 error if authenticated but not admin

---

## 2. Contact Messages List

### API Integration

**Endpoint:**
```http
GET /api/v1/admin/contact?status=NEW&page=0&size=20
Authorization: Bearer {admin-token}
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
        "userId": "user-uuid-here",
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
            "senderId": "user-uuid-here",
            "message": "I took the test yesterday but haven't received my results yet...",
            "createdAt": "2026-03-07T18:00:00Z"
          }
        ],
        "createdAt": "2026-03-07T18:00:00Z",
        "updatedAt": "2026-03-07T18:00:00Z"
      },
      {
        "id": 2,
        "userId": null,
        "guestEmail": "john@example.com",
        "guestName": "John Doe",
        "reference": "10000002",
        "status": "REPLIED",
        "subject": "Question about driving test",
        "messages": [
          {
            "id": 2,
            "threadId": 2,
            "senderType": "GUEST",
            "senderId": null,
            "message": "I would like to know when the next available test date is...",
            "createdAt": "2026-03-07T19:00:00Z"
          },
          {
            "id": 3,
            "threadId": 2,
            "senderType": "ADMIN",
            "senderId": "admin-uuid-here",
            "message": "The next available test date is March 15, 2026.",
            "createdAt": "2026-03-07T20:00:00Z"
          }
        ],
        "createdAt": "2026-03-07T19:00:00Z",
        "updatedAt": "2026-03-07T20:00:00Z"
      }
    ],
    "page": {
      "number": 0,
      "size": 20,
      "totalElements": 45,
      "totalPages": 3
    }
  }
}
```

---

## 3. List Display Layout

### Page Header
```
┌─────────────────────────────────────────────────────────┐
│  Contact Messages                    [Filter: All ▼]    │
│  Manage user and guest contact messages                 │
└─────────────────────────────────────────────────────────┘
```

### Filter Options
- **All** (no status filter)
- **NEW** (unread messages)
- **READ** (read but not replied)
- **REPLIED** (admin has replied)
- **CLOSED** (thread closed)

### Table/List View

**Columns:**
1. **Reference** - Thread reference number
2. **From** - User name/email or Guest name/email
3. **Type** - Badge: USER or GUEST
4. **Subject** - Thread subject (truncated)
5. **Status** - Status badge
6. **Last Message** - Preview of last message
7. **Date** - Created date
8. **Actions** - View button

**Example Row:**
```
┌──────────┬─────────────────┬───────┬──────────────┬────────┬──────────────┬────────────┬─────────┐
│ 10000001 │ John Doe        │ USER  │ Test results │ NEW    │ I took the...│ 2h ago     │ [View]  │
│          │ john@email.com  │       │              │        │              │            │         │
├──────────┼─────────────────┼───────┼──────────────┼────────┼──────────────┼────────────┼─────────┤
│ 10000002 │ Jane Smith      │ GUEST │ Driving test │ REPLIED│ Thank you... │ 1d ago     │ [View]  │
│          │ jane@email.com  │       │              │        │              │            │         │
└──────────┴─────────────────┴───────┴──────────────┴────────┴──────────────┴────────────┴─────────┘
```

### Status Color Coding
- **NEW**: Blue (#3B82F6)
- **READ**: Gray (#6B7280)
- **REPLIED**: Green (#10B981)
- **CLOSED**: Red (#EF4444)

### Type Badges
- **USER**: Blue badge
- **GUEST**: Purple badge

---

## 4. Thread Detail View

### Route
`/backoffice/contact-messages/{id}`

### API Integration

**Endpoint:**
```http
GET /api/v1/admin/contact/{id}
Authorization: Bearer {admin-token}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "userId": "user-uuid-here",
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
        "senderId": "user-uuid-here",
        "message": "I took the test yesterday but haven't received my results yet. Can you please check?",
        "createdAt": "2026-03-07T18:00:00Z"
      }
    ],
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
│  Thread #10000001                    Status: [NEW]          │
│  From: John Doe (john@email.com) [USER]                     │
│  Subject: Question about my test results                    │
│  Created: March 7, 2026 6:00 PM                            │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  Messages                                                   │
│  ─────────────────────────────────────────────────────────  │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ 👤 John Doe (User)                                  │   │
│  │ March 7, 2026 6:00 PM                               │   │
│  │                                                     │   │
│  │ I took the test yesterday but haven't received my  │   │
│  │ results yet. Can you please check?                 │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ 👨‍💼 Admin Name                                       │   │
│  │ March 7, 2026 7:00 PM                               │   │
│  │                                                     │   │
│  │ Your results have been sent to your email.         │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
├─────────────────────────────────────────────────────────────┤
│  Reply to Thread                                            │
│  ─────────────────────────────────────────────────────────  │
│                                                             │
│  Message: [Textarea - Required]                             │
│                                                             │
│  [Cancel]                                    [Send Reply]   │
│                                                             │
├─────────────────────────────────────────────────────────────┤
│  Actions                                                    │
│  ─────────────────────────────────────────────────────────  │
│                                                             │
│  Status: [Dropdown: NEW/READ/REPLIED/CLOSED]               │
│  [Update Status]                                            │
└─────────────────────────────────────────────────────────────┘
```

---

## 5. Message Display

### Message Bubble Design

**User/Guest Messages:**
- Align left
- Light background (#F3F4F6)
- Show sender name and type
- Show timestamp

**Admin Messages:**
- Align right
- Blue background (#DBEAFE)
- Show admin name
- Show timestamp

### Message Metadata
- Sender type icon (👤 for user, 🌐 for guest, 👨‍💼 for admin)
- Sender name
- Timestamp (relative: "2h ago" or absolute: "March 7, 2026 6:00 PM")

---

## 6. Reply to Thread

### Reply Form

**Field:**
```
Message: [Textarea - Required, max 5000 chars]
```

**Buttons:**
- Cancel (clear form)
- Send Reply (submit)

### API Integration

**Endpoint:**
```http
POST /api/v1/admin/contact/{id}/reply
Authorization: Bearer {admin-token}
Content-Type: application/json
```

**Request Body:**
```json
{
  "message": "Your results have been sent to your email address. Please check your inbox and spam folder."
}
```

**Success Response:**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "userId": "user-uuid-here",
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
        "senderId": "user-uuid-here",
        "message": "I took the test yesterday but haven't received my results yet...",
        "createdAt": "2026-03-07T18:00:00Z"
      },
      {
        "id": 2,
        "threadId": 1,
        "senderType": "ADMIN",
        "senderId": "admin-uuid-here",
        "message": "Your results have been sent to your email address...",
        "createdAt": "2026-03-07T19:00:00Z"
      }
    ],
    "createdAt": "2026-03-07T18:00:00Z",
    "updatedAt": "2026-03-07T19:00:00Z"
  }
}
```

### Success Handling
- Clear reply form
- Show success toast: "Reply sent successfully"
- Update message list with new message
- Status automatically changes to REPLIED
- Email notification sent to user/guest (handled by backend)

---

## 7. Update Thread Status

### Status Dropdown

**Options:**
- NEW
- READ
- REPLIED
- CLOSED

### API Integration

**Endpoint:**
```http
PATCH /api/v1/admin/contact/{id}/status
Authorization: Bearer {admin-token}
Content-Type: application/json
```

**Request Body:**
```json
{
  "status": "CLOSED"
}
```

**Success Response:**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "userId": "user-uuid-here",
    "guestEmail": null,
    "guestName": null,
    "reference": "10000001",
    "status": "CLOSED",
    "subject": "Question about my test results",
    "messages": [...],
    "createdAt": "2026-03-07T18:00:00Z",
    "updatedAt": "2026-03-07T20:00:00Z"
  }
}
```

### Success Handling
- Show success toast: "Status updated successfully"
- Update status badge in UI
- If status is CLOSED, disable reply form

---

## 8. Search & Filter

### Search Bar
- Search by reference number
- Search by user/guest name
- Search by email
- Search by subject

### Filter Panel
```
┌─────────────────────────────────────┐
│ Filters                             │
│ ─────────────────────────────────── │
│                                     │
│ Status: [All ▼]                     │
│ Type: [All ▼] (User/Guest)          │
│ Date Range: [Last 7 days ▼]        │
│                                     │
│ [Clear Filters] [Apply]             │
└─────────────────────────────────────┘
```

---

## 9. Bulk Actions (Optional)

### Selection
- Checkbox for each thread
- Select all checkbox in header

### Bulk Actions
- Mark as Read
- Mark as Closed
- Delete (with confirmation)

---

## 10. Statistics Dashboard (Optional)

### Metrics Cards
```
┌──────────────┬──────────────┬──────────────┬──────────────┐
│ Total        │ New          │ Replied      │ Closed       │
│ 145          │ 23           │ 98           │ 24           │
└──────────────┴──────────────┴──────────────┴──────────────┘
```

### Charts
- Messages over time (line chart)
- Status distribution (pie chart)
- User vs Guest messages (bar chart)

---

## 11. Email Notifications

**Backend automatically sends emails when:**
1. Admin replies to user/guest message
2. Admin changes status to CLOSED

**Email includes:**
- Thread reference number
- Subject
- Admin's message
- Link to track message (for guests)

---

## 12. Error Handling

**Standard Error Response:**
```json
{
  "success": false,
  "error": {
    "code": "NOT_FOUND",
    "message": "Contact thread not found"
  }
}
```

**Common Error Codes:**
- `NOT_FOUND`: Thread not found
- `UNAUTHORIZED`: Not authenticated
- `FORBIDDEN`: Not admin
- `VALIDATION_ERROR`: Invalid input

---

## 13. UI/UX Guidelines

### Loading States
- Skeleton loaders for list
- Spinner for thread detail
- Loading button state during submission

### Empty States
```
┌─────────────────────────────────────┐
│         📬                          │
│   No Contact Messages               │
│                                     │
│   Messages from users and guests    │
│   will appear here.                 │
└─────────────────────────────────────┘
```

### Confirmation Dialogs
- Confirm before closing thread
- Confirm before deleting thread
- Confirm bulk actions

### Keyboard Shortcuts
- `N` - Mark as new
- `R` - Mark as replied
- `C` - Close thread
- `/` - Focus search
- `Esc` - Close modals

---

## 14. Mobile Responsiveness

- Stack columns vertically on mobile
- Collapsible filters
- Bottom sheet for reply form
- Swipe actions for quick status change
- Touch-friendly buttons

---

## 15. Accessibility

- Keyboard navigation
- Screen reader support
- ARIA labels
- Focus management
- Color contrast compliance
- Alt text for icons

---

## 16. Performance Optimization

- Pagination for large lists
- Virtual scrolling for messages
- Debounced search
- Optimistic UI updates
- Cache thread list
- Lazy load thread details

---

## 17. Permissions

**Admin can:**
- View all contact messages
- Reply to messages
- Update status
- Close threads
- Search and filter

**Admin cannot:**
- Delete messages (only close threads)
- Edit user/guest messages
- Impersonate users
