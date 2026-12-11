# Admin API

Administrative endpoints. All require Bearer JWT with `ADMIN` role.

**Base Path:** `/api/v1/admin`

---

## Table of Contents

- [Countries](#admin---countries)
- [Jurisdictions](#admin---jurisdictions)
- [Jurisdiction Languages](#admin---jurisdiction-languages)
- [Languages](#admin---languages)
- [Categories](#admin---categories)
- [Questions](#admin---questions)
- [Explanations](#admin---explanations)
- [Licence Categories](#admin---licence-categories)
- [Mock Test Configs](#admin---mock-test-configs)
- [Mock Tests](#admin---mock-tests)
- [Traffic Sign Categories](#admin---traffic-sign-categories)
- [Traffic Signs](#admin---traffic-signs)
- [Users](#admin---users)
- [Entitlements](#admin---entitlements)
- [Subscription Packages](#admin---subscription-packages)
- [System Config](#admin---system-config)
- [Contact Threads](#admin---contact-threads)
- [Report Issues](#admin---report-issues)

---

## Admin - Countries

**Base Path:** `/api/v1/admin/countries`

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/` | Create country |
| GET | `/` | List all countries |
| PATCH | `/{id}` | Update country |
| DELETE | `/{id}` | Soft delete country |

### POST /admin/countries

**Request Body:** `CreateCountryRequest`

```json
{
  "code": "GB",
  "name": "Great Britain",
  "flagUrl": "https://example.com/flags/gb.svg",
  "mainLanguageCode": "en"
}
```

**Response:** `ApiResponse<CountryAdminResponse>` (HTTP 201)

### GET /admin/countries

List all countries including soft-deleted ones.

**Response:** `ApiResponse<List<CountryAdminResponse>>`

### PATCH /admin/countries/{id}

**Request Body:** `UpdateCountryRequest`

```json
{
  "name": "United Kingdom",
  "flagUrl": "https://example.com/flags/uk.svg"
}
```

**Response:** `ApiResponse<CountryAdminResponse>`

### DELETE /admin/countries/{id}

Soft delete (sets `deletedAt` timestamp).

**Response:** `ApiResponse<Void>`

---

## Admin - Jurisdictions

**Base Path:** `/api/v1/admin/jurisdictions`

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/` | Create jurisdiction |
| GET | `/` | List all jurisdictions |
| PATCH | `/{id}` | Update jurisdiction |
| DELETE | `/{id}` | Soft delete jurisdiction |

### POST /admin/jurisdictions

**Request Body:** `CreateJurisdictionRequest`

```json
{
  "countryId": 1,
  "code": "UK",
  "name": "United Kingdom"
}
```

**Response:** `ApiResponse<JurisdictionAdminResponse>` (HTTP 201)

### GET /admin/jurisdictions

**Query Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| countryId | Long | Filter by country (optional) |

**Response:** `ApiResponse<List<JurisdictionAdminResponse>>`

### PATCH /admin/jurisdictions/{id}

**Request Body:** `UpdateJurisdictionRequest`

**Response:** `ApiResponse<JurisdictionAdminResponse>`

### DELETE /admin/jurisdictions/{id}

Soft delete (deactivate).

**Response:** `ApiResponse<Void>`

---

## Admin - Jurisdiction Languages

**Base Path:** `/api/v1/admin/jurisdiction-languages`

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/` | Assign language to jurisdiction |
| GET | `/jurisdiction/{jurisdictionId}` | Get languages (paginated) |
| GET | `/jurisdiction/{jurisdictionId}/list` | Get languages (list) |
| GET | `/{id}` | Get by ID |
| PATCH | `/{id}` | Update |
| DELETE | `/{id}` | Remove language from jurisdiction |

### POST /admin/jurisdiction-languages

**Request Body:** `CreateJurisdictionLanguageRequest`

```json
{
  "jurisdictionId": 1,
  "languageId": 2,
  "isDefault": false
}
```

**Response:** `ApiResponse<JurisdictionLanguageResponse>` (HTTP 201)

### GET /admin/jurisdiction-languages/jurisdiction/{jurisdictionId}

**Query Parameters:**

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| page | int | `0` | Page number |
| size | int | `20` | Page size |

**Response:** `ApiResponse<PageResponse<JurisdictionLanguageResponse>>`

### GET /admin/jurisdiction-languages/jurisdiction/{jurisdictionId}/list

**Response:** `ApiResponse<List<JurisdictionLanguageResponse>>`

### PATCH /admin/jurisdiction-languages/{id}

**Request Body:** `UpdateJurisdictionLanguageRequest`

**Response:** `ApiResponse<JurisdictionLanguageResponse>`

### DELETE /admin/jurisdiction-languages/{id}

**Response:** `ApiResponse<Void>`

---

## Admin - Languages

**Base Path:** `/api/v1/admin/languages`

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/` | Create language |
| GET | `/` | Get all languages (paginated) |
| GET | `/list` | Get all languages (list) |
| GET | `/{id}` | Get language by ID |
| GET | `/code/{code}` | Get language by ISO code |
| PATCH | `/{id}` | Update language |
| DELETE | `/{id}` | Soft delete language |
| POST | `/{id}/restore` | Restore deleted language |
| DELETE | `/{id}/permanent` | Permanently delete language |

### POST /admin/languages

**Request Body:** `CreateLanguageRequest`

```json
{
  "code": "fr",
  "name": "French",
  "flagUrl": "https://example.com/flags/fr.svg"
}
```

**Response:** `LanguageResponse` (HTTP 201)

### GET /admin/languages

**Query Parameters:**

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| includeDeleted | Boolean | — | Include soft-deleted |
| page | int | `0` | Page number |
| size | int | `20` | Page size |
| sortBy | String | `name` | Sort field |
| sortDirection | String | `ASC` | Sort direction |

**Response:** `Page<LanguageResponse>`

### GET /admin/languages/list

**Query Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| includeDeleted | Boolean | Include soft-deleted |

**Response:** `List<LanguageResponse>`

### POST /admin/languages/{id}/restore

Restore a soft-deleted language.

**Response:** `LanguageResponse`

### DELETE /admin/languages/{id}/permanent

Permanently delete a language (cannot be restored).

**Response:** HTTP 204 No Content

---

## Admin - Categories

**Base Path:** `/api/v1/admin/categories`

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/` | Create category |
| GET | `/` | List all categories |
| PATCH | `/{id}` | Update category |
| DELETE | `/{id}` | Soft delete category |

### POST /admin/categories

**Request Body:** `CreateCategoryRequest`

```json
{
  "jurisdictionId": 1,
  "name": "Road Signs",
  "description": "Questions about road signs",
  "parentCategoryId": null
}
```

**Response:** `ApiResponse<CategoryAdminResponse>` (HTTP 201)

### GET /admin/categories

**Query Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| jurisdictionId | Long | Filter by jurisdiction (optional) |

**Response:** `ApiResponse<List<CategoryAdminResponse>>`

### PATCH /admin/categories/{id}

**Request Body:** `UpdateCategoryRequest`

**Response:** `ApiResponse<CategoryAdminResponse>`

### DELETE /admin/categories/{id}

Soft delete (sets `deletedAt` timestamp).

**Response:** `ApiResponse<Void>`

---

## Admin - Questions

**Base Path:** `/api/v1/admin`

### Question CRUD

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/questions` | Create question |
| GET | `/questions` | List questions with filters |
| GET | `/questions/search` | Search questions by text |
| GET | `/questions/{id}` | Get question details |
| PATCH | `/questions/{id}` | Update question |
| DELETE | `/questions/{id}` | Soft delete question |

### Option Management

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/questions/{id}/options` | Add option to question (multipart/JSON) |
| PATCH | `/options/{id}` | Update option (multipart/JSON) |
| DELETE | `/options/{id}` | Delete option |

### Tip Management

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/questions/{id}/tips` | Add tip to question |
| PATCH | `/tips/{id}` | Update tip |
| DELETE | `/tips/{id}` | Delete tip |

### Tip Asset Management

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/tips/{id}/asset` | Upload asset to tip (multipart) |
| POST | `/tips/{id}/assets` | Upload multiple assets to tip (multipart) |
| DELETE | `/tips/{id}/assets` | Delete asset from tip by URL |

### Question Media/Image Upload

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/questions/{id}/image` | Upload question image (multipart) |
| POST | `/questions/{id}/assets` | Upload multiple question assets (multipart) |
| DELETE | `/questions/{id}/assets` | Delete question asset by URL |
| DELETE | `/questions/{id}/image` | Delete question image by type |
| POST | `/options/{id}/image` | Upload option image (multipart) |
| DELETE | `/options/{id}/image` | Delete option image |

### POST /admin/questions

Create a new question with translations and assets. Use separate endpoints for options, explanations, and tips.

**Request Body:** `CreateQuestionRequest`

```json
{
  "categoryId": 1,
  "jurisdictionId": 1,
  "text": "What does this road sign mean?",
  "translations": { "fr": { "text": "Que signifie ce panneau?" } },
  "imageUrl": null
}
```

**Response:** `ApiResponse<QuestionAdminResponse>` (HTTP 201)

### GET /admin/questions

**Query Parameters:**

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| categoryId | Long | — | Filter by category |
| jurisdictionId | Long | — | Filter by jurisdiction |
| licenceCategoryId | Long | — | Filter by licence category |
| active | Boolean | — | Filter by active status |
| page | int | `0` | Page number |
| size | int | `20` | Page size |

**Response:** `ApiResponse<Page<QuestionAdminResponse>>`

### GET /admin/questions/search

**Query Parameters:**

| Param | Type | Required | Description |
|-------|------|----------|-------------|
| text | String | **Yes** | Search text |
| page | int | No | Page number (default `0`) |
| size | int | No | Page size (default `20`) |

**Response:** `ApiResponse<Page<QuestionAdminResponse>>`

### POST /admin/questions/{id}/options

Add a new option to an existing question. Accepts `multipart/form-data` or `application/json`.

**Form Fields (ModelAttribute):** `AddOptionRequest`

| Field | Type | Description |
|-------|------|-------------|
| text | String | Option text |
| isCorrect | Boolean | Whether this is the correct answer |
| image | MultipartFile | Option image (optional) |
| translations | Map | Translations (optional) |

**Response:** `ApiResponse<QuestionAdminResponse>` (HTTP 201)

### POST /admin/questions/{id}/image

Upload an image for a question. Accepts `multipart/form-data`.

**Form Parts:**

| Part | Type | Description |
|------|------|-------------|
| image | MultipartFile | Image file (JPG, PNG, GIF, WebP) |

**Query Parameters:**

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| imageType | String | `question_image` | `question_image`, `diagram`, `illustration` |

**Response:** `ApiResponse<QuestionAdminResponse>`

### POST /admin/questions/{id}/assets

Upload multiple assets. Accepts `multipart/form-data`.

**Form Parts:**

| Part | Type | Description |
|------|------|-------------|
| files | MultipartFile[] | Asset files |

**Query Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| assetTypes | String[] | `image`, `video`, `document`, `diagram`, `illustration` |
| alts | String[] | Alt texts |
| captions | String[] | Captions |

**Response:** `ApiResponse<QuestionAdminResponse>`

### DELETE /admin/questions/{id}/assets

Delete a specific asset by URL.

**Query Parameters:**

| Param | Type | Required | Description |
|-------|------|----------|-------------|
| assetUrl | String | **Yes** | Asset URL to delete |

**Response:** `ApiResponse<Void>`

---

## Admin - Explanations

**Base Path:** `/api/v1/admin/explanations`

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/` | Create explanation |
| GET | `/{id}` | Get explanation by ID |
| GET | `/question/{questionId}` | Get explanation by question ID |
| GET | `/` | List all explanations (paginated) |
| PATCH | `/{id}` | Update explanation |
| DELETE | `/{id}` | Soft delete explanation |
| POST | `/{id}/asset` | Upload asset (multipart) |
| POST | `/{id}/assets` | Upload multiple assets (multipart) |
| DELETE | `/{id}/assets` | Delete asset by URL |

### POST /admin/explanations

**Request Body:** `CreateExplanationRequest`

```json
{
  "questionId": 1,
  "text": "This sign means you must stop...",
  "translations": { "fr": { "text": "Ce panneau signifie..." } }
}
```

**Response:** `ApiResponse<ExplanationAdminResponse>` (HTTP 201)

### GET /admin/explanations

**Query Parameters:**

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| page | int | `0` | Page number |
| size | int | `20` | Page size |
| sortBy | String | `createdAt` | Sort field |
| sortDir | String | `desc` | Sort direction |

**Response:** `ApiResponse<Page<ExplanationAdminResponse>>`

### POST /admin/explanations/{id}/asset

Upload an asset to an explanation. Accepts `multipart/form-data`.

**Form Parts:**

| Part | Type | Description |
|------|------|-------------|
| file | MultipartFile | Asset file |

**Query Parameters:**

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| assetType | String | `image` | `image`, `video`, `document`, `diagram` |
| alt | String | — | Alt text |
| caption | String | — | Caption |

**Response:** `ApiResponse<ExplanationAdminResponse>`

### DELETE /admin/explanations/{id}/assets

**Query Parameters:**

| Param | Type | Required | Description |
|-------|------|----------|-------------|
| assetUrl | String | **Yes** | Asset URL to delete |

**Response:** `ApiResponse<Void>`

---

## Admin - Licence Categories

**Base Path:** `/api/v1/admin`

### CRUD

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/licence-categories` | Create licence category |
| GET | `/licence-categories` | List licence categories (paginated) |
| GET | `/licence-categories/{id}` | Get licence category details |
| PATCH | `/licence-categories/{id}` | Update licence category |
| DELETE | `/licence-categories/{id}` | Delete licence category |

### Question Assignment

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/licence-categories/assign-questions` | Assign questions to licence category |
| DELETE | `/licence-categories/{lcId}/questions` | Remove questions from licence category |
| GET | `/licence-categories/{lcId}/questions` | Get questions for licence category (paginated) |
| GET | `/questions/{qId}/licence-categories` | Get licence categories for a question |
| GET | `/licence-categories/questions/search` | Search questions for assignment |

### POST /admin/licence-categories

**Request Body:** `CreateLicenceCategoryRequest`

```json
{
  "jurisdictionId": 1,
  "code": "CAR",
  "name": "Car",
  "description": "Category B - Cars",
  "isDefault": true
}
```

**Response:** `ApiResponse<LicenceCategoryResponse>` (HTTP 201)

### GET /admin/licence-categories

**Query Parameters:**

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| jurisdictionId | Long | — | Filter by jurisdiction |
| page | int | `0` | Page number |
| size | int | `20` | Page size |

**Response:** `ApiResponse<Page<LicenceCategoryResponse>>`

### POST /admin/licence-categories/assign-questions

**Request Body:** `AssignQuestionsToLicenceCategoryRequest`

```json
{
  "licenceCategoryId": 1,
  "questionIds": [1, 2, 3, 4, 5]
}
```

**Response:** `ApiResponse<LicenceCategoryDetailResponse>`

### DELETE /admin/licence-categories/{licenceCategoryId}/questions

**Query Parameters:**

| Param | Type | Required | Description |
|-------|------|----------|-------------|
| questionIds | Long[] | **Yes** | Question IDs to remove |

**Response:** `ApiResponse<LicenceCategoryDetailResponse>`

### GET /admin/licence-categories/questions/search

Search questions for licence category assignment, filtered by jurisdiction.

**Query Parameters:**

| Param | Type | Default | Required | Description |
|-------|------|---------|----------|-------------|
| jurisdictionId | Long | — | **Yes** | Jurisdiction ID |
| licenceCategoryId | Long | — | No | Licence category to check assignment against |
| searchText | String | — | No | Search by question text |
| categoryId | Long | — | No | Filter by category |
| assignmentStatus | Enum | `NOT_ASSIGNED` | No | `ASSIGNED`, `NOT_ASSIGNED`, `ALL` |
| page | int | `0` | No | Page number |
| size | int | `20` | No | Page size |

**Response:** `ApiResponse<Page<QuestionWithAssignmentResponse>>`

---

## Admin - Mock Test Configs

**Base Path:** `/api/v1/admin/mock-test-configs`

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/` | Create mock test config |
| GET | `/` | List all configs |
| GET | `/{id}` | Get config by ID |
| GET | `/jurisdiction/{jId}` | Get configs by jurisdiction |
| GET | `/jurisdiction/{jId}/licence-category/{lcId}` | Get config by jurisdiction + licence category |
| PATCH | `/{id}` | Update config |
| DELETE | `/{id}` | Delete config |

### POST /admin/mock-test-configs

**Request Body:** `CreateMockTestConfigRequest`

```json
{
  "jurisdictionId": 1,
  "licenceCategoryId": 1,
  "totalQuestions": 50,
  "passingScore": 43,
  "timeLimitMinutes": 57,
  "active": true
}
```

**Response:** `ApiResponse<MockTestConfigAdminResponse>` (HTTP 201)

### PATCH /admin/mock-test-configs/{id}

**Request Body:** `UpdateMockTestConfigRequest`

```json
{
  "totalQuestions": 60,
  "passingScore": 50
}
```

**Response:** `ApiResponse<MockTestConfigAdminResponse>`

---

## Admin - Mock Tests

**Base Path:** `/api/v1/admin/mock-tests`

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/` | Create mock test for user |
| GET | `/` | List all mock tests with filters |
| GET | `/{id}` | Get mock test details |
| PATCH | `/{id}/status` | Update mock test status |
| DELETE | `/{id}` | Delete mock test |

### POST /admin/mock-tests

**Request Body:** `CreateMockTestAdminRequest`

```json
{
  "userId": "550e8400-e29b-41d4-a716-446655440000",
  "jurisdictionId": 1,
  "licenceCategoryId": 1
}
```

**Response:** `ApiResponse<MockTestAdminResponse>` (HTTP 201)

### GET /admin/mock-tests

**Query Parameters:**

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| userId | UUID | — | Filter by user |
| jurisdictionId | Long | — | Filter by jurisdiction |
| licenceCategoryId | Long | — | Filter by licence category |
| status | String | — | `in_progress`, `completed`, `abandoned` |
| page | int | `0` | Page number |
| size | int | `20` | Page size |
| sortBy | String | `createdAt` | Sort field |
| sortDir | String | `desc` | Sort direction |

**Response:** `ApiResponse<Page<MockTestAdminResponse>>`

### PATCH /admin/mock-tests/{id}/status

**Request Body:** `UpdateMockTestStatusRequest`

```json
{
  "status": "completed"
}
```

**Response:** `ApiResponse<MockTestAdminResponse>`

### DELETE /admin/mock-tests/{id}

Permanently delete a mock test and all associated data.

**Response:** `ApiResponse<Void>`

---

## Admin - Traffic Sign Categories

**Base Path:** `/api/v1/admin/traffic-sign-categories`

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/` (JSON) | Create category |
| POST | `/` (Multipart) | Create category with file upload |
| GET | `/` | Get all categories (paginated) |
| GET | `/{id}` | Get category by ID |
| GET | `/jurisdiction/{jurisdictionId}` | Get categories by jurisdiction |
| PATCH | `/{id}` (JSON) | Update category |
| PATCH | `/{id}` (Multipart) | Update category with file upload |
| DELETE | `/{id}` | Soft delete category |

### POST /admin/traffic-sign-categories (JSON)

**Content-Type:** `application/json`

**Request Body:** `CreateTrafficSignCategoryRequest`

```json
{
  "jurisdictionId": 1,
  "name": "Warning Signs",
  "description": "Road warning signs",
  "translations": { "fr": { "name": "Panneaux d'avertissement" } },
  "isActive": true
}
```

**Response:** `ApiResponse<TrafficSignCategoryAdminResponse>` (HTTP 201)

### POST /admin/traffic-sign-categories (Multipart)

**Content-Type:** `multipart/form-data`

**Form Parameters:**

| Param | Type | Required | Description |
|-------|------|----------|-------------|
| jurisdictionId | Long | **Yes** | Jurisdiction ID |
| name | String | **Yes** | Category name |
| description | String | No | Description |
| translations | String (JSON) | No | Translations JSON |
| asset | MultipartFile | No | Category asset file |
| isActive | Boolean | No | Default `true` |

**Response:** `ApiResponse<TrafficSignCategoryAdminResponse>` (HTTP 201)

### GET /admin/traffic-sign-categories

**Query Parameters:**

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| page | int | `0` | Page number |
| size | int | `20` | Page size |

**Response:** `ApiResponse<PageResponse<TrafficSignCategoryAdminResponse>>`

---

## Admin - Traffic Signs

**Base Path:** `/api/v1/admin/traffic-signs`

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/` (JSON) | Create sign |
| POST | `/` (Multipart) | Create sign with file uploads |
| GET | `/` | Get all signs (paginated) |
| GET | `/{id}` | Get sign by ID |
| GET | `/category/{categoryId}` | Get signs by category |
| PATCH | `/{id}` (JSON) | Update sign |
| PATCH | `/{id}` (Multipart) | Update sign with file uploads |
| DELETE | `/{id}` | Soft delete sign |

### POST /admin/traffic-signs (Multipart)

**Content-Type:** `multipart/form-data`

**Form Parameters:**

| Param | Type | Required | Description |
|-------|------|----------|-------------|
| categoryId | Long | **Yes** | Category ID |
| description | String | No | Sign description |
| translations | String (JSON) | No | Translations JSON |
| signAsset | MultipartFile | No | Sign image file |
| additionalAssets | MultipartFile[] | No | Additional assets |
| realLifeAssets | MultipartFile[] | No | Real-life photo assets |
| isActive | Boolean | No | Default `true` |

**Response:** `ApiResponse<TrafficSignAdminResponse>` (HTTP 201)

---

## Admin - Users

**Base Path:** `/api/v1/admin/users`

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/` | List all users with filtering |
| GET | `/{id}` | Get user details |
| PATCH | `/{id}/role` | Update user role |
| PATCH | `/{id}/status` | Activate/deactivate user |

### GET /admin/users

**Query Parameters:**

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| role | String | — | Filter: `USER`, `ADMIN`, `MODERATOR` |
| status | String | — | Filter: `active`, `inactive` |
| search | String | — | Search by email or name |
| page | int | `0` | Page number |
| size | int | `20` | Page size |

**Response:** `ApiResponse<PageResponse<AdminUserListResponse>>`

### GET /admin/users/{id}

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| id | UUID | User ID |

**Response:** `ApiResponse<AdminUserDetailResponse>`

### PATCH /admin/users/{id}/role

**Request Body:** `UpdateUserRoleRequest`

```json
{
  "role": "ADMIN"
}
```

**Response:** `ApiResponse<AdminUserDetailResponse>`

### PATCH /admin/users/{id}/status

**Request Body:** `UpdateUserStatusRequest`

```json
{
  "active": false
}
```

**Response:** `ApiResponse<AdminUserDetailResponse>`

---

## Admin - Entitlements

**Base Path:** `/api/v1/admin/entitlements`

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/` | List all entitlements |
| POST | `/grant` | Manually grant entitlement |
| PATCH | `/{id}/status` | Update entitlement status |

### GET /admin/entitlements

**Response:** `ApiResponse<List<EntitlementAdminResponse>>`

### POST /admin/entitlements/grant

**Request Body:** `GrantEntitlementRequest`

```json
{
  "userId": "550e8400-e29b-41d4-a716-446655440000",
  "jurisdictionId": 1,
  "packageId": 3,
  "expiresAt": "2025-12-31T23:59:59Z",
  "reason": "Promotional access"
}
```

**Response:** `ApiResponse<EntitlementAdminResponse>` (HTTP 201)

### PATCH /admin/entitlements/{id}/status

**Request Body:** `UpdateEntitlementStatusRequest`

```json
{
  "status": "cancelled"
}
```

**Response:** `ApiResponse<EntitlementAdminResponse>`

---

## Admin - Subscription Packages

**Base Path:** `/api/v1/admin/subscription-packages`

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/` | Create subscription package |
| PUT | `/{packageId}` | Update subscription package |
| POST | `/{packageId}/activate` | Activate package |
| POST | `/{packageId}/deactivate` | Deactivate package |
| DELETE | `/{packageId}` | Delete package |
| GET | `/{packageId}` | Get package by ID |
| GET | `/code/{code}` | Get package by code |
| GET | `/` | List all packages |
| GET | `/search` | Search packages |

### POST /admin/subscription-packages

**Request Body:** `CreateSubscriptionPackageRequest`

```json
{
  "jurisdictionId": 1,
  "code": "PREMIUM_MONTHLY",
  "name": "Premium Monthly",
  "description": "Full access for one month",
  "price": 9.99,
  "currency": "GBP",
  "billingPeriod": "monthly",
  "features": ["Unlimited mock tests", "All categories"]
}
```

**Response:** `ApiResponse<SubscriptionPackageResponse>` (HTTP 201)

### GET /admin/subscription-packages

**Query Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| jurisdictionId | Long | Filter by jurisdiction (optional) |

**Response:** `ApiResponse<List<SubscriptionPackageResponse>>`

### GET /admin/subscription-packages/search

**Query Parameters:**

| Param | Type | Required | Description |
|-------|------|----------|-------------|
| search | String | **Yes** | Search by name or code |
| jurisdictionId | Long | No | Filter by jurisdiction |

**Response:** `ApiResponse<List<SubscriptionPackageResponse>>`

---

## Admin - System Config

**Base Path:** `/api/v1/admin/system-config`

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/` | Create system config |
| PATCH | `/{id}` | Update system config |

### POST /admin/system-config

**Request Body:** `CreateSystemConfigRequest`

```json
{
  "configKey": "free_trial_days",
  "configValue": "7",
  "description": "Number of free trial days",
  "jurisdictionId": 1
}
```

**Response:** `ApiResponse<SystemConfigResponse>` (HTTP 201)

### PATCH /admin/system-config/{id}

**Request Body:** `UpdateSystemConfigValueRequest`

```json
{
  "configValue": "14"
}
```

**Response:** `ApiResponse<SystemConfigResponse>`

---

## Admin - Contact Threads

**Base Path:** `/api/v1/admin/contact`

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/{id}` | Get thread by ID |
| GET | `/` | Get all threads (paginated) |
| POST | `/{id}/reply` | Reply to thread |
| PATCH | `/{id}/status` | Update thread status |

### GET /admin/contact

**Query Parameters:**

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| status | ContactMessageStatus | — | Filter by status |
| page | int | `0` | Page number |
| size | int | `20` | Page size |

**Response:** `ApiResponse<PageResponse<ContactThreadResponse>>`

### POST /admin/contact/{id}/reply

Reply to a contact thread. Updates status to `REPLIED`.

**Request Body:** `ReplyContactThreadRequest`

```json
{
  "message": "Thank you for contacting us. We have resolved your issue."
}
```

**Response:** `ApiResponse<ContactThreadResponse>`

### PATCH /admin/contact/{id}/status

**Request Body:** `UpdateContactThreadStatusRequest`

```json
{
  "status": "CLOSED"
}
```

**Response:** `ApiResponse<ContactThreadResponse>`

---

## Admin - Report Issues

**Base Path:** `/api/v1/admin/report-issues`

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/{id}` | Get report by ID |
| GET | `/` | Get all reports (paginated) |
| POST | `/{id}/reply` | Reply to report |
| PATCH | `/{id}/status` | Update report status |

### GET /admin/report-issues

**Query Parameters:**

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| status | ReportIssueStatus | — | Filter by status |
| page | int | `0` | Page number |
| size | int | `20` | Page size |

**Response:** `ApiResponse<PageResponse<ReportIssueResponse>>`

### POST /admin/report-issues/{id}/reply

**Request Body:** `ReplyReportIssueRequest`

```json
{
  "message": "We have reviewed and fixed the issue."
}
```

**Response:** `ApiResponse<ReportIssueResponse>`

### PATCH /admin/report-issues/{id}/status

**Request Body:** `UpdateReportIssueStatusRequest`

```json
{
  "status": "RESOLVED"
}
```

**Response:** `ApiResponse<ReportIssueResponse>`
