# Google Photos Library API Contract

**Version**: v1
**Date**: 2025-11-05
**Base URL**: `https://photoslibrary.googleapis.com/v1`

## Authentication

所有請求需包含有效的 OAuth 2.0 Access Token：

```http
Authorization: Bearer {access_token}
```

**Required Scope**:
```
https://www.googleapis.com/auth/photoslibrary.readonly
```

---

## Endpoints

### 1. List Media Items (列出相片)

**描述**: 取得使用者相簿中的相片清單

**Endpoint**:
```
GET /mediaItems
```

**Query Parameters**:

| 參數 | 類型 | 必填 | 說明 |
|------|------|------|------|
| `pageSize` | number | ❌ | 每頁項目數 (1-100，建議 25-50) |
| `pageToken` | string | ❌ | 分頁 token (由上次回應取得) |

**Request Example**:
```http
GET /v1/mediaItems?pageSize=50
Authorization: Bearer ya29.a0AfH6...
```

**Response** (200 OK):
```json
{
  "mediaItems": [
    {
      "id": "AGj1epX8VKR3Tc...",
      "productUrl": "https://photos.google.com/photo/...",
      "baseUrl": "https://lh3.googleusercontent.com/...",
      "mimeType": "image/jpeg",
      "mediaMetadata": {
        "creationTime": "2023-05-10T14:30:00Z",
        "width": "4032",
        "height": "3024",
        "photo": {
          "cameraMake": "Apple",
          "cameraModel": "iPhone 13 Pro",
          "focalLength": 5.7,
          "apertureFNumber": 1.5,
          "isoEquivalent": 100
        }
      },
      "filename": "IMG_1234.jpg"
    }
  ],
  "nextPageToken": "CAoSBAgAEAE"
}
```

**Error Responses**:
- `401 Unauthorized`: Token 無效或過期
- `403 Forbidden`: 權限不足
- `429 Too Many Requests`: 超過配額限制

---

### 2. Get Media Item (取得單一相片)

**Endpoint**:
```
GET /mediaItems/{mediaItemId}
```

**Path Parameters**:
- `mediaItemId`: 相片 ID

**Response** (200 OK):
```json
{
  "id": "AGj1epX8VKR3Tc...",
  "baseUrl": "https://lh3.googleusercontent.com/...",
  "mimeType": "image/jpeg",
  "mediaMetadata": { /* 同上 */ },
  "filename": "IMG_1234.jpg"
}
```

---

### 3. List Albums (列出相簿)

**Endpoint**:
```
GET /albums
```

**Query Parameters**:
- `pageSize`: number (建議 20-50)
- `pageToken`: string

**Response** (200 OK):
```json
{
  "albums": [
    {
      "id": "AGj1epYZo...",
      "title": "Summer Vacation 2023",
      "productUrl": "https://photos.google.com/album/...",
      "isWriteable": false,
      "mediaItemsCount": "245",
      "coverPhotoBaseUrl": "https://lh3.googleusercontent.com/..."
    }
  ],
  "nextPageToken": "CAoSBAgAEAE"
}
```

---

### 4. Search Media Items (搜尋相片)

**描述**: 依條件篩選相片（相簿、日期等）

**Endpoint**:
```
POST /mediaItems:search
```

**Request Body**:
```json
{
  "albumId": "AGj1epYZo...",
  "pageSize": 50,
  "pageToken": "CAoSBAgAEAE",
  "filters": {
    "dateFilter": {
      "ranges": [
        {
          "startDate": {
            "year": 2023,
            "month": 1,
            "day": 1
          },
          "endDate": {
            "year": 2023,
            "month": 12,
            "day": 31
          }
        }
      ]
    },
    "mediaTypeFilter": {
      "mediaTypes": ["PHOTO"]
    }
  }
}
```

**Response** (200 OK):
```json
{
  "mediaItems": [ /* 同 List Media Items */ ],
  "nextPageToken": "CAoSBAgAEAE"
}
```

---

## Image URLs with Parameters

Google Photos `baseUrl` 支援動態參數調整圖片大小與格式：

### URL 參數格式

```
{baseUrl}=w{width}-h{height}-{options}
```

### 常用參數

| 參數 | 說明 | 範例 |
|------|------|------|
| `w{width}` | 寬度 (px) | `w800` |
| `h{height}` | 高度 (px) | `h600` |
| `c` | 裁切 (crop) 至指定尺寸 | `w200-h200-c` |
| `no` | 不進行方向校正 | `w800-no` |
| `d` | 下載而非顯示 | `w800-d` |

### 使用範例

```typescript
const baseUrl = "https://lh3.googleusercontent.com/lr/AGWb-e_...";

// 縮圖 (200x200, 裁切置中)
const thumbnail = `${baseUrl}=w200-h200-c`;

// 中等尺寸 (800px 寬度，保持比例)
const medium = `${baseUrl}=w800`;

// 原圖 (無參數)
const original = baseUrl;
```

---

## Rate Limits & Quotas

| 限制類型 | 配額 |
|---------|------|
| 每日請求數 (per user) | 10,000 |
| 每分鐘請求數 (per user) | 120 |
| 每日相片存取數 | 75,000 |

**建議緩解策略**:
1. 實作本地快取 (IndexedDB)
2. 使用 React Query 的 staleTime 減少重複請求
3. 批次載入，避免單次大量請求

---

## Error Handling

**標準錯誤格式**:
```json
{
  "error": {
    "code": 429,
    "message": "Quota exceeded for quota metric 'Read requests'...",
    "status": "RESOURCE_EXHAUSTED"
  }
}
```

**建議處理邏輯**:
```typescript
async function fetchMediaItems(pageToken?: string) {
  try {
    const response = await fetch(
      `https://photoslibrary.googleapis.com/v1/mediaItems?pageSize=50${
        pageToken ? `&pageToken=${pageToken}` : ''
      }`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );

    if (response.status === 429) {
      // Rate limit: 等待後重試
      await delay(5000);
      return fetchMediaItems(pageToken);
    }

    if (response.status === 401) {
      // Token 過期: 重新登入
      throw new AuthError('Token expired');
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Failed to fetch media items:', error);
    throw error;
  }
}
```

---

## Service Implementation Template

```typescript
// src/modules/gallery/services/googlePhotosService.ts

import { Photo } from '@/shared/types';

export class GooglePhotosService {
  private baseUrl = 'https://photoslibrary.googleapis.com/v1';

  constructor(private getAccessToken: () => string | null) {}

  async listMediaItems(pageSize = 50, pageToken?: string): Promise<{
    photos: Photo[];
    nextPageToken?: string;
  }> {
    const token = this.getAccessToken();
    if (!token) throw new Error('Not authenticated');

    const url = new URL(`${this.baseUrl}/mediaItems`);
    url.searchParams.set('pageSize', String(pageSize));
    if (pageToken) url.searchParams.set('pageToken', pageToken);

    const response = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch: ${response.statusText}`);
    }

    const data = await response.json();

    return {
      photos: data.mediaItems.map(mapGooglePhotoToPhoto),
      nextPageToken: data.nextPageToken,
    };
  }

  async listAlbums() { /* 實作 */ }
  async searchMediaItems(filters: any) { /* 實作 */ }
}
```

---

## References

- [Official Documentation](https://developers.google.com/photos/library/reference/rest)
- [Authentication Guide](https://developers.google.com/photos/library/guides/authentication-authorization)
- [Best Practices](https://developers.google.com/photos/library/guides/best-practices)

---

**Contract Version**: 1.0
**Last Updated**: 2025-11-05
