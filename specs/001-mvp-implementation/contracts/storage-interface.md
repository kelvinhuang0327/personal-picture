# Local Storage Interface Contract

**Version**: v1.0
**Date**: 2025-11-05

## Overview

本文件定義應用內所有本地儲存介面的規格，包含 Memory Store (OAuth tokens)、LocalStorage (偏好設定)、IndexedDB (縮圖快取)。

---

## 1. Memory Store (Token Management)

### 1.1 Interface

```typescript
/**
 * OAuth Token 記憶體儲存
 * 生命週期: 頁面重新整理後清除
 */
interface MemoryStore {
  /**
   * 儲存 access token
   */
  setToken(token: string, expiresIn: number): void;

  /**
   * 取得 access token
   * @returns token 或 null (若不存在或過期)
   */
  getToken(): string | null;

  /**
   * 檢查 token 是否有效
   */
  isValid(): boolean;

  /**
   * 清除所有 token
   */
  clear(): void;

  /**
   * 取得 token 過期時間
   */
  getExpiresAt(): number | null;
}
```

### 1.2 Implementation (Zustand)

```typescript
// src/modules/storage/memoryStore/tokenStore.ts

import { create } from 'zustand';

interface TokenStore {
  accessToken: string | null;
  expiresAt: number | null;

  setToken: (token: string, expiresIn: number) => void;
  getToken: () => string | null;
  isValid: () => boolean;
  clear: () => void;
  getExpiresAt: () => number | null;
}

export const useTokenStore = create<TokenStore>((set, get) => ({
  accessToken: null,
  expiresAt: null,

  setToken: (token, expiresIn) => {
    set({
      accessToken: token,
      expiresAt: Date.now() + expiresIn * 1000,
    });
  },

  getToken: () => {
    const { accessToken, expiresAt } = get();
    if (!accessToken || !expiresAt) return null;
    if (Date.now() >= expiresAt) {
      get().clear();
      return null;
    }
    return accessToken;
  },

  isValid: () => {
    const { expiresAt } = get();
    return !!expiresAt && Date.now() < expiresAt;
  },

  clear: () => {
    set({ accessToken: null, expiresAt: null });
  },

  getExpiresAt: () => get().expiresAt,
}));
```

---

## 2. LocalStorage Service

### 2.1 Interface

```typescript
/**
 * LocalStorage 統一存取介面
 */
interface LocalStorageService {
  /**
   * 儲存使用者偏好
   */
  savePreferences(preferences: UserPreferences): void;

  /**
   * 讀取使用者偏好
   */
  getPreferences(): UserPreferences | null;

  /**
   * 儲存幻燈秀配置
   */
  saveSlideshowConfig(config: SlideshowConfig): void;

  /**
   * 取得所有幻燈秀配置
   */
  getSlideshowConfigs(): SlideshowConfig[];

  /**
   * 新增相片標籤
   */
  addPhotoTag(photoId: string, tag: string): void;

  /**
   * 取得相片標籤
   */
  getPhotoTags(photoId: string): string[];

  /**
   * 切換相片收藏狀態
   */
  toggleFavorite(photoId: string): boolean;

  /**
   * 取得所有收藏相片 ID
   */
  getFavorites(): Set<string>;

  /**
   * 清除所有本地資料
   */
  clearAll(): void;

  /**
   * 取得儲存空間使用量 (bytes)
   */
  getStorageSize(): number;
}
```

### 2.2 Storage Keys

```typescript
// src/modules/storage/localStorage/storageKeys.ts

export const STORAGE_KEYS = {
  // 使用者偏好
  USER_PREFERENCES: 'personal-picture:preferences',

  // 幻燈秀配置 (陣列)
  SLIDESHOW_CONFIGS: 'personal-picture:slideshow-configs',

  // 相片標籤 (Map: photoId → tags[])
  PHOTO_TAGS: 'personal-picture:photo-tags',

  // 收藏相片 (Set: photoId[])
  PHOTO_FAVORITES: 'personal-picture:favorites',

  // 最後同步時間
  LAST_SYNC_TIME: 'personal-picture:last-sync',
} as const;
```

### 2.3 Implementation

```typescript
// src/modules/storage/localStorage/localStorageService.ts

import { STORAGE_KEYS } from './storageKeys';
import type { UserPreferences, SlideshowConfig } from '@/shared/types';

export class LocalStorageService implements LocalStorageService {
  // ========== Preferences ==========
  savePreferences(preferences: UserPreferences): void {
    localStorage.setItem(
      STORAGE_KEYS.USER_PREFERENCES,
      JSON.stringify(preferences)
    );
  }

  getPreferences(): UserPreferences | null {
    const data = localStorage.getItem(STORAGE_KEYS.USER_PREFERENCES);
    return data ? JSON.parse(data) : null;
  }

  // ========== Slideshow Configs ==========
  saveSlideshowConfig(config: SlideshowConfig): void {
    const configs = this.getSlideshowConfigs();
    const index = configs.findIndex((c) => c.id === config.id);

    if (index >= 0) {
      configs[index] = config;
    } else {
      configs.push(config);
    }

    localStorage.setItem(
      STORAGE_KEYS.SLIDESHOW_CONFIGS,
      JSON.stringify(configs)
    );
  }

  getSlideshowConfigs(): SlideshowConfig[] {
    const data = localStorage.getItem(STORAGE_KEYS.SLIDESHOW_CONFIGS);
    return data ? JSON.parse(data) : [];
  }

  // ========== Photo Tags ==========
  addPhotoTag(photoId: string, tag: string): void {
    const tags = this.getPhotoTags(photoId);
    if (!tags.includes(tag)) {
      tags.push(tag);
      this._savePhotoTags(photoId, tags);
    }
  }

  getPhotoTags(photoId: string): string[] {
    const allTags = this._getAllPhotoTags();
    return allTags[photoId] || [];
  }

  private _getAllPhotoTags(): Record<string, string[]> {
    const data = localStorage.getItem(STORAGE_KEYS.PHOTO_TAGS);
    return data ? JSON.parse(data) : {};
  }

  private _savePhotoTags(photoId: string, tags: string[]): void {
    const allTags = this._getAllPhotoTags();
    allTags[photoId] = tags;
    localStorage.setItem(STORAGE_KEYS.PHOTO_TAGS, JSON.stringify(allTags));
  }

  // ========== Favorites ==========
  toggleFavorite(photoId: string): boolean {
    const favorites = this.getFavorites();
    const isFavorite = favorites.has(photoId);

    if (isFavorite) {
      favorites.delete(photoId);
    } else {
      favorites.add(photoId);
    }

    localStorage.setItem(
      STORAGE_KEYS.PHOTO_FAVORITES,
      JSON.stringify([...favorites])
    );

    return !isFavorite;
  }

  getFavorites(): Set<string> {
    const data = localStorage.getItem(STORAGE_KEYS.PHOTO_FAVORITES);
    const array = data ? JSON.parse(data) : [];
    return new Set(array);
  }

  // ========== Clear ==========
  clearAll(): void {
    Object.values(STORAGE_KEYS).forEach((key) => {
      localStorage.removeItem(key);
    });
  }

  // ========== Utils ==========
  getStorageSize(): number {
    let total = 0;
    Object.values(STORAGE_KEYS).forEach((key) => {
      const value = localStorage.getItem(key);
      if (value) {
        total += new Blob([value]).size;
      }
    });
    return total;
  }
}

// Singleton instance
export const localStorageService = new LocalStorageService();
```

---

## 3. IndexedDB Service (Thumbnail Cache)

### 3.1 Interface

```typescript
/**
 * IndexedDB 縮圖快取服務
 */
interface IndexedDBService {
  /**
   * 初始化資料庫
   */
  initialize(): Promise<void>;

  /**
   * 快取相片資訊
   */
  cachePhoto(photo: Photo): Promise<void>;

  /**
   * 取得快取的相片
   */
  getCachedPhoto(photoId: string): Promise<Photo | null>;

  /**
   * 批次快取相片
   */
  cachePhotos(photos: Photo[]): Promise<void>;

  /**
   * 取得所有快取的相片
   */
  getAllCachedPhotos(): Promise<Photo[]>;

  /**
   * 刪除單一快取
   */
  deleteCachedPhoto(photoId: string): Promise<void>;

  /**
   * 清理舊快取 (LRU + TTL)
   */
  cleanup(): Promise<{ deleted: number }>;

  /**
   * 清空所有快取
   */
  clearAll(): Promise<void>;

  /**
   * 取得快取統計資訊
   */
  getStats(): Promise<{
    totalCount: number;
    totalSize: number;
    oldestCacheTime: number;
  }>;
}
```

### 3.2 Database Schema

```typescript
// src/modules/storage/indexeddb/schema.ts

export const DB_NAME = 'PersonalPictureDB';
export const DB_VERSION = 1;

export const STORES = {
  PHOTOS: 'photos',
} as const;

export const dbSchema = {
  name: DB_NAME,
  version: DB_VERSION,
  stores: [
    {
      name: STORES.PHOTOS,
      options: { keyPath: 'id' },
      indexes: [
        { name: 'cachedAt', keyPath: 'cacheStatus.cachedAt' },
        { name: 'source', keyPath: 'source' },
        { name: 'albumId', keyPath: 'albumId' },
      ],
    },
  ],
};
```

### 3.3 Implementation

```typescript
// src/modules/storage/indexeddb/indexedDBService.ts

import { openDB, IDBPDatabase } from 'idb';
import { DB_NAME, DB_VERSION, STORES, dbSchema } from './schema';
import type { Photo } from '@/shared/types';

const MAX_CACHED_PHOTOS = 1000;
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 天

export class IndexedDBService implements IndexedDBService {
  private db: IDBPDatabase | null = null;

  async initialize(): Promise<void> {
    this.db = await openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        // 建立 photos store
        const photoStore = db.createObjectStore(STORES.PHOTOS, {
          keyPath: 'id',
        });
        photoStore.createIndex('cachedAt', 'cacheStatus.cachedAt');
        photoStore.createIndex('source', 'source');
        photoStore.createIndex('albumId', 'albumId');
      },
    });
  }

  private ensureDB(): IDBPDatabase {
    if (!this.db) throw new Error('Database not initialized');
    return this.db;
  }

  // ========== Cache Operations ==========
  async cachePhoto(photo: Photo): Promise<void> {
    const db = this.ensureDB();
    const photoWithCache = {
      ...photo,
      cacheStatus: {
        thumbnailCached: true,
        cachedAt: Date.now(),
      },
    };
    await db.put(STORES.PHOTOS, photoWithCache);
  }

  async getCachedPhoto(photoId: string): Promise<Photo | null> {
    const db = this.ensureDB();
    const photo = await db.get(STORES.PHOTOS, photoId);
    return photo || null;
  }

  async cachePhotos(photos: Photo[]): Promise<void> {
    const db = this.ensureDB();
    const tx = db.transaction(STORES.PHOTOS, 'readwrite');

    await Promise.all(
      photos.map((photo) =>
        tx.store.put({
          ...photo,
          cacheStatus: {
            thumbnailCached: true,
            cachedAt: Date.now(),
          },
        })
      )
    );

    await tx.done;
  }

  async getAllCachedPhotos(): Promise<Photo[]> {
    const db = this.ensureDB();
    return db.getAll(STORES.PHOTOS);
  }

  async deleteCachedPhoto(photoId: string): Promise<void> {
    const db = this.ensureDB();
    await db.delete(STORES.PHOTOS, photoId);
  }

  // ========== Cleanup ==========
  async cleanup(): Promise<{ deleted: number }> {
    const db = this.ensureDB();
    const allPhotos = await db.getAll(STORES.PHOTOS);

    let deletedCount = 0;

    // 1. 刪除過期快取 (TTL)
    const expiredTime = Date.now() - CACHE_TTL_MS;
    const expiredPhotos = allPhotos.filter(
      (p) => p.cacheStatus.cachedAt < expiredTime
    );

    for (const photo of expiredPhotos) {
      await db.delete(STORES.PHOTOS, photo.id);
      deletedCount++;
    }

    // 2. 限制快取數量 (LRU)
    const remainingPhotos = allPhotos.filter(
      (p) => p.cacheStatus.cachedAt >= expiredTime
    );

    if (remainingPhotos.length > MAX_CACHED_PHOTOS) {
      // 依快取時間排序
      remainingPhotos.sort(
        (a, b) => a.cacheStatus.cachedAt - b.cacheStatus.cachedAt
      );

      // 刪除最舊的
      const toDelete = remainingPhotos.slice(
        0,
        remainingPhotos.length - MAX_CACHED_PHOTOS
      );

      for (const photo of toDelete) {
        await db.delete(STORES.PHOTOS, photo.id);
        deletedCount++;
      }
    }

    return { deleted: deletedCount };
  }

  async clearAll(): Promise<void> {
    const db = this.ensureDB();
    await db.clear(STORES.PHOTOS);
  }

  // ========== Stats ==========
  async getStats() {
    const db = this.ensureDB();
    const allPhotos = await db.getAll(STORES.PHOTOS);

    const totalSize = allPhotos.reduce((sum, photo) => {
      return sum + new Blob([JSON.stringify(photo)]).size;
    }, 0);

    const cacheTimes = allPhotos.map((p) => p.cacheStatus.cachedAt);
    const oldestCacheTime = Math.min(...cacheTimes);

    return {
      totalCount: allPhotos.length,
      totalSize,
      oldestCacheTime,
    };
  }
}

// Singleton instance
export const indexedDBService = new IndexedDBService();
```

---

## 4. Usage Examples

### 4.1 Store Token

```typescript
// Login flow
const { setToken } = useTokenStore();

const handleLogin = async (googleResponse) => {
  setToken(
    googleResponse.access_token,
    googleResponse.expires_in // 通常 3600 秒
  );
};
```

### 4.2 Save User Preferences

```typescript
import { localStorageService } from '@/modules/storage';

const savePrefs = () => {
  localStorageService.savePreferences({
    theme: 'dark',
    language: 'zh-TW',
    gridColumns: { mobile: 2, tablet: 3, desktop: 4 },
    // ... 其他設定
  });
};
```

### 4.3 Cache Photos

```typescript
import { indexedDBService } from '@/modules/storage';

// 初始化 (在 App.tsx)
await indexedDBService.initialize();

// 快取相片
const photos = await fetchPhotosFromGoogle();
await indexedDBService.cachePhotos(photos);

// 讀取快取
const cachedPhoto = await indexedDBService.getCachedPhoto(photoId);
```

### 4.4 Clear All Data (Parent Control)

```typescript
const handleClearAllData = async () => {
  // 1. 清除 token
  useTokenStore.getState().clear();

  // 2. 清除 LocalStorage
  localStorageService.clearAll();

  // 3. 清空 IndexedDB
  await indexedDBService.clearAll();

  // 4. 導航至登入頁
  navigate('/login');
};
```

---

## 5. Storage Limits

| 儲存類型 | 大小限制 | 用途 | 清理策略 |
|---------|---------|------|---------|
| Memory | ~無限制 | OAuth tokens | 頁面重新整理清除 |
| LocalStorage | ~5-10 MB | 偏好設定、標籤 | 手動清除 |
| IndexedDB | ~50+ MB | 縮圖快取 | LRU (1000 張) + TTL (7 天) |

---

**Contract Version**: 1.0
**Last Updated**: 2025-11-05
