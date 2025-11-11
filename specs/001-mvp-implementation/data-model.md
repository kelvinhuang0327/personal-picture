# Data Model: 個人相簿應用 MVP

**Feature**: 001-mvp-implementation
**Date**: 2025-11-05

## Overview

本文件定義個人相簿應用的核心資料模型，包含實體定義、型別規格、狀態管理與儲存策略。所有模型遵循 TypeScript strict mode，確保型別安全。

---

## 1. Core Entities

### 1.1 User (認證使用者)

```typescript
/**
 * 認證使用者資訊
 * 來源: Google OAuth 2.0 回應
 * 儲存: 記憶體 (Zustand store)
 */
interface User {
  /** Google 使用者 ID */
  id: string;

  /** 使用者信箱 */
  email: string;

  /** 使用者姓名 */
  name: string;

  /** 個人頭像 URL */
  picture?: string;

  /** 認證狀態 */
  authStatus: 'authenticated' | 'unauthenticated' | 'loading';

  /** OAuth Access Token (僅記憶體) */
  accessToken: string;

  /** Token 過期時間 (timestamp) */
  expiresAt: number;

  /** 授權的 Google API scopes */
  scopes: string[];
}
```

**驗證規則**:
- `id`, `email`, `name`, `accessToken` 必填
- `email` 必須符合 email 格式
- `expiresAt` 必須大於當前時間

**狀態轉換**:
```
unauthenticated → loading → authenticated
authenticated → loading → unauthenticated (logout)
```

---

### 1.2 Photo (相片)

```typescript
/**
 * 相片實體
 * 來源: Google Photos Library API / Google Drive API
 * 儲存: 記憶體 (React Query cache) + IndexedDB (縮圖)
 */
interface Photo {
  /** 唯一識別碼 (Google mediaItem.id 或 Drive file.id) */
  id: string;

  /** 相片來源 */
  source: 'google-photos' | 'google-drive';

  /** 相片檔名 */
  filename: string;

  /** 媒體類型 */
  mimeType: string; // 'image/jpeg', 'image/png', 'image/webp'

  /** 原圖 URL (Google Photos baseUrl) */
  baseUrl: string;

  /** 縮圖 URL (預先計算) */
  thumbnailUrl: string;

  /** 中等尺寸 URL */
  mediumUrl: string;

  /** 圖片尺寸 */
  dimensions: {
    width: number;
    height: number;
  };

  /** 拍攝時間 (ISO 8601) */
  creationTime: string;

  /** EXIF 元數據 (可選) */
  metadata?: {
    cameraMake?: string;
    cameraModel?: string;
    focalLength?: number;
    aperture?: number;
    iso?: number;
    location?: {
      latitude: number;
      longitude: number;
    };
  };

  /** 所屬相簿 ID */
  albumId?: string;

  /** 本地標籤 (使用者自定) */
  tags: string[];

  /** 是否收藏 */
  isFavorite: boolean;

  /** 快取狀態 */
  cacheStatus: {
    thumbnailCached: boolean;
    cachedAt?: number;
  };
}
```

**驗證規則**:
- `id`, `source`, `filename`, `baseUrl` 必填
- `mimeType` 必須以 `image/` 開頭
- `creationTime` 必須符合 ISO 8601 格式
- `dimensions.width` 和 `dimensions.height` 必須 > 0

**URL 生成規則** (Google Photos):
```typescript
// 縮圖: 200x200
thumbnailUrl = `${baseUrl}=w200-h200-c`;

// 中等尺寸: 800x800
mediumUrl = `${baseUrl}=w800-h800`;

// 原圖: 不添加參數
originalUrl = baseUrl;
```

---

### 1.3 Album (相簿)

```typescript
/**
 * 相簿實體
 * 來源: Google Photos Library API
 * 儲存: 記憶體 (React Query cache)
 */
interface Album {
  /** 相簿 ID */
  id: string;

  /** 相簿標題 */
  title: string;

  /** 封面照片 URL */
  coverPhotoBaseUrl?: string;

  /** 相簿內相片數量 */
  mediaItemsCount: number;

  /** 建立時間 */
  createdAt?: string;

  /** 是否為共享相簿 */
  isShared: boolean;
}
```

**驗證規則**:
- `id`, `title` 必填
- `mediaItemsCount` 必須 ≥ 0

---

### 1.4 SlideshowConfig (幻燈秀配置)

```typescript
/**
 * 幻燈秀配置
 * 儲存: LocalStorage (持久化使用者偏好)
 */
interface SlideshowConfig {
  /** 配置 ID */
  id: string;

  /** 配置名稱 */
  name: string;

  /** 自動播放間隔 (毫秒) */
  interval: number; // 預設 5000 (5 秒)

  /** 過渡動畫類型 */
  transition: 'fade' | 'slide' | 'kenburns';

  /** 過渡動畫時長 (毫秒) */
  transitionDuration: number; // 預設 1000 (1 秒)

  /** 相片來源篩選 */
  photoFilter: {
    /** 指定相簿 ID (空陣列 = 全部) */
    albumIds: string[];

    /** 指定標籤 (空陣列 = 全部) */
    tags: string[];

    /** 僅顯示收藏 */
    favoritesOnly: boolean;

    /** 時間範圍篩選 */
    dateRange?: {
      start: string; // ISO 8601
      end: string;   // ISO 8601
    };
  };

  /** 隨機播放 */
  shuffle: boolean;

  /** 循環播放 */
  loop: boolean;

  /** 背景音樂 URL (可選，MVP 暫不實作) */
  backgroundMusic?: string;

  /** 建立時間 */
  createdAt: string;

  /** 最後修改時間 */
  updatedAt: string;
}
```

**驗證規則**:
- `interval` 範圍: 1000 ~ 60000 (1-60 秒)
- `transitionDuration` 範圍: 300 ~ 3000 (0.3-3 秒)
- `transition` 必須為列舉值之一

**預設配置**:
```typescript
const DEFAULT_SLIDESHOW_CONFIG: SlideshowConfig = {
  id: 'default',
  name: '預設幻燈秀',
  interval: 5000,
  transition: 'fade',
  transitionDuration: 1000,
  photoFilter: {
    albumIds: [],
    tags: [],
    favoritesOnly: false,
  },
  shuffle: false,
  loop: true,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};
```

---

### 1.5 UserPreferences (使用者偏好)

```typescript
/**
 * 使用者偏好設定
 * 儲存: LocalStorage
 */
interface UserPreferences {
  /** 主題 */
  theme: 'light' | 'dark' | 'auto';

  /** 語言 */
  language: 'zh-TW';

  /** 相片網格列數 (響應式) */
  gridColumns: {
    mobile: number;    // 預設 2
    tablet: number;    // 預設 3
    desktop: number;   // 預設 4
  };

  /** 預設排序方式 */
  defaultSort: 'newest' | 'oldest' | 'name';

  /** 圖片品質偏好 */
  imageQuality: 'high' | 'medium' | 'low';

  /** 啟用快取 */
  enableCache: boolean;

  /** 最大快取數量 */
  maxCacheItems: number; // 預設 1000

  /** 資料保留天數 */
  cacheRetentionDays: number; // 預設 7

  /** 無障礙設定 */
  accessibility: {
    reduceMotion: boolean;
    highContrast: boolean;
  };
}
```

**驗證規則**:
- `gridColumns` 各值範圍: 1 ~ 8
- `maxCacheItems` 範圍: 100 ~ 5000
- `cacheRetentionDays` 範圍: 1 ~ 30

---

## 2. State Management (Zustand Stores)

### 2.1 authStore (認證狀態)

```typescript
interface AuthStore {
  // 狀態
  user: User | null;
  isLoading: boolean;
  error: string | null;

  // Actions
  setUser: (user: User) => void;
  setToken: (accessToken: string, expiresIn: number) => void;
  clearAuth: () => void;
  refreshToken: () => Promise<void>;
  isAuthenticated: () => boolean;
  isTokenExpired: () => boolean;
}
```

**持久化**: ❌ 無 (僅記憶體)

---

### 2.2 galleryStore (相片瀏覽狀態)

```typescript
interface GalleryStore {
  // 狀態
  photos: Photo[];
  currentPhotoId: string | null;
  viewMode: 'grid' | 'single';
  selectedPhotos: Set<string>;

  // 篩選狀態
  activeAlbumId: string | null;
  activeTags: string[];
  searchQuery: string;
  sortBy: 'newest' | 'oldest' | 'name';

  // Actions
  setPhotos: (photos: Photo[]) => void;
  addPhotos: (photos: Photo[]) => void;
  updatePhoto: (id: string, updates: Partial<Photo>) => void;
  setCurrentPhoto: (id: string | null) => void;
  setViewMode: (mode: 'grid' | 'single') => void;
  togglePhotoSelection: (id: string) => void;
  clearSelection: () => void;

  // 篩選 Actions
  setActiveAlbum: (albumId: string | null) => void;
  setActiveTags: (tags: string[]) => void;
  setSearchQuery: (query: string) => void;
  setSortBy: (sort: 'newest' | 'oldest' | 'name') => void;

  // 查詢
  getFilteredPhotos: () => Photo[];
  getFavoritePhotos: () => Photo[];
}
```

**持久化**: ❌ 無 (使用 React Query 快取)

---

### 2.3 slideshowStore (幻燈秀狀態)

```typescript
interface SlideshowStore {
  // 狀態
  config: SlideshowConfig;
  isPlaying: boolean;
  currentIndex: number;
  photos: Photo[];

  // Actions
  setConfig: (config: SlideshowConfig) => void;
  updateConfig: (updates: Partial<SlideshowConfig>) => void;
  play: () => void;
  pause: () => void;
  next: () => void;
  previous: () => void;
  jumpTo: (index: number) => void;
  setPhotos: (photos: Photo[]) => void;
}
```

**持久化**: ⚠️ `config` 存於 LocalStorage

---

### 2.4 settingsStore (設定狀態)

```typescript
interface SettingsStore {
  // 狀態
  preferences: UserPreferences;

  // Actions
  setPreferences: (prefs: UserPreferences) => void;
  updatePreference: <K extends keyof UserPreferences>(
    key: K,
    value: UserPreferences[K]
  ) => void;
  resetToDefaults: () => void;
  clearAllData: () => Promise<void>;
}
```

**持久化**: ✅ LocalStorage

---

## 3. Storage Strategy (儲存策略)

### 3.1 記憶體儲存 (Memory)

**用途**: OAuth tokens, 暫時性狀態

**實作**: Zustand stores (不使用 persist middleware)

**資料**:
- ✅ `User.accessToken`
- ✅ `User.expiresAt`
- ✅ 當前相片列表 (由 React Query 管理)

**生命週期**: 頁面重新整理後清除

---

### 3.2 LocalStorage

**用途**: 使用者偏好設定、幻燈秀配置、相片標籤/收藏

**大小限制**: ~5-10 MB

**資料結構**:

```typescript
// localStorage keys
const STORAGE_KEYS = {
  USER_PREFERENCES: 'personal-picture:preferences',
  SLIDESHOW_CONFIGS: 'personal-picture:slideshow-configs',
  PHOTO_TAGS: 'personal-picture:photo-tags',       // Map<photoId, tags[]>
  PHOTO_FAVORITES: 'personal-picture:favorites',   // Set<photoId>
} as const;

// 範例: 儲存使用者偏好
localStorage.setItem(
  STORAGE_KEYS.USER_PREFERENCES,
  JSON.stringify(userPreferences)
);

// 讀取
const prefs = JSON.parse(
  localStorage.getItem(STORAGE_KEYS.USER_PREFERENCES) ?? '{}'
);
```

**資料**:
- ✅ UserPreferences
- ✅ SlideshowConfig[]
- ✅ Photo tags mapping
- ✅ Photo favorites Set

---

### 3.3 IndexedDB

**用途**: 縮圖快取、大量結構化資料

**大小限制**: ~50 MB+ (依瀏覽器而異)

**Schema**:

```typescript
// Database: PersonalPictureDB v1
{
  photos: {
    keyPath: 'id',
    indexes: [
      { name: 'cachedAt', keyPath: 'cacheStatus.cachedAt' },
      { name: 'source', keyPath: 'source' },
      { name: 'albumId', keyPath: 'albumId' }
    ]
  }
}
```

**資料**:
- ✅ Photo 元數據 + 縮圖 URL
- ✅ 快取時間戳

**清理策略**:
```typescript
// LRU: 保留最近 1000 張
const MAX_CACHED_PHOTOS = 1000;

// TTL: 快取 7 天
const CACHE_TTL = 7 * 24 * 60 * 60 * 1000;

async function cleanupCache() {
  const db = await openDB('PersonalPictureDB');
  const allPhotos = await db.getAll('photos');

  // 依快取時間排序
  allPhotos.sort((a, b) =>
    b.cacheStatus.cachedAt - a.cacheStatus.cachedAt
  );

  // 刪除超過數量限制的
  if (allPhotos.length > MAX_CACHED_PHOTOS) {
    const toDelete = allPhotos.slice(MAX_CACHED_PHOTOS);
    await Promise.all(
      toDelete.map((p) => db.delete('photos', p.id))
    );
  }

  // 刪除過期的
  const expiredTime = Date.now() - CACHE_TTL;
  const expired = allPhotos.filter(
    (p) => p.cacheStatus.cachedAt < expiredTime
  );
  await Promise.all(
    expired.map((p) => db.delete('photos', p.id))
  );
}
```

---

## 4. API Response Mapping

### 4.1 Google Photos API → Photo

```typescript
/**
 * 將 Google Photos mediaItem 轉換為 Photo 實體
 */
function mapGooglePhotoToPhoto(mediaItem: any): Photo {
  const { id, filename, mimeType, mediaMetadata, baseUrl } = mediaItem;

  return {
    id,
    source: 'google-photos',
    filename,
    mimeType,
    baseUrl,
    thumbnailUrl: `${baseUrl}=w200-h200-c`,
    mediumUrl: `${baseUrl}=w800-h800`,
    dimensions: {
      width: parseInt(mediaMetadata.width),
      height: parseInt(mediaMetadata.height),
    },
    creationTime: mediaMetadata.creationTime,
    metadata: {
      cameraMake: mediaMetadata.photo?.cameraMake,
      cameraModel: mediaMetadata.photo?.cameraModel,
      focalLength: mediaMetadata.photo?.focalLength,
      aperture: mediaMetadata.photo?.apertureFNumber,
      iso: mediaMetadata.photo?.isoEquivalent,
    },
    tags: [],
    isFavorite: false,
    cacheStatus: {
      thumbnailCached: false,
    },
  };
}
```

---

## 5. Validation Schemas (Zod)

```typescript
import { z } from 'zod';

// Photo schema
export const PhotoSchema = z.object({
  id: z.string().min(1),
  source: z.enum(['google-photos', 'google-drive']),
  filename: z.string().min(1),
  mimeType: z.string().startsWith('image/'),
  baseUrl: z.string().url(),
  thumbnailUrl: z.string().url(),
  mediumUrl: z.string().url(),
  dimensions: z.object({
    width: z.number().positive(),
    height: z.number().positive(),
  }),
  creationTime: z.string().datetime(),
  tags: z.array(z.string()),
  isFavorite: z.boolean(),
  cacheStatus: z.object({
    thumbnailCached: z.boolean(),
    cachedAt: z.number().optional(),
  }),
});

// SlideshowConfig schema
export const SlideshowConfigSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(100),
  interval: z.number().min(1000).max(60000),
  transition: z.enum(['fade', 'slide', 'kenburns']),
  transitionDuration: z.number().min(300).max(3000),
  photoFilter: z.object({
    albumIds: z.array(z.string()),
    tags: z.array(z.string()),
    favoritesOnly: z.boolean(),
  }),
  shuffle: z.boolean(),
  loop: z.boolean(),
});
```

---

## 6. Data Flow Summary

```
[Google Photos API]
        ↓
  mapGooglePhotoToPhoto()
        ↓
   [Photo entity] ────→ React Query Cache (記憶體)
        ↓
   IndexedDB (縮圖快取)
        ↓
   LocalStorage (標籤/收藏)
```

```
[User Interaction]
        ↓
   Zustand Store
        ↓
   localStorage (持久化偏好)
```

---

## Next Steps

1. ✅ 資料模型定義完成
2. ➡️ 定義 API contracts (contracts/)
3. ➡️ 撰寫 quickstart.md
4. ➡️ 建立 TypeScript 型別檔案 (`src/shared/types/`)

---

**模型版本**: v1.0
**最後更新**: 2025-11-05
