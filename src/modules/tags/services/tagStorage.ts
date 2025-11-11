/**
 * Tag Storage Service
 * 獨立的標籤儲存服務，不依賴 Photo Storage
 *
 * 設計原則：
 * 1. 只管理標籤資料，不管理相片資料
 * 2. 提供標籤的 CRUD 操作
 * 3. 通過 photo-tag 關聯表管理多對多關係
 */

import { openDB, IDBPDatabase } from 'idb';
import { Tag, getRandomTagColor } from '../types';
import { PRESET_TAGS, toTag } from '../presets';
import { photoStorage } from '@/modules/storage/indexeddb/photoStorage';

const DB_NAME = 'PersonalPictureDB'; // 使用相同的 DB
// 使用比目前 photoStorage(schema.ts) 更高一個版本號來觸發一次性 upgrade，
// 以建立標籤相關 stores，避免每次載入皆因較低版本造成 VersionError fallback。
// 目前 photoStorage 的 DB_VERSION = 4（schema.ts），因此這裡使用 5。
// 後續若統一由單一 schema 管理版本，可再整合並移除這個額外提升。
const DB_VERSION = 5; // 請勿降版，若需重建請手動刪除 IndexedDB
const TAG_STORE = 'tags';
const PHOTO_TAG_STORE = 'photo_tags'; // 關聯表

interface PhotoTag {
  id: string; // `${photoId}_${tagId}`
  photoId: string;
  tagId: string;
  createdAt: number;
}

class TagStorage {
  private db: IDBPDatabase | null = null;
  private initPromise: Promise<void> | null = null;
  isInitialized(): boolean { return this.db !== null; }

  /**
   * 檢查並在非升級情況下（無 VersionError, 無 version bump）也能自我修復缺失的 stores。
   * 過去只有在 VersionError fallback 時才會做 recovery，若在 v5 之前曾被其它模組刪掉 stores，
   * 而版本已經與程式碼一致，upgrade callback 不會再觸發，導致缺少 stores 而報錯。
   */
  private async ensureStores(): Promise<void> {
    if (!this.db) return;
    const missing: string[] = [];
    if (!this.db.objectStoreNames.contains(TAG_STORE)) missing.push(TAG_STORE);
    if (!this.db.objectStoreNames.contains(PHOTO_TAG_STORE)) missing.push(PHOTO_TAG_STORE);
    if (missing.length === 0) return;

    const recoveryVersion = this.db.version + 1; // 透過 +1 觸發 upgrade
    console.warn(`[TagStorage] Detected missing stores without VersionError (${missing.join(', ')}). Performing self-heal upgrade to v${recoveryVersion}.`);
    this.db.close();
    this.db = await openDB(DB_NAME, recoveryVersion, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(TAG_STORE)) {
          const tagStore = db.createObjectStore(TAG_STORE, { keyPath: 'id' });
          tagStore.createIndex('name', 'name', { unique: true });
          tagStore.createIndex('createdAt', 'createdAt');
          console.log('[TagStorage] Self-heal: Created tags store');
        }
        if (!db.objectStoreNames.contains(PHOTO_TAG_STORE)) {
          const photoTagStore = db.createObjectStore(PHOTO_TAG_STORE, { keyPath: 'id' });
          photoTagStore.createIndex('photoId', 'photoId');
          photoTagStore.createIndex('tagId', 'tagId');
          photoTagStore.createIndex('createdAt', 'createdAt');
          console.log('[TagStorage] Self-heal: Created photo_tags store');
        }
      }
    });
  }

  /**
   * 初始化資料庫（升級 schema）
   */
  async initialize(): Promise<void> {
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        this.db = await openDB(DB_NAME, DB_VERSION, {
          upgrade(db, oldVersion, newVersion) {
            console.log(`[TagStorage] Upgrading DB from v${oldVersion} to v${newVersion}`);

            // 建立 tags store
            if (!db.objectStoreNames.contains(TAG_STORE)) {
              const tagStore = db.createObjectStore(TAG_STORE, { keyPath: 'id' });
              tagStore.createIndex('name', 'name', { unique: true });
              tagStore.createIndex('createdAt', 'createdAt');
              console.log('[TagStorage] Created tags store');
            }

            // 建立 photo_tags 關聯表
            if (!db.objectStoreNames.contains(PHOTO_TAG_STORE)) {
              const photoTagStore = db.createObjectStore(PHOTO_TAG_STORE, { keyPath: 'id' });
              photoTagStore.createIndex('photoId', 'photoId');
              photoTagStore.createIndex('tagId', 'tagId');
              photoTagStore.createIndex('createdAt', 'createdAt');
              console.log('[TagStorage] Created photo_tags store');
            }
          },
        });
  // 升級階段成功後再做一次健檢（處理「同版本但仍缺 store」情況）
  await this.ensureStores();
  console.log('[TagStorage] Initialized; stores=', Array.from(this.db.objectStoreNames));
  await this.seedIfEmpty();
      } catch (err: any) {
        if (err?.name === 'VersionError') {
          console.warn('[TagStorage] VersionError: fallback to existing DB version (no downgrade).');
          // 使用現有版本，不指定 version，避免降版；若 schema 變更不相容需手動刪除 DB。
          this.db = await openDB(DB_NAME);
          const missingStores: string[] = [];
          if (!this.db.objectStoreNames.contains(TAG_STORE)) missingStores.push(TAG_STORE);
          if (!this.db.objectStoreNames.contains(PHOTO_TAG_STORE)) missingStores.push(PHOTO_TAG_STORE);
          if (missingStores.length) {
            const recoveryVersion = this.db.version + 1;
            console.warn(`[TagStorage] Missing stores (${missingStores.join(', ')}). Performing recovery upgrade to v${recoveryVersion}.`);
            this.db.close();
            this.db = await openDB(DB_NAME, recoveryVersion, {
              upgrade(db) {
                if (!db.objectStoreNames.contains(TAG_STORE)) {
                  const tagStore = db.createObjectStore(TAG_STORE, { keyPath: 'id' });
                  tagStore.createIndex('name', 'name', { unique: true });
                  tagStore.createIndex('createdAt', 'createdAt');
                  console.log('[TagStorage] Recovery: Created tags store');
                }
                if (!db.objectStoreNames.contains(PHOTO_TAG_STORE)) {
                  const photoTagStore = db.createObjectStore(PHOTO_TAG_STORE, { keyPath: 'id' });
                  photoTagStore.createIndex('photoId', 'photoId');
                  photoTagStore.createIndex('tagId', 'tagId');
                  photoTagStore.createIndex('createdAt', 'createdAt');
                  console.log('[TagStorage] Recovery: Created photo_tags store');
                }
              }
            });
          }
          // fallback 完成後仍再次健檢，以防 race 導致仍缺
          await this.ensureStores();
          await this.seedIfEmpty();
        } else {
          console.error('[TagStorage] 初始化失敗:', err);
          throw err;
        }
      }
    })();

    return this.initPromise;
  }

  /**
   * 若目前沒有任何標籤，匯入預設 10 個核心標籤。
   * 僅在空集合時執行，不覆蓋使用者自訂；若部分存在則只補缺少的。
   */
  private async seedIfEmpty(): Promise<void> {
    if (!this.db) return;
    try {
      const existing = await this.db.getAll(TAG_STORE).catch(() => [] as Tag[]);
      if (!existing || existing.length === 0) {
        const tx = this.db.transaction(TAG_STORE, 'readwrite');
        for (const def of PRESET_TAGS) {
          try {
            await tx.store.add(toTag(def));
          } catch (e: any) {
            if (e?.name !== 'ConstraintError') throw e;
          }
        }
        await tx.done;
        console.log(`[TagStorage] Seeded ${PRESET_TAGS.length} preset tags.`);
      } else {
        // 補齊缺漏的 preset（依 id 比對）
        const existingIds = new Set(existing.map(t => t.id));
        const missing = PRESET_TAGS.filter(p => !existingIds.has(p.id));
        if (missing.length) {
          const tx = this.db.transaction(TAG_STORE, 'readwrite');
            for (const def of missing) {
              try { await tx.store.add(toTag(def)); } catch {/* ignore */}
            }
          await tx.done;
          console.log(`[TagStorage] Added missing preset tags: ${missing.map(m=>m.id).join(', ')}`);
        }
      }
    } catch (err) {
      console.warn('[TagStorage] Seed preset tags failed:', err);
    }
  }

  private ensureInitialized() {
    if (!this.db) {
      throw new Error('[TagStorage] Database not initialized. Call initialize() first.');
    }
  }

  /**
   * 建立新標籤
   */
  async createTag(name: string, color?: string): Promise<Tag> {
    if (!this.db) {
      // 嘗試自動初始化一次（避免呼叫方忘記先 initialize）
      try {
        await this.initialize();
      } catch (err) {
        throw new Error('[TagStorage] 初始化失敗，無法建立標籤');
      }
    }
    this.ensureInitialized();
    const trimmed = name.trim();
    if (!trimmed) {
      throw new Error('Tag name cannot be empty');
    }

    const tag: Tag = {
      id: `tag_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      name: trimmed,
      color: color || getRandomTagColor(),
      createdAt: Date.now(),
      photoCount: 0,
    };

    try {
      console.debug('[TagStorage][createTag] attempting add', { name: trimmed });
      await this.db!.add(TAG_STORE, tag);
      console.log('[TagStorage] Created tag:', tag.name, 'id=', tag.id);
      return tag;
    } catch (err: any) {
      if (err?.name === 'NotFoundError') {
        console.warn('[TagStorage][createTag] store missing at runtime, attempting self-heal + retry');
        await this.ensureStores();
        try {
          await this.db!.add(TAG_STORE, tag);
          console.log('[TagStorage] Created tag after self-heal:', tag.name, 'id=', tag.id);
          return tag;
        } catch (retryErr) {
          console.error('[TagStorage][createTag] retry failed', retryErr);
          throw retryErr;
        }
      }
      if (err?.name === 'ConstraintError') {
        // Duplicate name: return existing tag (id may differ) for idempotent behavior
        const tx = this.db!.transaction(TAG_STORE, 'readonly');
        const index = tx.store.index('name');
        const existing = await index.get(trimmed);
        if (existing) {
          console.log('[TagStorage] Tag already exists, returning existing:', trimmed, 'existingId=', existing.id);
          return {
            ...existing,
            photoCount: await this.getPhotoCountForTag(existing.id),
          } as Tag;
        }
      }
      console.error('[TagStorage][createTag] failed', err);
      throw err;
    }
  }

  /**
   * 取得所有標籤
   */
  async getAllTags(): Promise<Tag[]> {
    if (!this.db) {
      await this.initialize().catch(() => {
        throw new Error('[TagStorage] 初始化失敗，無法讀取標籤');
      });
    }
    this.ensureInitialized();
    const tags = await this.db!.getAll(TAG_STORE);

    // 更新每個標籤的 photoCount
    const updatedTags = await Promise.all(
      tags.map(async (tag) => ({
        ...tag,
        photoCount: await this.getPhotoCountForTag(tag.id),
      }))
    );

    return updatedTags;
  }

  /**
   * 根據 ID 取得標籤
   */
  async getTagById(id: string): Promise<Tag | undefined> {
    if (!this.db) {
      await this.initialize().catch(() => {
        throw new Error('[TagStorage] 初始化失敗，無法讀取標籤');
      });
    }
    this.ensureInitialized();
    const tag = await this.db!.get(TAG_STORE, id);
    if (!tag) return undefined;

    return {
      ...tag,
      photoCount: await this.getPhotoCountForTag(id),
    };
  }

  /**
   * 更新標籤
   */
  async updateTag(id: string, updates: Partial<Omit<Tag, 'id' | 'createdAt'>>): Promise<void> {
    this.ensureInitialized();
    const tag = await this.db!.get(TAG_STORE, id);
    if (!tag) throw new Error(`Tag ${id} not found`);

    const updatedTag = { ...tag, ...updates };
    await this.db!.put(TAG_STORE, updatedTag);
    console.log('[TagStorage] Updated tag:', id);
  }

  /**
   * 刪除標籤（同時刪除所有關聯）
   */
  async deleteTag(id: string): Promise<void> {
    this.ensureInitialized();

    // 刪除所有 photo-tag 關聯
    const photoTags = await this.getPhotoTagsByTagId(id);
    const tx = this.db!.transaction(PHOTO_TAG_STORE, 'readwrite');
    await Promise.all(photoTags.map((pt) => tx.store.delete(pt.id)));
    await tx.done;

    // 刪除標籤
    await this.db!.delete(TAG_STORE, id);
    console.log('[TagStorage] Deleted tag:', id);
  }

  /**
   * 為相片添加標籤
   */
  async addTagToPhoto(photoId: string, tagId: string): Promise<void> {
    this.ensureInitialized();

    const photoTag: PhotoTag = {
      id: `${photoId}_${tagId}`,
      photoId,
      tagId,
      createdAt: Date.now(),
    };

    try {
      await this.db!.add(PHOTO_TAG_STORE, photoTag);
      console.log('[TagStorage] Added tag to photo:', { photoId, tagId });
    } catch (err) {
      // 如果已存在，忽略錯誤
      if ((err as Error).name !== 'ConstraintError') {
        throw err;
      }
    }

    // 同步更新 PhotoStorage 內的 PhotoRecord.tags（使用標籤名稱供現有篩選邏輯使用）
      try {
        const tag = await this.db!.get(TAG_STORE, tagId);
        if (tag) {
          await photoStorage.initialize().catch(() => {/* ignore init error */});
          const photo = await photoStorage.getPhoto(photoId);
          // 使用 tag.id 儲存於 PhotoRecord.tags，維持資料一致性（ID 作為主鍵）
          if (photo && !photo.tags.includes(tag.id)) {
            await photoStorage.addTag(photoId, tag.id);
            console.debug('[TagStorage] Synced tag ID to photoStorage', { photoId, tagId: tag.id });
          }
        }
      } catch (syncErr) {
        console.warn('[TagStorage] Failed to sync tag to photoStorage', syncErr);
      }
  }

  /**
   * 從相片移除標籤
   */
  async removeTagFromPhoto(photoId: string, tagId: string): Promise<void> {
    this.ensureInitialized();
    const id = `${photoId}_${tagId}`;
    await this.db!.delete(PHOTO_TAG_STORE, id);
    console.log('[TagStorage] Removed tag from photo:', { photoId, tagId });
    // 同步移除 PhotoStorage 內的標籤名稱
      try {
        const tag = await this.db!.get(TAG_STORE, tagId);
        if (tag) {
          await photoStorage.initialize().catch(() => {/* ignore */});
          const photo = await photoStorage.getPhoto(photoId);
          if (photo && photo.tags.includes(tag.id)) {
            await photoStorage.removeTag(photoId, tag.id);
            console.debug('[TagStorage] Synced tag ID removal from photoStorage', { photoId, tagId: tag.id });
          }
        }
      } catch (removeSyncErr) {
        console.warn('[TagStorage] Failed to sync tag removal to photoStorage', removeSyncErr);
      }
  }

  /**
   * 取得相片的所有標籤
   */
  async getTagsForPhoto(photoId: string): Promise<Tag[]> {
    this.ensureInitialized();
    const photoTags = await this.getPhotoTagsByPhotoId(photoId);
    const tagIds = photoTags.map((pt) => pt.tagId);

    const tags = await Promise.all(
      tagIds.map(async (tagId) => {
        const tag = await this.db!.get(TAG_STORE, tagId);
        if (!tag) return null;
        return {
          ...tag,
          photoCount: await this.getPhotoCountForTag(tagId),
        };
      })
    );

    return tags.filter((tag): tag is Tag => tag !== null);
  }

  /**
   * 取得擁有特定標籤的所有相片 ID
   */
  async getPhotosForTag(tagId: string): Promise<string[]> {
    this.ensureInitialized();
    const photoTags = await this.getPhotoTagsByTagId(tagId);
    return photoTags.map((pt) => pt.photoId);
  }

  /**
   * 取得某標籤的相片數量
   */
  private async getPhotoCountForTag(tagId: string): Promise<number> {
    const photoTags = await this.getPhotoTagsByTagId(tagId);
    return photoTags.length;
  }

  /**
   * 根據 photoId 取得 photo-tag 關聯
   */
  private async getPhotoTagsByPhotoId(photoId: string): Promise<PhotoTag[]> {
    this.ensureInitialized();
    const index = this.db!.transaction(PHOTO_TAG_STORE).store.index('photoId');
    return await index.getAll(photoId);
  }

  /**
   * 根據 tagId 取得 photo-tag 關聯
   */
  private async getPhotoTagsByTagId(tagId: string): Promise<PhotoTag[]> {
    this.ensureInitialized();
    const index = this.db!.transaction(PHOTO_TAG_STORE).store.index('tagId');
    return await index.getAll(tagId);
  }

  /**
   * 批次為相片添加標籤
   */
  async addTagsToPhoto(photoId: string, tagIds: string[]): Promise<void> {
    await Promise.all(tagIds.map((tagId) => this.addTagToPhoto(photoId, tagId)));
  }

  /**
   * 批次從相片移除標籤
   */
  async removeTagsFromPhoto(photoId: string, tagIds: string[]): Promise<void> {
    await Promise.all(tagIds.map((tagId) => this.removeTagFromPhoto(photoId, tagId)));
  }

  /**
   * 清空所有標籤資料
   */
  async clearAllTags(): Promise<void> {
    this.ensureInitialized();
    const tx = this.db!.transaction([TAG_STORE, PHOTO_TAG_STORE], 'readwrite');
    await tx.objectStore(TAG_STORE).clear();
    await tx.objectStore(PHOTO_TAG_STORE).clear();
    await tx.done;
    console.log('[TagStorage] Cleared all tags');
  }
}

export const tagStorage = new TagStorage();
