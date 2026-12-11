# Tip Admin Management API Documentation

## Overview
This document describes the admin endpoints for managing tips associated with questions in the theory test application. Tips provide helpful hints and guidance to users when answering questions.

---

## Endpoints

### 1. Add Tip to Question

**Endpoint:** `POST /api/v1/admin/questions/{id}/tips`

**Description:** Creates a new tip and associates it with a specific question.

**Path Parameters:**
- `id` (Long) - Question ID

**Request Body:**
```json
{
  "tip": "string (required)",
  "translations": {
    "language_code": {
      "tip": "translated tip text"
    }
  }
}
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": null,
  "message": null
}
```

**Notes:**
- The tip text is required
- Translations are optional and support multiple languages
- The tip is automatically set to active upon creation

---

### 2. Update Tip

**Endpoint:** `PATCH /api/v1/admin/tips/{id}`

**Description:** Updates an existing tip's content and translations.

**Path Parameters:**
- `id` (Long) - Tip ID

**Request Body:**
```json
{
  "tip": "string (optional)",
  "translations": {
    "language_code": {
      "tip": "translated tip text"
    }
  }
}
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": null,
  "message": null
}
```

**Notes:**
- All fields are optional - only provided fields will be updated
- Partial updates are supported

---

### 3. Delete Tip

**Endpoint:** `DELETE /api/v1/admin/tips/{id}`

**Description:** Permanently deletes a tip from the system.

**Path Parameters:**
- `id` (Long) - Tip ID

**Response:** `200 OK`
```json
{
  "success": true,
  "data": null,
  "message": null
}
```

**Notes:**
- This is a hard delete operation (not soft delete)
- All associated assets will also be deleted from Cloudflare R2

---

### 4. Upload Single Asset to Tip

**Endpoint:** `POST /api/v1/admin/tips/{id}/asset`

**Description:** Uploads a single asset (image, video, or document) to a tip and stores it in Cloudflare R2.

**Content-Type:** `multipart/form-data`

**Path Parameters:**
- `id` (Long) - Tip ID

**Request Parameters:**
- `file` (MultipartFile, required) - The asset file to upload
- `assetType` (String, optional, default: "image") - Type of asset: `image`, `video`, `document`, `diagram`
- `alt` (String, optional) - Alternative text for accessibility
- `caption` (String, optional) - Caption text for the asset

**Response:** `200 OK`
```json
{
  "success": true,
  "data": null,
  "message": null
}
```

**Notes:**
- File is uploaded to R2 at path: `tips/{tipId}/{filename}`
- Asset metadata (URL, type, size, order, etc.) is stored in the database
- Upload happens BEFORE database transaction to ensure atomicity
- If upload fails, no database changes are made

---

### 5. Upload Multiple Assets to Tip

**Endpoint:** `POST /api/v1/admin/tips/{id}/assets`

**Description:** Uploads multiple assets to a tip in a single request with automatic rollback on failure.

**Content-Type:** `multipart/form-data`

**Path Parameters:**
- `id` (Long) - Tip ID

**Request Parameters:**
- `files` (List<MultipartFile>, required) - Array of asset files to upload
- `assetTypes` (List<String>, optional) - Array of asset types corresponding to each file
- `alts` (List<String>, optional) - Array of alt texts corresponding to each file
- `captions` (List<String>, optional) - Array of captions corresponding to each file

**Response:** `200 OK`
```json
{
  "success": true,
  "data": null,
  "message": null
}
```

**Notes:**
- All files are uploaded to R2 first before any database changes
- If any upload fails, all previously uploaded files are automatically cleaned up from R2
- Assets are ordered sequentially starting from the next available order number
- Supports mixing different asset types in a single request

---

### 6. Delete Asset from Tip

**Endpoint:** `DELETE /api/v1/admin/tips/{id}/assets`

**Description:** Deletes a specific asset from a tip by its URL.

**Path Parameters:**
- `id` (Long) - Tip ID

**Query Parameters:**
- `assetUrl` (String, required) - The URL/path of the asset to delete

**Response:** `200 OK`
```json
{
  "success": true,
  "data": null,
  "message": null
}
```

**Notes:**
- Deletes the asset from both Cloudflare R2 and the database
- Remaining assets are automatically reordered to maintain sequential order
- If the asset URL doesn't exist, a 404 error is returned

---

## Asset Storage Structure

### Database Storage (JSONB)
```json
{
  "assets": [
    {
      "url": "tips/123/image.jpg",
      "type": "image",
      "alt": "Helpful diagram",
      "caption": "This shows the correct approach",
      "order": 1,
      "size": 245678,
      "filename": "image.jpg",
      "contentType": "image/jpeg",
      "uploadedAt": "2026-03-16T03:30:00Z"
    }
  ]
}
```

### R2 Storage Path
- **Pattern:** `tips/{tipId}/{filename}`
- **Example:** `tips/123/diagram-1.png`

---

## Response Objects

### Tip Response (Public API)
```json
{
  "id": 123,
  "questionId": 456,
  "title": "Tip",
  "body": "Remember to check your mirrors before changing lanes",
  "translations": {
    "am": {
      "body": "ተሽከርካሪዎን ከመቀየርዎ በፊት መስተዋቶችዎን ያረጋግጡ"
    }
  },
  "assets": [
    {
      "url": "tips/123/mirror-check.jpg",
      "type": "image",
      "alt": "Mirror checking diagram",
      "caption": "Proper mirror checking sequence",
      "order": 1
    }
  ],
  "order": 1,
  "active": true,
  "createdAt": "2026-03-15T10:00:00Z"
}
```

### Tip Response (Admin API - QuestionDetailResponse)
```json
{
  "id": 123,
  "content": "Remember to check your mirrors before changing lanes",
  "translations": {
    "am": {
      "content": "ተሽከርካሪዎን ከመቀየርዎ በፊት መስተዋቶችዎን ያረጋግጡ"
    }
  },
  "assets": [
    {
      "url": "tips/123/mirror-check.jpg",
      "type": "image",
      "alt": "Mirror checking diagram",
      "caption": "Proper mirror checking sequence",
      "order": 1,
      "size": 245678,
      "filename": "mirror-check.jpg",
      "contentType": "image/jpeg",
      "uploadedAt": "2026-03-15T10:00:00Z"
    }
  ],
  "active": true
}
```

---

## Error Responses

### 404 Not Found
```json
{
  "success": false,
  "data": null,
  "message": "Tip not found with id: 123"
}
```

### 400 Bad Request
```json
{
  "success": false,
  "data": null,
  "message": "Tip text is required"
}
```

### 500 Internal Server Error
```json
{
  "success": false,
  "data": null,
  "message": "Failed to upload asset: Connection timeout"
}
```

---

## Security

All endpoints require:
- **Authentication:** Bearer token in Authorization header
- **Authorization:** `ROLE_ADMIN` role
- **Security Scheme:** `Bearer Authentication`

**Example Header:**
```
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

---

## Best Practices

1. **Asset Upload Order:**
   - Always upload assets AFTER creating the tip
   - Use batch upload for multiple assets to ensure atomicity

2. **Asset Management:**
   - Delete unused assets to save storage costs
   - Use descriptive alt text for accessibility
   - Keep file sizes reasonable (< 5MB recommended)

3. **Translations:**
   - Provide translations for all supported languages
   - Keep translation keys consistent with the main content

4. **Error Handling:**
   - Check response status codes
   - Implement retry logic for network failures
   - Handle partial upload failures gracefully

---
