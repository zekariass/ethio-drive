# Frontend Implementation Guide

This document provides detailed instructions for implementing the frontend features for Traffic Signs, Report Issue, and Contact Message functionality.

**IMPORTANT NOTES:**
- All endpoints have been verified against the actual backend implementation
- Traffic Signs backend is NOT yet implemented - endpoints are placeholders for future implementation
- Report Issue endpoints use `/api/v1/report-issues` (not `/reports`)
- Contact endpoints use `/api/v1/contact` for users and `/api/v1/guest/contact` for guests
- Admin endpoints use `/api/v1/admin/report-issues` and `/api/v1/admin/contact`

---

## Table of Contents
1. [Traffic Signs (Public)](#1-traffic-signs-public)
2. [Report Issue (Public)](#2-report-issue-public)
3. [Contact Message (Public - Guest & Logged-in Users)](#3-contact-message-public)
4. [Admin Backoffice Features](#4-admin-backoffice-features)

---

## 1. Traffic Signs (Public)

**⚠️ BACKEND NOT YET IMPLEMENTED**
The endpoints below are placeholders. Backend implementation is required before frontend development.

### Location
- Add to main navigation sidebar

### UI Flow

#### Step 1: Traffic Sign Categories List
**Location:** Side navigation menu  
**Menu Item:** "Traffic Signs"

**On Click:**
- Fetch all traffic sign categories for the current jurisdiction
- Display categories as a list/grid

**API Endpoint:**
```http
GET /api/v1/traffic-sign-categories?page=0&size=20
```

**Response:**
```json
{
  "success": true,
  "data": {
    "content": [
      {
        "id": 1,
        "name": "Warning Signs",
        "description": "Signs that warn drivers of potential hazards",
        "translations": {
          "am": {
            "name": "የማስጠንቀቂያ ምልክቶች",
            "description": "ስለሚመጡ አደጋዎች የሚያስጠነቅቁ ምልክቶች"
          },
          "ti": {
            "name": "መጠንቀቒ ምልክታት",
            "description": "ብዛዕባ ዝመጹ ሓደጋታት ዘጠንቅቑ ምልክታት"
          }
        },
        "isActive": true,
        "createdAt": "2026-03-01T10:00:00Z"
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

#### Step 2: Traffic Signs in Category
**On Click of Category:**
- Fetch all traffic signs for the selected category
- Display first traffic sign

**API Endpoint:**
```http
GET /api/v1/traffic-signs/category/{categoryId}?page=0&size=100
```

**Response:**
```json
{
  "success": true,
  "data": {
    "content": [
      {
        "id": 1,
        "categoryId": 1,
        "description": "Stop sign - drivers must come to a complete stop",
        "translations": {
          "am": {
            "description": "የማቆሚያ ምልክት - ሹፌሮች ሙሉ በሙሉ ማቆም አለባቸው"
          },
          "ti": {
            "description": "መደምሰሲ ምልክት - ሹፌራት ምሉእ ብምሉእ ክደምሱ ኣለዎም"
          }
        },
        "signAsset": {
          "url": "traffic-signs/stop-sign.png",
          "type": "image",
          "contentType": "image/png",
          "size": 45678,
          "filename": "stop-sign.png",
          "uploadedAt": "2026-03-01T10:00:00Z"
        },
        "additionalAssets": [
          {
            "url": "traffic-signs/stop-sign-detail.mp4",
            "type": "video",
            "contentType": "video/mp4",
            "size": 1234567,
            "filename": "stop-sign-detail.mp4",
            "order": 1,
            "caption": "How to approach a stop sign",
            "uploadedAt": "2026-03-01T10:00:00Z"
          }
        ],
        "realLifeAssets": [
          {
            "url": "traffic-signs/stop-sign-real-1.jpg",
            "type": "image",
            "contentType": "image/jpeg",
            "size": 234567,
            "filename": "stop-sign-real-1.jpg",
            "order": 1,
            "caption": "Stop sign in Addis Ababa",
            "uploadedAt": "2026-03-01T10:00:00Z"
          }
        ]
      }
    ],
    "page": {
      "number": 0,
      "size": 100,
      "totalElements": 15,
      "totalPages": 1
    }
  }
}
```

### UI Components

#### Language Selector
**Location:** Top of the page  
**Implementation:** Similar to `/revision/practice`

**Languages:**
- Original (default - shows `description` field)
- Amharic (shows `translations.am.description`)
- Tigrinya (shows `translations.ti.description`)

#### Main Asset Display
**Location:** Top section below language selector

**Display:**
- If `signAsset.type === "image"`: Display image
- If `signAsset.type === "video"`: Display video player

#### Tabs Section
**Location:** Below main asset

**Tabs:**
1. **[Explanation]** (Default active)
   - Display the description text (in selected language)
   
2. **[Real Life]**
   - Display all assets from `realLifeAssets` array
   - Show images/videos in a gallery/carousel
   - Display `caption` if available
   
3. **[More]**
   - Display all assets from `additionalAssets` array
   - Show images/videos in a gallery/carousel
   - Display `caption` if available

#### Navigation Buttons
**Location:** Bottom of the page

**Buttons:**
- **Previous** (left) - Navigate to previous traffic sign in the list
- **Next** (right) - Navigate to next traffic sign in the list

**Behavior:**
- Disable "Previous" on first sign
- Disable "Next" on last sign
- Maintain selected language when navigating

---

## 2. Report Issue (Public)

### Location
- Under each question in `/revision/practice`

### UI Implementation

#### Report Issue Button
**Location:** Next to "Show Explanation" and "Show Tips" buttons

**Button Label:** "Report Issue"

**On Click:**
- Open a modal dialog

#### Report Issue Modal

**Form Fields:**
```
Issue Type: [Dropdown - Required]
  Options:
  - INCORRECT_ANSWER
  - UNCLEAR_QUESTION
  - TRANSLATION_ERROR
  - TECHNICAL_ERROR
  - OTHER
Description: [Textarea - Required, max 2000 chars]
```

**Buttons:**
- Cancel (close modal)
- Submit Report

**API Endpoint:**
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

**Response (Success):**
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

**On Success:**
- Close modal
- Show success toast: "Issue reported successfully. We'll review it soon."

**On Error:**
- Show error message in modal
- Keep modal open

### User's Report Issues List

**Location:** `/profile` page - Add new section

**Section Title:** "My Reported Issues"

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
        "questionId": 123,
        "issueType": "INCORRECT_ANSWER",
        "title": "Answer B should be correct",
        "description": "According to the traffic law section 5.2...",
        "status": "IN_PROGRESS",
        "adminResponse": "Thank you for reporting. We're reviewing this issue.",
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

**Display:**
- List of reported issues with status badges
- Click on issue to view details
- Show admin response if available
- Status color coding:
  - NEW: Blue
  - IN_PROGRESS: Yellow
  - RESOLVED: Green
  - CLOSED: Gray

---

## 3. Contact Message (Public)

### 3.1 Guest Users (Not Logged In)

#### Location
**Landing Page (`/`):**
- Add "Contact Us" in top navigation (desktop only)
- Add "Contact Us" in footer navigation (all screen sizes)

#### Contact Form Page

**Route:** `/contact` (public, no auth required)

**Form Fields:**
```
Your Name: [Text Input - Required, max 255 chars]
Your Email: [Email Input - Required, valid email, max 255 chars]
Subject: [Text Input - Required, max 255 chars]
Message: [Textarea - Required, max 5000 chars]
```

**Buttons:**
- Cancel (back to home)
- Send Message

**API Endpoint:**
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

**Response (Success):**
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

**Success Page:**
- Display: "Message sent successfully!"
- Show reference number: "Your reference number is: **10000001**"
- Show message: "Please save this reference number to track your message."
- Show message: "We've sent a confirmation email to your email address."
- Button: "Back to Home"

**Error Page:**
- Display: "Failed to send message"
- Show error message
- Button: "Try Again" (back to form)
- Button: "Back to Home"

#### Track Guest Message

**Route:** `/contact/track` (public, no auth required)

**Form Fields:**
```
Reference Number: [Text Input - Required, 8 digits]
Your Email: [Email Input - Required]
```

**API Endpoint:**
```http
GET /api/v1/guest/contact/{reference}?guestEmail=john@example.com
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "guestEmail": "john@example.com",
    "guestName": "John Doe",
    "reference": "10000001",
    "status": "REPLIED",
    "subject": "Question about driving test",
    "messages": [
      {
        "id": 1,
        "senderType": "GUEST",
        "message": "I would like to know when the next available test date is...",
        "createdAt": "2026-03-07T18:00:00Z"
      },
      {
        "id": 2,
        "senderType": "ADMIN",
        "message": "Thank you for contacting us. The next available test date is March 15, 2026.",
        "createdAt": "2026-03-07T19:00:00Z"
      }
    ],
    "createdAt": "2026-03-07T18:00:00Z",
    "updatedAt": "2026-03-07T19:00:00Z"
  }
}
```

**Display:**
- Show conversation thread
- Show status badge
- Allow guest to reply if status is not CLOSED

#### Reply to Guest Thread

**API Endpoint:**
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

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 1,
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
      },
      {
        "id": 3,
        "threadId": 1,
        "senderType": "GUEST",
        "senderId": null,
        "message": "Thank you for the information!",
        "createdAt": "2026-03-07T20:00:00Z"
      }
    ],
    "createdAt": "2026-03-07T18:00:00Z",
    "updatedAt": "2026-03-07T20:00:00Z"
  }
}
```

### 3.2 Logged-In Users

#### Location
**File:** `components/layout/dashboard-shell.tsx`  
**Add Side Nav Item:** "Contact Us"

#### Contact Form Page (Logged-In)

**Route:** `/contact` (requires authentication)

**Form Fields:**
```
Subject: [Text Input - Required, max 255 chars]
Message: [Textarea - Required, max 5000 chars]
```

**Note:** User name and email are automatically retrieved from authenticated user

**API Endpoint:**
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

**Response (Success):**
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
- Redirect to messages list
- Show success toast: "Message sent successfully. Reference: 10000001"

#### Messages List (Profile Section)

**Location:** `/profile` page - Add "Messages" section

**Section Title:** "My Messages"

**API Endpoint:**
```http
GET /api/v1/contact?status=NEW&page=0&size=20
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
        "reference": "10000001",
        "status": "REPLIED",
        "subject": "Question about my test results",
        "messages": [
          {
            "id": 1,
            "senderType": "USER",
            "message": "I took the test yesterday...",
            "createdAt": "2026-03-07T18:00:00Z"
          },
          {
            "id": 2,
            "senderType": "ADMIN",
            "message": "Your results have been sent to your email.",
            "createdAt": "2026-03-07T19:00:00Z"
          }
        ],
        "createdAt": "2026-03-07T18:00:00Z",
        "updatedAt": "2026-03-07T19:00:00Z"
      }
    ],
    "page": {
      "number": 0,
      "size": 20,
      "totalElements": 3,
      "totalPages": 1
    }
  }
}
```

**Display:**
- List of message threads
- Show subject, status, reference number, last message preview
- Status badges with color coding
- Click on thread to view full conversation

#### View Message Thread

**API Endpoint:**
```http
GET /api/v1/contact/{id}
Authorization: Bearer {token}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "userId": "uuid-here",
    "reference": "10000001",
    "status": "REPLIED",
    "subject": "Question about my test results",
    "messages": [
      {
        "id": 1,
        "senderType": "USER",
        "message": "I took the test yesterday but haven't received my results yet...",
        "createdAt": "2026-03-07T18:00:00Z"
      },
      {
        "id": 2,
        "senderType": "ADMIN",
        "message": "Your results have been sent to your email. Please check your spam folder if you don't see it.",
        "createdAt": "2026-03-07T19:00:00Z"
      }
    ],
    "createdAt": "2026-03-07T18:00:00Z",
    "updatedAt": "2026-03-07T19:00:00Z"
  }
}
```

**Display:**
- Show full conversation thread
- Display sender type with different styling (USER vs ADMIN)
- Show timestamps
- Reply form at bottom (if status is not CLOSED)

#### Reply to Thread

**API Endpoint:**
```http
POST /api/v1/contact/{id}/reply
Authorization: Bearer {token}
Content-Type: application/json
```

**Request Body:**
```json
{
  "message": "Thank you! I found it in my spam folder."
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "userId": "uuid-here",
    "reference": "10000001",
    "status": "REPLIED",
    "subject": "Question about my test results",
    "messages": [
      {
        "id": 1,
        "senderType": "USER",
        "message": "I took the test yesterday...",
        "createdAt": "2026-03-07T18:00:00Z"
      },
      {
        "id": 2,
        "senderType": "ADMIN",
        "message": "Your results have been sent to your email...",
        "createdAt": "2026-03-07T19:00:00Z"
      },
      {
        "id": 3,
        "senderType": "USER",
        "message": "Thank you! I found it in my spam folder.",
        "createdAt": "2026-03-07T20:00:00Z"
      }
    ],
    "createdAt": "2026-03-07T18:00:00Z",
    "updatedAt": "2026-03-07T20:00:00Z"
  }
}
```

---

## 4. Admin Backoffice Features

### Location
All admin features should be in `/backoffice`

### 4.1 Traffic Signs Management

#### Traffic Sign Categories

**Route:** `/backoffice/traffic-signs/categories`

**List Categories:**
```http
GET /api/v1/admin/traffic-sign-categories?page=0&size=20
Authorization: Bearer {admin-token}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "content": [
      {
        "id": 1,
        "jurisdictionId": 1,
        "name": "Warning Signs",
        "description": "Signs that warn drivers",
        "translations": {
          "am": {
            "name": "የማስጠንቀቂያ ምልክቶች",
            "description": "የሚያስጠነቅቁ ምልክቶች"
          }
        },
        "isActive": true,
        "createdAt": "2026-03-01T10:00:00Z",
        "updatedAt": "2026-03-01T10:00:00Z"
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

**Create Category:**
```http
POST /api/v1/admin/traffic-sign-categories
Authorization: Bearer {admin-token}
Content-Type: application/json
```

**Request:**
```json
{
  "jurisdictionId": 1,
  "name": "Warning Signs",
  "description": "Signs that warn drivers of potential hazards",
  "translations": {
    "am": {
      "name": "የማስጠንቀቂያ ምልክቶች",
      "description": "ስለሚመጡ አደጋዎች የሚያስጠነቅቁ ምልክቶች"
    },
    "ti": {
      "name": "መጠንቀቒ ምልክታት",
      "description": "ብዛዕባ ዝመጹ ሓደጋታት ዘጠንቅቑ ምልክታት"
    }
  },
  "isActive": true
}
```

**Update Category:**
```http
PUT /api/v1/admin/traffic-sign-categories/{id}
Authorization: Bearer {admin-token}
Content-Type: application/json
```

**Delete Category:**
```http
DELETE /api/v1/admin/traffic-sign-categories/{id}
Authorization: Bearer {admin-token}
```

#### Traffic Signs

**Route:** `/backoffice/traffic-signs`

**List Signs:**
```http
GET /api/v1/admin/traffic-signs?page=0&size=20
Authorization: Bearer {admin-token}
```

**Create Sign:**
```http
POST /api/v1/admin/traffic-signs
Authorization: Bearer {admin-token}
Content-Type: multipart/form-data
```

**Request (multipart/form-data):**
```
Form Fields:
- categoryId: 1
- description: "Stop sign - drivers must come to a complete stop"
- translations: JSON string with translations
  {
    "am": {"description": "የማቆሚያ ምልክት - ሹፌሮች ሙሉ በሙሉ ማቆም አለባቸው"},
    "ti": {"description": "መደምሰሲ ምልክት - ሹፌራት ምሉእ ብምሉእ ክደምሱ ኣለዎም"}
  }
- isActive: true

File Fields:
- signAsset: [File] stop-sign.png (required, image only)
- additionalAssets[0].file: [File] stop-sign-detail.mp4 (optional, image/video)
- additionalAssets[0].caption: "How to approach a stop sign"
- additionalAssets[0].order: 1
- realLifeAssets[0].file: [File] stop-sign-real-1.jpg (optional, image only)
- realLifeAssets[0].caption: "Stop sign in Addis Ababa"
- realLifeAssets[0].order: 1
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "categoryId": 1,
    "description": "Stop sign - drivers must come to a complete stop",
    "translations": {...},
    "signAsset": {
      "url": "traffic-signs/stop-sign.png",
      "type": "image",
      "contentType": "image/png",
      "size": 45678,
      "filename": "stop-sign.png",
      "uploadedAt": "2026-03-01T10:00:00Z"
    },
    "additionalAssets": [...],
    "realLifeAssets": [...],
    "isActive": true,
    "createdAt": "2026-03-01T10:00:00Z",
    "updatedAt": "2026-03-01T10:00:00Z"
  }
}
```

**Notes:**
- Backend handles file upload to Cloudflare R2
- Backend validates file types (images: jpg, png, webp; videos: mp4, webm)
- Backend generates unique filenames and returns URLs
- Maximum file sizes should be validated by backend

**Update Sign:**
```http
PUT /api/v1/admin/traffic-signs/{id}
Authorization: Bearer {admin-token}
Content-Type: multipart/form-data
```

**Request (multipart/form-data):**
```
Same as Create Sign, but all fields are optional.
Only include files if replacing existing assets.
Backend will keep existing assets if not provided.
```

**Delete Sign:**
```http
DELETE /api/v1/admin/traffic-signs/{id}
Authorization: Bearer {admin-token}
```

### 4.2 Report Issues Management

**Route:** `/backoffice/reports`

**List All Reports:**
```http
GET /api/v1/admin/report-issues?status=NEW&page=0&size=20
Authorization: Bearer {admin-token}
```

**Query Parameters:**
- `status` (optional): NEW, IN_PROGRESS, RESOLVED, CLOSED
- `page`, `size`: Pagination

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
        "status": "NEW",
        "adminResponse": null,
        "resolvedBy": null,
        "resolvedAt": null,
        "createdAt": "2026-03-07T18:00:00Z",
        "updatedAt": "2026-03-07T18:00:00Z"
      }
    ],
    "page": {
      "number": 0,
      "size": 20,
      "totalElements": 25,
      "totalPages": 2
    }
  }
}
```

**View Report Details:**
```http
GET /api/v1/admin/report-issues/{id}
Authorization: Bearer {admin-token}
```

**Update Report Status:**
```http
PATCH /api/v1/admin/report-issues/{id}/status
Authorization: Bearer {admin-token}
Content-Type: application/json
```

**Request:**
```json
{
  "status": "IN_PROGRESS"
}
```

**Add Admin Response:**
```http
POST /api/v1/admin/report-issues/{id}/reply
Authorization: Bearer {admin-token}
Content-Type: application/json
```

**Request:**
```json
{
  "adminResponse": "Thank you for reporting this issue. We have reviewed the question and will update it accordingly.",
  "status": "IN_PROGRESS"
}
```

**UI Features:**
- Filter by status
- Search by question ID or user
- View question details inline
- Quick status update dropdown
- Response text area
- Email notification sent to user when response is added

### 4.3 Contact Messages Management

**Route:** `/backoffice/contact`

**List All Threads:**
```http
GET /api/v1/admin/contact?status=NEW&page=0&size=20
Authorization: Bearer {admin-token}
```

**Query Parameters:**
- `status` (optional): NEW, READ, REPLIED, CLOSED
- `page`, `size`: Pagination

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
        "status": "NEW",
        "subject": "Question about test",
        "messages": [
          {
            "id": 1,
            "senderType": "USER",
            "message": "When is the next test?",
            "createdAt": "2026-03-07T18:00:00Z"
          }
        ],
        "createdAt": "2026-03-07T18:00:00Z",
        "updatedAt": "2026-03-07T18:00:00Z"
      },
      {
        "id": 2,
        "userId": null,
        "guestEmail": "guest@example.com",
        "guestName": "Jane Doe",
        "reference": "10000002",
        "status": "NEW",
        "subject": "Registration question",
        "messages": [
          {
            "id": 2,
            "senderType": "GUEST",
            "message": "How do I register?",
            "createdAt": "2026-03-07T18:30:00Z"
          }
        ],
        "createdAt": "2026-03-07T18:30:00Z",
        "updatedAt": "2026-03-07T18:30:00Z"
      }
    ],
    "page": {
      "number": 0,
      "size": 20,
      "totalElements": 50,
      "totalPages": 3
    }
  }
}
```

**View Thread Details:**
```http
GET /api/v1/admin/contact/{id}
Authorization: Bearer {admin-token}
```

**Reply to Thread:**
```http
POST /api/v1/admin/contact/{id}/reply
Authorization: Bearer {admin-token}
Content-Type: application/json
```

**Request:**
```json
{
  "message": "The next test is scheduled for March 15, 2026. You can register through the website."
}
```

**Response:**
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
    "subject": "Question about test",
    "messages": [
      {
        "id": 1,
        "senderType": "USER",
        "message": "When is the next test?",
        "createdAt": "2026-03-07T18:00:00Z"
      },
      {
        "id": 2,
        "senderType": "ADMIN",
        "message": "The next test is scheduled for March 15, 2026...",
        "createdAt": "2026-03-07T19:00:00Z"
      }
    ],
    "createdAt": "2026-03-07T18:00:00Z",
    "updatedAt": "2026-03-07T19:00:00Z"
  }
}
```

**Update Thread Status:**
```http
PATCH /api/v1/admin/contact/{id}/status
Authorization: Bearer {admin-token}
Content-Type: application/json
```

**Request:**
```json
{
  "status": "CLOSED"
}
```

**UI Features:**
- List view showing all threads (both user and guest)
- Distinguish guest threads (show email icon or badge)
- Filter by status
- Search by reference, subject, or email
- Click thread to view full conversation
- Message composition area at bottom
- Status update dropdown
- Auto-update status to REPLIED when admin sends message
- Email notification sent to user/guest when admin replies

---

## Status Enums

### ContactMessageStatus
- `NEW` - New message, not yet read
- `READ` - Message has been read by admin
- `REPLIED` - Admin has replied
- `CLOSED` - Thread is closed, no more replies allowed

### ReportIssueStatus
- `NEW` - New report, not yet reviewed
- `IN_PROGRESS` - Admin is reviewing/working on it
- `RESOLVED` - Issue has been resolved
- `CLOSED` - Report is closed

### ReportIssueType
- `INCORRECT_ANSWER` - The correct answer is wrong
- `UNCLEAR_QUESTION` - Question is confusing or unclear
- `TRANSLATION_ERROR` - Translation is incorrect
- `TECHNICAL_ERROR` - Technical issue (image not loading, etc.)
- `OTHER` - Other issues

---

## Notes

1. **Authentication:**
   - Guest endpoints (`/api/v1/guest/*`) do not require authentication
   - User endpoints (`/api/v1/*`) require Bearer token
   - Admin endpoints (`/api/v1/admin/*`) require admin Bearer token

2. **Email Notifications:**
   - Users/guests receive email when:
     - They create a contact message (confirmation)
     - Admin replies to their message
   - Admins receive email when:
     - New report is submitted
     - New contact message is received
     - User/guest replies to a thread

3. **Asset Upload:**
   - Backend handles all file uploads to Cloudflare R2
   - Frontend sends files via multipart/form-data
   - Backend returns asset URLs as relative paths (e.g., `traffic-signs/stop-sign.png`)
   - Frontend should prepend the CDN base URL when displaying images

4. **Pagination:**
   - All list endpoints support pagination
   - Default page size is 20
   - Page numbers start at 0

5. **Error Handling:**
   - All endpoints return standard error format:
   ```json
   {
     "success": false,
     "error": {
       "message": "Error description",
       "code": "ERROR_CODE"
     }
   }
   ```
