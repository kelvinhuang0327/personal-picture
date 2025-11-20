/**
 * IndexedDB Photo Storage Service
 * 負責原圖與縮圖的 CRUD 操作
 */

import { openDB, IDBPDatabase } from 'idb';
import { DB_NAME, DB_VERSION, STORES, PhotoRecord } from './schema';
// 為了在核心 upgrade 階段保護跨模組共用的標籤 stores，於此備援建立（若尚未存在）
const TAG_STORE = 'tags';
const PHOTO_TAG_STORE = 'photo_tags';
const TAG_RULE_STORE = 'tag_rules';

class PhotoStorage {
  private db: IDBPDatabase | null = null;
  private initPromise: Promise<void> | null = null;

  /**
   * 回傳是否已完成初始化（DB 已開啟）
   */
  isInitialized(): boolean {
    return this.db !== null;
  }

  /**
   * 初始化資料庫
   */
  async initialize(): Promise<void> {
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        this.db = await openDB(DB_NAME, DB_VERSION, {
          upgrade(db, oldVersion, newVersion, transaction) {
            console.log(
              `[PhotoStorage] Upgrading DB from v${oldVersion} to v${newVersion}`
            );

            // 過去會刪除所有未列於 STORES 的 object store，
            // 這會意外移除其它模組（如 TagStorage, AlbumStorage, FaceStorage）建立的 store。
            // 改為僅刪除已知的「廢棄 / 舊前綴」 store，確保跨模組共用同一 DB 安全。
            const DEPRECATED_PREFIXES = ['legacy_', 'tmp_'];
            const storeNames = Array.from(db.objectStoreNames);
            storeNames.forEach((name) => {
              if (DEPRECATED_PREFIXES.some(p => name.startsWith(p))) {
                console.warn(`[PhotoStorage] Removing deprecated store: ${name}`);
                db.deleteObjectStore(name);
              }
            });

            // 建立 photos store
            if (!db.objectStoreNames.contains(STORES.PHOTOS)) {
              const photoStore = db.createObjectStore(STORES.PHOTOS, {
                keyPath: 'id',
              });
              photoStore.createIndex('uploadedAt', 'uploadedAt');
              photoStore.createIndex('mimeType', 'mimeType');
              photoStore.createIndex('isFavorite', 'isFavorite');
              photoStore.createIndex('tags', 'tags', { multiEntry: true });
              photoStore.createIndex('fileHash', 'fileHash');
            } else {
              // 如果 store 已存在，檢查是否需要添加 fileHash 索引
              const photoStore = transaction.objectStore(STORES.PHOTOS);
              if (!photoStore.indexNames.contains('fileHash')) {
                photoStore.createIndex('fileHash', 'fileHash');
                console.log('[PhotoStorage] Added fileHash index to existing store');
              }
            }

            // 建立 metadata store
            if (!db.objectStoreNames.contains(STORES.METADATA)) {
              db.createObjectStore(STORES.METADATA, { keyPath: 'key' });
            }

            // 確保標籤相關 stores 存在（若 TagStorage 尚未初始化或曾被早期版本誤刪）
            if (!db.objectStoreNames.contains(TAG_STORE)) {
              const tagStore = db.createObjectStore(TAG_STORE, { keyPath: 'id' });
              tagStore.createIndex('name', 'name', { unique: true });
              tagStore.createIndex('createdAt', 'createdAt');
              console.log('[PhotoStorage] Ensured tags store');
            }
            if (!db.objectStoreNames.contains(PHOTO_TAG_STORE)) {
              const photoTagStore = db.createObjectStore(PHOTO_TAG_STORE, { keyPath: 'id' });
              photoTagStore.createIndex('photoId', 'photoId');
              photoTagStore.createIndex('tagId', 'tagId');
              photoTagStore.createIndex('createdAt', 'createdAt');
              console.log('[PhotoStorage] Ensured photo_tags store');
            }
            // v7: 確保 tag_rules store 存在（用於自訂標籤規則）
            if (!db.objectStoreNames.contains(TAG_RULE_STORE)) {
              const tagRuleStore = db.createObjectStore(TAG_RULE_STORE, { keyPath: 'id' });
              tagRuleStore.createIndex('priority', 'priority');
              tagRuleStore.createIndex('enabled', 'enabled');
              tagRuleStore.createIndex('tagName', 'tagName');
              console.log('[PhotoStorage] Ensured tag_rules store');
            }
          },
        });
        console.log('[PhotoStorage] DB initialized successfully');
        // --- 資料一致性修復：若早期版本曾將 tags 儲存為「標籤名稱」而非 ID，進行一次性轉換 ---
        try {
          const dbRef = this.db;
          if (dbRef) {
            const allTagsStore = dbRef.transaction('tags').store;
            const allTags = await allTagsStore.getAll();
            const nameToId = new Map<string, string>();
            allTags.forEach((t: any) => { if (t?.name && t?.id) nameToId.set(t.name, t.id); });
            const photos = await dbRef.getAll(STORES.PHOTOS);
            const toFix = photos.filter(p => Array.isArray(p.tags) && p.tags.some((tagVal: string) => !tagVal.startsWith('tag_')));
            if (toFix.length) {
              console.warn(`[PhotoStorage] Detected ${toFix.length} photo(s) with legacy tag names; performing ID migration.`);
              const tx = dbRef.transaction(STORES.PHOTOS, 'readwrite');
              for (const legacy of toFix) {
                const migratedTags = legacy.tags.map((val: string) => {
                  if (val.startsWith('tag_')) return val; // already ID
                  const id = nameToId.get(val);
                  return id || val; // 如果找不到對應 ID，保留原值以免資料遺失
                });
                await tx.store.put({ ...legacy, tags: migratedTags });
              }
              await tx.done;
              console.log('[PhotoStorage] Tag ID migration completed.');
            }
          }
        } catch (migErr) {
          console.warn('[PhotoStorage] Tag ID migration skipped due to error:', migErr);
        }
      } catch (err: any) {
        if (err?.name === 'VersionError') {
          // 當前程式碼的 DB_VERSION 低於現有資料庫版本（多半是開發時手動調低）
          // 以相容模式重新開啟既有版本，避免整個功能失效。若需降版 schema，應手動清除 DB。
          console.warn(
            '[PhotoStorage] VersionError: 使用 fallback 開啟既有版本（不執行降版 upgrade）。請考慮將 DB_VERSION 調回 >= 既有版本或手動刪除舊 DB。'
          );
          this.db = await openDB(DB_NAME); // 不指定版本 → 直接使用現有版本
        } else {
          console.error('[PhotoStorage] 初始化失敗:', err);
          throw err;
        }
      }
    })();

    return this.initPromise;
  }

  private ensureDB(): IDBPDatabase {
    if (!this.db) throw new Error('Database not initialized. Call initialize() first.');
    return this.db;
  }

  /**
   * 新增相片
   */
  async addPhoto(photo: PhotoRecord): Promise<void> {
    const db = this.ensureDB();
    await db.put(STORES.PHOTOS, photo);
    console.log(`[PhotoStorage] Added photo: ${photo.id}`);
  }

  /**
   * 批次新增相片
   */
  async addPhotos(photos: PhotoRecord[]): Promise<void> {
    const db = this.ensureDB();
    const tx = db.transaction(STORES.PHOTOS, 'readwrite');

    await Promise.all(photos.map((photo) => tx.store.put(photo)));
    await tx.done;

    console.log(`[PhotoStorage] Added ${photos.length} photos`);
  }

  /**
   * 取得單一相片
   */
  async getPhoto(id: string): Promise<PhotoRecord | undefined> {
    const db = this.ensureDB();
    return db.get(STORES.PHOTOS, id);
  }

  /**
   * 取得所有相片（依上傳時間排序）
   */
  async getAllPhotos(order: 'asc' | 'desc' = 'desc'): Promise<PhotoRecord[]> {
    const db = this.ensureDB();
    const index = db.transaction(STORES.PHOTOS).store.index('uploadedAt');

    const photos = await index.getAll();

    return order === 'desc' ? photos.reverse() : photos;
  }

  /**
   * 依條件篩選相片
   */
  async filterPhotos(filter: {
    tags?: string[];
    favoritesOnly?: boolean;
    mimeTypePrefix?: string; // 'image/' or 'video/'
  }): Promise<PhotoRecord[]> {
    const db = this.ensureDB();
    let photos = await db.getAll(STORES.PHOTOS);

    // 篩選標籤
    if (filter.tags && filter.tags.length > 0) {
      photos = photos.filter((p) =>
        filter.tags!.some((tag) => p.tags.includes(tag))
      );
    }

    // 篩選收藏
    if (filter.favoritesOnly) {
      photos = photos.filter((p) => p.isFavorite);
    }

    // 篩選媒體類型
    if (filter.mimeTypePrefix) {
      photos = photos.filter((p) => p.mimeType.startsWith(filter.mimeTypePrefix!));
    }

    return photos.sort((a, b) => b.uploadedAt - a.uploadedAt);
  }

  /**
   * 更新相片資訊（標籤、收藏等）
   */
  async updatePhoto(
    id: string,
    updates: Partial<Omit<PhotoRecord, 'id' | 'file' | 'thumbnail'>>
  ): Promise<void> {
    const db = this.ensureDB();
    const photo = await this.getPhoto(id);

    if (!photo) {
      throw new Error(`Photo not found: ${id}`);
    }

    const updated = { ...photo, ...updates };
    await db.put(STORES.PHOTOS, updated);

    console.log(`[PhotoStorage] Updated photo: ${id}`);
  }

  /**
   * 切換收藏狀態
   */
  async toggleFavorite(id: string): Promise<boolean> {
    const photo = await this.getPhoto(id);
    if (!photo) throw new Error(`Photo not found: ${id}`);

    const newFavoriteState = !photo.isFavorite;
    await this.updatePhoto(id, { isFavorite: newFavoriteState });

    return newFavoriteState;
  }

  /**
   * 新增標籤
   */
  async addTag(id: string, tag: string): Promise<void> {
    const photo = await this.getPhoto(id);
    if (!photo) throw new Error(`Photo not found: ${id}`);

    if (!photo.tags.includes(tag)) {
      await this.updatePhoto(id, { tags: [...photo.tags, tag] });
    }
  }

  /**
   * 移除標籤
   */
  async removeTag(id: string, tag: string): Promise<void> {
    const photo = await this.getPhoto(id);
    if (!photo) throw new Error(`Photo not found: ${id}`);

    await this.updatePhoto(id, {
      tags: photo.tags.filter((t) => t !== tag),
    });
  }

  /**
   * 刪除相片
   */
  async deletePhoto(id: string): Promise<void> {
    const db = this.ensureDB();

    // 同步刪除關聯的臉部資料
    try {
      const { faceStorage } = await import('@/modules/face-recognition/indexeddb/faceStorage');
      await faceStorage.initialize();
      await faceStorage.deleteFacesByPhotoId(id);
      console.log(`[PhotoStorage] Deleted faces for photo: ${id}`);
    } catch (error) {
      console.warn(`[PhotoStorage] Failed to delete faces for photo ${id}:`, error);
    }

    await db.delete(STORES.PHOTOS, id);
    console.log(`[PhotoStorage] Deleted photo: ${id}`);
  }

  /**
   * 批次刪除相片
   */
  async deletePhotos(ids: string[]): Promise<void> {
    const db = this.ensureDB();

    // 同步刪除關聯的臉部資料
    try {
      const { faceStorage } = await import('@/modules/face-recognition/indexeddb/faceStorage');
      await faceStorage.initialize();
      for (const id of ids) {
        await faceStorage.deleteFacesByPhotoId(id);
      }
      console.log(`[PhotoStorage] Deleted faces for ${ids.length} photos`);
    } catch (error) {
      console.warn(`[PhotoStorage] Failed to delete faces for photos:`, error);
    }

    const tx = db.transaction(STORES.PHOTOS, 'readwrite');
    await Promise.all(ids.map((id) => tx.store.delete(id)));
    await tx.done;

    console.log(`[PhotoStorage] Deleted ${ids.length} photos`);
  }

  /**
   * 清空所有相片
   */
  async clearAll(): Promise<void> {
    const db = this.ensureDB();

    console.log('[PhotoStorage] Starting to clear all data...');

    // 1. 清空所有臉部資料（人物、臉部記錄）
    try {
      const { faceStorage } = await import('@/modules/face-recognition/indexeddb/faceStorage');
      await faceStorage.initialize();
      await faceStorage.clearAll();
      console.log('[PhotoStorage] ✓ Cleared all face data');
    } catch (error) {
      console.warn('[PhotoStorage] Failed to clear face data:', error);
    }

    // 2. 清空所有標籤關聯（保留標籤本身）
    try {
      const { tagStorage } = await import('@/modules/tags/services/tagStorage');
      await tagStorage.initialize();
      // 只清除照片-標籤關聯，不刪除標籤本身
      await tagStorage.clearAllPhotoTagRelations();
      console.log('[PhotoStorage] ✓ Cleared all photo-tag relations');
    } catch (error) {
      console.warn('[PhotoStorage] Failed to clear photo-tag relations:', error);
    }

    // 3. 清空相簿中的照片關聯
    try {
      const { albumStorage } = await import('@/modules/albums/indexeddb/albumStorage');
      await albumStorage.initialize();
      await albumStorage.clearAllPhotoRelations();
      console.log('[PhotoStorage] ✓ Cleared all album-photo relations');
    } catch (error) {
      console.warn('[PhotoStorage] Failed to clear album relations:', error);
    }

    // 4. 清空照片本身
    await db.clear(STORES.PHOTOS);
    console.log('[PhotoStorage] ✓ Cleared all photos');

    // 5. 清除瀏覽器快取中的 Blob URLs（防止記憶體洩漏）
    // 注意：這裡無法直接撤銷所有創建的 Blob URLs，
    // 但清空 IndexedDB 後，下次頁面重新載入時會自動清理
    console.log('[PhotoStorage] ✓ All data cleared successfully');
  }

  /**
   * 取得儲存統計
   */
  async getStats(): Promise<{
    totalCount: number;
    totalSize: number;
    photoCount: number;
    videoCount: number;
    favoriteCount: number;
  }> {
    const db = this.ensureDB();
    const photos = await db.getAll(STORES.PHOTOS);

    const totalSize = photos.reduce((sum, p) => sum + p.fileSize, 0);
    const photoCount = photos.filter((p) => p.mimeType.startsWith('image/')).length;
    const videoCount = photos.filter((p) => p.mimeType.startsWith('video/')).length;
    const favoriteCount = photos.filter((p) => p.isFavorite).length;

    return {
      totalCount: photos.length,
      totalSize,
      photoCount,
      videoCount,
      favoriteCount,
    };
  }

  /**
   * 檢查儲存配額
   */
  async checkQuota(): Promise<{
    usage: number;
    quota: number;
    percentUsed: number;
  }> {
    if (!navigator.storage || !navigator.storage.estimate) {
      return { usage: 0, quota: 0, percentUsed: 0 };
    }

    const estimate = await navigator.storage.estimate();
    const usage = estimate.usage || 0;
    const quota = estimate.quota || 0;
    const percentUsed = quota > 0 ? (usage / quota) * 100 : 0;

    return { usage, quota, percentUsed };
  }

  /**
   * 根據文件哈希檢查是否已存在
   */
  async findPhotoByHash(fileHash: string): Promise<PhotoRecord | undefined> {
    const db = this.ensureDB();
    const index = db.transaction(STORES.PHOTOS).store.index('fileHash');
    return await index.get(fileHash);
  }

  /**
   * 批次檢查文件哈希，返回已存在的哈希值
   */
  async findDuplicateHashes(fileHashes: string[]): Promise<string[]> {
    const db = this.ensureDB();
    const duplicates: string[] = [];

    const index = db.transaction(STORES.PHOTOS).store.index('fileHash');

    for (const hash of fileHashes) {
      const existing = await index.get(hash);
      if (existing) {
        duplicates.push(hash);
      }
    }

    return duplicates;
  }

  /**
   * 獲取有重複哈希的所有照片
   */
  async getDuplicatePhotos(): Promise<Map<string, PhotoRecord[]>> {
    const db = this.ensureDB();
    const photos = await db.getAll(STORES.PHOTOS);

    // 按哈希分組
    const hashGroups = new Map<string, PhotoRecord[]>();
    photos.forEach(photo => {
      if (photo.fileHash) {
        const group = hashGroups.get(photo.fileHash) || [];
        group.push(photo);
        hashGroups.set(photo.fileHash, group);
      }
    });

    // 只返回有重複的組
    const duplicates = new Map<string, PhotoRecord[]>();
    hashGroups.forEach((group, hash) => {
      if (group.length > 1) {
        duplicates.set(hash, group);
      }
    });

    return duplicates;
  }
}

// Singleton instance
export const photoStorage = new PhotoStorage();

// 模組載入時嘗試背景初始化，避免使用者極快速操作造成 race；失敗時僅記錄警告不阻斷互動
void photoStorage
  .initialize()
  .catch((err) => console.warn('[PhotoStorage] Auto init failed:', err));
