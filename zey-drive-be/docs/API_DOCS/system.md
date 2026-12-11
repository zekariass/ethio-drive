# System Configuration API

System configuration management endpoints.

---

## Public System Config

**Base Path:** `/api/v1/system-config`  
**Authentication:** Bearer JWT required

### GET /system-config

Get system configuration values for a specified jurisdiction.

**Query Parameters:**

| Param | Type | Required | Description |
|-------|------|----------|-------------|
| jurisdictionId | Long | **Yes** | Jurisdiction ID |

**Response:** `ApiResponse<List<SystemConfigResponse>>`

```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "configKey": "free_trial_days",
      "configValue": "7",
      "description": "Number of free trial days",
      "jurisdictionId": 1
    }
  ]
}
```

---

## Admin System Config

**Base Path:** `/api/v1/system/config`  
**Authentication:** Bearer JWT required + `ADMIN` role

### GET /system/config

Get all system configurations.

**Response:** `ApiResponse<List<SystemConfigResponse>>`

---

### GET /system/config/{configKey}

Get system configuration by key.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| configKey | String | Configuration key |

**Response:** `ApiResponse<SystemConfigResponse>`

---

### PUT /system/config/{configKey}

Update a system configuration.

**Path Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| configKey | String | Configuration key |

**Request Body:** `UpdateSystemConfigRequest`

```json
{
  "configValue": "14",
  "description": "Updated description"
}
```

**Response:** `ApiResponse<SystemConfigResponse>`
