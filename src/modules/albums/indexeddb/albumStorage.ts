/**
 * Album Storage
 * 相簿資料儲存層，負責 IndexedDB CRUD 操作
 */

import { v4 as uuidv4 } from 'uuid';
import {
  AlbumRecord,
  ALBUM_DB_NAME,
  ALBUM_DB_VERSION,
  ALBUM_STORE_NAME,
} from './schema';

class AlbumStorage {
  private db: IDBDatabase | null = null;

  /**
   * 初始化 IndexedDB
   */
  async initialize(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(ALBUM_DB_NAME, ALBUM_DB_VERSION);

      request.onerror = () => {
        console.error('[AlbumStorage] Failed to open database:', request.error);
        reject(request.error);
      };

      request.onsuccess = () => {
        this.db = request.result;
        console.log('[AlbumStorage] Database initialized');
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        console.log(`[AlbumStorage] Upgrading DB from v${event.oldVersion} to v${event.newVersion}`);

        // 建立 albums store
        if (!db.objectStoreNames.contains(ALBUM_STORE_NAME)) {
          const store = db.createObjectStore(ALBUM_STORE_NAME, { keyPath: 'id' });
          store.createIndex('createdAt', 'createdAt', { unique: false });
          store.createIndex('updatedAt', 'updatedAt', { unique: false });
          console.log('[AlbumStorage] Created albums store');
        }
      };
    });
  }

  /**
   * 確保資料庫已初始化
   */
  private ensureInitialized(): void {
    if (!this.db) {
      throw new Error('[AlbumStorage] Database not initialized. Call initialize() first.');
    }
  }

  /**
   * 建立新相簿
   */
  async createAlbum(params: {
    name: string;
    description?: string;
    photoIds?: string[];
  }): Promise<AlbumRecord> {
    this.ensureInitialized();

    const now = Date.now();
    const album: AlbumRecord = {
      id: uuidv4(),
      name: params.name,
      description: params.description,
      photoIds: params.photoIds || [],
      createdAt: now,
      updatedAt: now,
    };

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([ALBUM_STORE_NAME], 'readwrite');
      const store = transaction.objectStore(ALBUM_STORE_NAME);
      const request = store.add(album);

      request.onsuccess = () => {
        console.log(`[AlbumStorage] Created album: ${album.name} (${album.id})`);
        resolve(album);
      };

      request.onerror = () => {
        console.error('[AlbumStorage] Failed to create album:', request.error);
        reject(request.error);
      };
    });
  }

  /**
   * 取得所有相簿
   */
  async getAllAlbums(): Promise<AlbumRecord[]> {
    this.ensureInitialized();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([ALBUM_STORE_NAME], 'readonly');
      const store = transaction.objectStore(ALBUM_STORE_NAME);
      const request = store.getAll();

      request.onsuccess = () => {
        const albums = request.result as AlbumRecord[];
        // 按建立時間排序（新到舊）
        albums.sort((a, b) => b.createdAt - a.createdAt);
        resolve(albums);
      };

      request.onerror = () => {
        console.error('[AlbumStorage] Failed to get all albums:', request.error);
        reject(request.error);
      };
    });
  }

  /**
   * 依 ID 取得相簿
   */
  async getAlbumById(id: string): Promise<AlbumRecord | null> {
    this.ensureInitialized();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([ALBUM_STORE_NAME], 'readonly');
      const store = transaction.objectStore(ALBUM_STORE_NAME);
      const request = store.get(id);

      request.onsuccess = () => {
        resolve(request.result || null);
      };

      request.onerror = () => {
        console.error('[AlbumStorage] Failed to get album:', request.error);
        reject(request.error);
      };
    });
  }

  /**
   * 更新相簿
   */
  async updateAlbum(id: string, updates: Partial<Omit<AlbumRecord, 'id' | 'createdAt'>>): Promise<AlbumRecord> {
    this.ensureInitialized();

    const existingAlbum = await this.getAlbumById(id);
    if (!existingAlbum) {
      throw new Error(`[AlbumStorage] Album not found: ${id}`);
    }

    const updatedAlbum: AlbumRecord = {
      ...existingAlbum,
      ...updates,
      updatedAt: Date.now(),
    };

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([ALBUM_STORE_NAME], 'readwrite');
      const store = transaction.objectStore(ALBUM_STORE_NAME);
      const request = store.put(updatedAlbum);

      request.onsuccess = () => {
        console.log(`[AlbumStorage] Updated album: ${id}`);
        resolve(updatedAlbum);
      };

      request.onerror = () => {
        console.error('[AlbumStorage] Failed to update album:', request.error);
        reject(request.error);
      };
    });
  }

  /**
   * 刪除相簿
   */
  async deleteAlbum(id: string): Promise<void> {
    this.ensureInitialized();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([ALBUM_STORE_NAME], 'readwrite');
      const store = transaction.objectStore(ALBUM_STORE_NAME);
      const request = store.delete(id);

      request.onsuccess = () => {
        console.log(`[AlbumStorage] Deleted album: ${id}`);
        resolve();
      };

      request.onerror = () => {
        console.error('[AlbumStorage] Failed to delete album:', request.error);
        reject(request.error);
      };
    });
  }

  /**
   * 新增相片到相簿
   */
  async addPhotoToAlbum(albumId: string, photoId: string): Promise<AlbumRecord> {
    const album = await this.getAlbumById(albumId);
    if (!album) {
      throw new Error(`[AlbumStorage] Album not found: ${albumId}`);
    }

    // 避免重複加入
    if (album.photoIds.includes(photoId)) {
      console.log(`[AlbumStorage] Photo ${photoId} already in album ${albumId}`);
      return album;
    }

    const updatedPhotoIds = [...album.photoIds, photoId];
    return this.updateAlbum(albumId, { photoIds: updatedPhotoIds });
  }

  /**
   * 從相簿移除相片
   */
  async removePhotoFromAlbum(albumId: string, photoId: string): Promise<AlbumRecord> {
    const album = await this.getAlbumById(albumId);
    if (!album) {
      throw new Error(`[AlbumStorage] Album not found: ${albumId}`);
    }

    const updatedPhotoIds = album.photoIds.filter((id) => id !== photoId);
    return this.updateAlbum(albumId, { photoIds: updatedPhotoIds });
  }

  /**
   * 取得包含特定相片的所有相簿
   */
  async getAlbumsByPhotoId(photoId: string): Promise<AlbumRecord[]> {
    const allAlbums = await this.getAllAlbums();
    return allAlbums.filter((album) => album.photoIds.includes(photoId));
  }

  /**
   * 清除所有相簿（測試用）
   */
  async clearAllAlbums(): Promise<void> {
    this.ensureInitialized();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([ALBUM_STORE_NAME], 'readwrite');
      const store = transaction.objectStore(ALBUM_STORE_NAME);
      const request = store.clear();

      request.onsuccess = () => {
        console.log('[AlbumStorage] Cleared all albums');
        resolve();
      };

      request.onerror = () => {
        console.error('[AlbumStorage] Failed to clear albums:', request.error);
        reject(request.error);
      };
    });
  }

  /**
   * 清空所有相簿中的照片關聯（保留相簿本身）
   */
  async clearAllPhotoRelations(): Promise<void> {
    this.ensureInitialized();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([ALBUM_STORE_NAME], 'readwrite');
      const store = transaction.objectStore(ALBUM_STORE_NAME);
      const request = store.getAll();

      request.onsuccess = () => {
        const albums = request.result as AlbumRecord[];
        const updatePromises = albums.map(album => {
          return new Promise<void>((res, rej) => {
            // 清空每個相簿的 photoIds
            album.photoIds = [];
            album.updatedAt = Date.now();
            const updateReq = store.put(album);
            updateReq.onsuccess = () => res();
            updateReq.onerror = () => rej(updateReq.error);
          });
        });

        Promise.all(updatePromises)
          .then(() => {
            console.log('[AlbumStorage] Cleared all photo relations from albums');
            resolve();
          })
          .catch(reject);
      };

      request.onerror = () => {
        console.error('[AlbumStorage] Failed to clear photo relations:', request.error);
        reject(request.error);
      };
    });
  }
}

// 匯出單例實例
export const albumStorage = new AlbumStorage();
