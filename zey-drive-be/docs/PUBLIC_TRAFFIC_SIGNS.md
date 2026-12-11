# Public Traffic Signs - Implementation Guide

## Overview
This document provides implementation instructions for the Traffic Signs browsing feature that allows users to learn about traffic signs with multilingual support.

**⚠️ IMPORTANT:** Backend for Traffic Signs is NOT yet implemented. This is a frontend specification for future implementation.

---

## 1. Navigation Setup

### Location
**File:** `components/layout/dashboard-shell.tsx`

### Add Side Nav Item (already added)
- **Label:** "Traffic Signs"
- **Icon:** Use appropriate traffic sign icon
- **Route:** `/practice/traffic-signs`

---

## 2. Traffic Sign Categories List

### Route
`/practice/traffic-signs/categories?jurisdictionId={jurisdictionId}`

### API Integration

**Endpoint:**
```http
GET /api/v1/traffic-sign-categories?jurisdictionId={jurisdictionId}
```

**Query Parameters:**
- `jurisdictionId`: Current user's jurisdiction ID (from user context)

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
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
      "asset": {
        "url": "traffic-signs/categories/warning-icon.png",
        "type": "image",
        "contentType": "image/png",
        "size": 12345,
        "filename": "warning-icon.png",
        "uploadedAt": "2026-03-01T10:00:00Z"
      },
      "isActive": true
    },
    {
      "id": 2,
      "jurisdictionId": 1,
      "name": "Regulatory Signs",
      "description": "Signs that inform drivers of traffic laws",
      "translations": {
        "am": {
          "name": "የደንብ ምልክቶች",
          "description": "ስለ ትራፊክ ህጎች የሚያሳውቁ ምልክቶች"
        },
        "ti": {
          "name": "ሕጋዊ ምልክታት",
          "description": "ብዛዕባ ትራፊክ ሕግታት ዘፍልጡ ምልክታት"
        }
      },
      "asset": {
        "url": "traffic-signs/categories/regulatory-icon.png",
        "type": "image",
        "contentType": "image/png",
        "size": 13456,
        "filename": "regulatory-icon.png",
        "uploadedAt": "2026-03-01T10:00:00Z"
      },
      "isActive": true
    }
  ]
}
```

### Display Layout

**Grid View:**
- Display categories in a responsive grid (2-3 columns on desktop, 1 column on mobile)
- Each category card shows:
  - Category icon/image (if available, from `asset` field)
  - Category name (in current language)
  - Category description (in current language, optional)
  - Click to view signs in this category

**Language Support:**
- Above the categories grid, show language switcher in three buttons like in /practice/revision?licenceCategoryId=2. Analyze and use the same way
- Show category name and description in user's selected language

---

## 3. Traffic Signs Display

### State Management

**Use Zustand Store:**
```typescript
interface PublicTrafficSignStore {
  // Categories
  categories: TrafficSignCategory[];
  selectedLanguage: 'en' | 'am' | 'ti';
  setCategories: (categories: TrafficSignCategory[]) => void;
  setSelectedLanguage: (lang: 'en' | 'am' | 'ti') => void;
  
  // Traffic Signs
  signs: TrafficSign[];
  currentSignIndex: number;
  currentCategoryId: number | null;
  currentPage: number;
  hasMore: boolean;
  setSigns: (signs: TrafficSign[]) => void;
  appendSigns: (signs: TrafficSign[]) => void;
  setCurrentSignIndex: (index: number) => void;
  nextSign: () => void;
  previousSign: () => void;
  
  // Active tab
  activeTab: 'explanation' | 'realLife' | 'more';
  setActiveTab: (tab: string) => void;
}
```

**Navigation Logic:**
- On click of traffic sign category, show traffic signs card in Next and Previous way
- Upon clicking Next, if all current traffic signs of the category are finished, fetch the next page if there is more in db and append the list in frontend zustand store, otherwise show complete message
- Store manages pagination and sign navigation seamlessly

### Route
`/practice/traffic-signs/categories/{categoryId}/sign/{signId}`

### API Integration

**Endpoint:**
```http
GET /api/v1/traffic-signs?categoryId={categoryId}&page=0&size=100
```

**Query Parameters:**
- `categoryId`: Selected category ID
- `page`: Page number (default: 0)
- `size`: Page size (default: 100)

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
          },
          {
            "url": "traffic-signs/stop-sign-real-2.jpg",
            "type": "image",
            "contentType": "image/jpeg",
            "size": 245678,
            "filename": "stop-sign-real-2.jpg",
            "order": 2,
            "caption": "Stop sign at intersection",
            "uploadedAt": "2026-03-01T10:00:00Z"
          }
        ],
        "isActive": true,
        "createdAt": "2026-03-01T10:00:00Z",
        "updatedAt": "2026-03-01T10:00:00Z"
      }
    ],
    "page": {
      "number": 0,
      "size": 100,
      "totalElements": 1,
      "totalPages": 1
    }
  }
}
```

---

The Traffic Sign Detail View card in 

/practice/traffic-signs/categories/{categoryId}/sign/{signId}`

have the following Layout Structure

```
┌─────────────────────────────────────────────────────────┐
│  Language Selector: [English] [አማርኛ] [ትግርኛ]            │
├─────────────────────────────────────────────────────────┤
│                                                         │
│              [Main Sign Image/Video]                    │
│                                                         │
├─────────────────────────────────────────────────────────┤
│  Tabs: [Explanation] [Real Life] [More]                │
├─────────────────────────────────────────────────────────┤
│                                                         │
│              [Tab Content Area]                         │
│                                                         │
├─────────────────────────────────────────────────────────┤
│  [← Previous]                          [Next →]         │
└─────────────────────────────────────────────────────────┘
```

### Language Selector

**Implementation:**
- Display at the top of the page
- Three language options:
  - **English** (default, original text) or the main language of the active country
  - **አማርኛ** (Amharic)
  - **ትግርኛ** (Tigrinya)
- Similar to implementation in `/practice/revision?licenceCategoryId=2`
- On click of a language:
  - Update description text to selected language
  - Update all captions to selected language
  - Highlight selected language


### Main Sign Asset Display

**At the top of the page:**
- Display `signAsset` (the main traffic sign image/video)
- If image: Display in appropriate size (max-width: 400px)
- If video: Display video player with controls
- Center the asset
- Add subtle border/shadow for visual appeal

**Asset URL Handling:**
The same way as question asset is handled in components\revision\question-card.tsx

### Tab Navigation

**Three Tabs:**

#### 1. Explanation Tab (Default)
- **Content:** Display the description text in selected language
- **Rich Text Display:**
  - Description is stored as HTML (created with Quill editor in admin)
  - Use `dangerouslySetInnerHTML` or a safe HTML renderer
  - Sanitize HTML to prevent XSS attacks (use `DOMPurify` or similar)
  - Preserve formatting: bold, italic, lists, links, etc.
- **Layout:**
  - Large, readable text
  - Proper spacing
  - Support for long descriptions
  - Apply appropriate CSS for HTML elements (ul, ol, strong, em, a, etc.)

#### 2. Real Life Tab
- **Content:** Display `realLifeAssets` array
- **Layout:**
  - Grid of images (3 columns on large, 2 on medium and small, 1 on extra small)
  - Each image shows:
    - The photo
    - Caption below (in selected language if available)
  - Images should be clickable to view full size
  - Sort by `order` field 

#### 3. More Tab
- **Content:** Display `additionalAssets` array
- **Layout:**
  - List of assets (videos, additional images)
  - Each asset shows:
    - Thumbnail (for videos) or image
    - Caption (in selected language if available)
    - Play button for videos
  - Sort by `order` field

### Navigation Buttons

**Previous Button:**
- Label: "← Previous"
- Position: Bottom left
- Behavior: Navigate to previous sign in the same category
- Disabled if on first sign
- Show sign name on hover

**Next Button:**
- Label: "Next →"
- Position: Bottom right
- Behavior: Navigate to next sign in the same category
- Disabled if no more items in db or onclick, fetch the next page from DB and append the current list and go to the next sign
- Show sign name on hover


---

## 5. State Management
**Store Implementation:**
```typescript
// Fetch and store signs
const { signs, appendSigns, setSigns, currentSignIndex, nextSign } = useTrafficSignStore();

// Load initial signs
useEffect(() => {
  fetchSigns(categoryId, 0, 100).then(data => {
    setSigns(data.content);
  });
}, [categoryId]);

// Handle next button
const handleNext = async () => {
  if (currentSignIndex < signs.length - 1) {
    nextSign();
  } else if (hasMore) {
    // Fetch next page and append
    const nextPage = await fetchSigns(categoryId, currentPage + 1, 100);
    appendSigns(nextPage.content);
    nextSign();
  } else {
    // Show completion message
    showCompletionMessage();
  }
};
```

---

## UI/UX Guidelines

### Language Selector Design
- Use flag icons or language names the same way as in `/practice/revision?licenceCategoryId=2`
- Highlight selected language
- Smooth transition when changing language
- Store selected language in Zustand store
- Persist language preference across navigation

### Asset Display
- Images should be responsive
- Videos should have controls (play, pause, volume)
- Loading states for images/videos
- Fallback for broken images

### Tab Design
- Clear active tab indicator
- Smooth transitions between tabs
- Preserve scroll position when switching tabs
- Empty state if no assets in tab

### Navigation
- Keyboard support (arrow keys for prev/next)
- Swipe gestures on mobile
- Smooth transitions between signs
- Loading state during navigation

### Mobile Optimization
- Stack language selector vertically on mobile
- Full-width images on mobile
- Touch-friendly tab navigation
- Larger tap targets for buttons

---

## 8. Empty States

### No Categories
```
┌─────────────────────────────────────┐
│         🚦                          │
│   No Traffic Signs Available        │
│                                     │
│   Traffic signs for your            │
│   jurisdiction will appear here.    │
└─────────────────────────────────────┘
```

### No Signs in Category
```
┌─────────────────────────────────────┐
│         📋                          │
│   No Signs in This Category         │
│                                     │
│   Signs will be added soon.         │
│   [← Back to Categories]            │
└─────────────────────────────────────┘
```

### No Assets in Tab
- **Real Life Tab:** "No real-life photos available yet"
- **More Tab:** "No additional resources available"

---

## 9. Loading States

### Categories Loading
- Show skeleton loaders for category cards
- 6 skeleton cards in grid

### Signs Loading
- Show skeleton loader for sign detail
- Skeleton for image area
- Skeleton for tabs
- Skeleton for description

### Asset Loading
- Show spinner while image/video loads
- Blur-up effect for images (if possible)
- Progress bar for video loading

---

## 10. Error Handling

**Standard Error Response:**
```json
{
  "success": false,
  "error": {
    "code": "NOT_FOUND",
    "message": "Traffic sign category not found"
  }
}
```

**Error Display:**
- Show error message in user-friendly format
- Provide "Try Again" button
- Provide "Back" button to previous page

---

## 11. Accessibility

- All images must have alt text
- Videos must have captions (if available)
- Keyboard navigation support
- Screen reader friendly
- Focus management
- ARIA labels for interactive elements

---

## 12. Performance Optimization

### Image Optimization
- Use Next.js Image component (if using Next.js)
- Lazy load images
- Responsive images (srcset)
- WebP format with fallback

### Video Optimization
- Lazy load videos
- Preload only first frame
- Use appropriate video formats

### Caching
- Cache category list
- Cache signs list per category
- Cache assets (browser cache)
