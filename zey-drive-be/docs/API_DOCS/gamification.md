# Gamification API

Leaderboards and user rankings.

**Base Path:** `/api/v1/leaderboard`  
**Authentication:** Bearer JWT required

---

## Endpoints

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/` | Get leaderboard for active jurisdiction |
| GET | `/my-rank` | Get current user's rank details |

---

## GET /

Get leaderboard with top N users plus the current user's rank.

**Query Parameters:**

| Param | Type | Required | Description |
|-------|------|----------|-------------|
| periodType | String | **Yes** | Period type: `daily`, `weekly`, `monthly`, `total` |
| periodStart | String | No | Period start date (ISO format `YYYY-MM-DD`). Required for `daily`/`weekly`/`monthly` |

**Response:** `ApiResponse<LeaderboardResponse>`

```json
{
  "success": true,
  "data": {
    "periodType": "weekly",
    "periodStart": "2025-01-27",
    "entries": [
      {
        "rank": 1,
        "userId": "550e8400-...",
        "displayName": "John D.",
        "totalPoints": 1500,
        "isCurrentUser": false
      }
    ],
    "currentUserRank": {
      "rank": 5,
      "totalPoints": 800
    }
  }
}
```

---

## GET /my-rank

Get the current user's rank across all period types for the active jurisdiction.

**Response:** `ApiResponse<MyRankResponse>`

```json
{
  "success": true,
  "data": {
    "daily": { "rank": 3, "totalPoints": 200 },
    "weekly": { "rank": 5, "totalPoints": 800 },
    "monthly": { "rank": 12, "totalPoints": 3500 },
    "total": { "rank": 25, "totalPoints": 15000 }
  }
}
```
