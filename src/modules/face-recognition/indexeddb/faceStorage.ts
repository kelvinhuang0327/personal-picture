/**
 * Face Storage (IndexedDB)
 * 儲存人臉檢測結果和人物資訊
 */

import { openDB, type IDBPDatabase } from 'idb';
import { v4 as uuidv4 } from 'uuid';
import type { PhotoFace, Person } from '../types';

const DB_NAME = 'FaceRecognitionDB';
const DB_VERSION = 2; // 升級版本以支援 descriptor 和 thumbnail

const STORES = {
  FACES: 'faces', // 儲存檢測到的人臉
  PEOPLE: 'people', // 儲存人物資訊
} as const;

class FaceStorage {
  private db: IDBPDatabase | null = null;
  private initPromise: Promise<void> | null = null;

  async initialize(): Promise<void> {
    if (this.db) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      console.log('[FaceStorage] Initializing database...');

      this.db = await openDB(DB_NAME, DB_VERSION, {
        upgrade(db, oldVersion) {
          console.log(`[FaceStorage] Upgrading DB from v${oldVersion} to v${DB_VERSION}`);

          // Faces store
          if (!db.objectStoreNames.contains(STORES.FACES)) {
            const faceStore = db.createObjectStore(STORES.FACES, { keyPath: 'id' });
            faceStore.createIndex('photoId', 'photoId', { unique: false });
            faceStore.createIndex('personId', 'personId', { unique: false });
            faceStore.createIndex('createdAt', 'createdAt', { unique: false });
            console.log('[FaceStorage] Created faces store');
          }

          // People store
          if (!db.objectStoreNames.contains(STORES.PEOPLE)) {
            const peopleStore = db.createObjectStore(STORES.PEOPLE, { keyPath: 'id' });
            peopleStore.createIndex('name', 'name', { unique: false });
            peopleStore.createIndex('createdAt', 'createdAt', { unique: false });
            console.log('[FaceStorage] Created people store');
          }
        },
      });

      console.log('[FaceStorage] Database initialized');
    })();

    return this.initPromise;
  }

  // ============ Faces CRUD ============

  /**
   * 儲存檢測到的人臉
   */
  async saveFace(photoFace: Omit<PhotoFace, 'id' | 'createdAt'>): Promise<PhotoFace> {
    await this.initialize();
    if (!this.db) throw new Error('Database not initialized');

    const face: PhotoFace = {
      ...photoFace,
      id: uuidv4(),
      createdAt: Date.now(),
    };

    await this.db.add(STORES.FACES, face);
    console.log('[FaceStorage] Saved face:', face.id);
    return face;
  }

  /**
   * 批次儲存人臉
   */
  async saveFaces(faces: Omit<PhotoFace, 'id' | 'createdAt'>[]): Promise<PhotoFace[]> {
    await this.initialize();
    if (!this.db) throw new Error('Database not initialized');

    const savedFaces: PhotoFace[] = [];
    const tx = this.db.transaction(STORES.FACES, 'readwrite');

    for (const faceData of faces) {
      const face: PhotoFace = {
        ...faceData,
        id: uuidv4(),
        createdAt: Date.now(),
      };
      await tx.store.add(face);
      savedFaces.push(face);
    }

    await tx.done;
    console.log(`[FaceStorage] Saved ${savedFaces.length} faces`);
    return savedFaces;
  }

  /**
   * 取得照片的所有人臉
   */
  async getFacesByPhotoId(photoId: string): Promise<PhotoFace[]> {
    await this.initialize();
    if (!this.db) throw new Error('Database not initialized');

    return this.db.getAllFromIndex(STORES.FACES, 'photoId', photoId);
  }

  /**
   * 取得所有人臉
   */
  async getAllFaces(): Promise<PhotoFace[]> {
    await this.initialize();
    if (!this.db) throw new Error('Database not initialized');

    return this.db.getAll(STORES.FACES);
  }

  /**
   * 取得未識別的人臉（沒有 personId）
   */
  async getUnidentifiedFaces(): Promise<PhotoFace[]> {
    await this.initialize();
    if (!this.db) throw new Error('Database not initialized');

    const allFaces = await this.db.getAll(STORES.FACES);
    return allFaces.filter((face) => !face.personId);
  }

  /**
   * 更新人臉的人物 ID
   */
  async updateFacePersonId(faceId: string, personId: string | undefined): Promise<void> {
    await this.initialize();
    if (!this.db) throw new Error('Database not initialized');

    const face = await this.db.get(STORES.FACES, faceId);
    if (!face) throw new Error(`Face not found: ${faceId}`);

    face.personId = personId;
    await this.db.put(STORES.FACES, face);
    console.log(`[FaceStorage] Updated face ${faceId} personId to ${personId}`);
  }

  /**
   * 刪除人臉
   */
  async deleteFace(faceId: string): Promise<void> {
    await this.initialize();
    if (!this.db) throw new Error('Database not initialized');

    await this.db.delete(STORES.FACES, faceId);
    console.log('[FaceStorage] Deleted face:', faceId);
  }

  /**
   * 刪除照片的所有人臉
   */
  async deleteFacesByPhotoId(photoId: string): Promise<void> {
    await this.initialize();
    if (!this.db) throw new Error('Database not initialized');

    const faces = await this.getFacesByPhotoId(photoId);
    const tx = this.db.transaction(STORES.FACES, 'readwrite');

    for (const face of faces) {
      await tx.store.delete(face.id);
    }

    await tx.done;
    console.log(`[FaceStorage] Deleted ${faces.length} faces for photo ${photoId}`);
  }

  // ============ People CRUD ============

  /**
   * 建立人物
   */
  async createPerson(name: string, faceIds: string[] = []): Promise<Person> {
    await this.initialize();
    if (!this.db) throw new Error('Database not initialized');

    const person: Person = {
      id: uuidv4(),
      name,
      faceIds,
      photoCount: 0,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    await this.db.add(STORES.PEOPLE, person);

    // 更新 faces 的 personId
    if (faceIds.length > 0) {
      const tx = this.db.transaction(STORES.FACES, 'readwrite');
      for (const faceId of faceIds) {
        const face = await tx.store.get(faceId);
        if (face) {
          face.personId = person.id;
          await tx.store.put(face);
        }
      }
      await tx.done;

      // 計算照片數量
      person.photoCount = await this.getPersonPhotoCount(person.id);
      await this.db.put(STORES.PEOPLE, person);
    }

    console.log('[FaceStorage] Created person:', person.name);
    return person;
  }

  /**
   * 取得所有人物
   */
  async getAllPeople(): Promise<Person[]> {
    await this.initialize();
    if (!this.db) throw new Error('Database not initialized');

    return this.db.getAll(STORES.PEOPLE);
  }

  /**
   * 取得人物
   */
  async getPerson(personId: string): Promise<Person | undefined> {
    await this.initialize();
    if (!this.db) throw new Error('Database not initialized');

    return this.db.get(STORES.PEOPLE, personId);
  }

  /**
   * 更新人物
   */
  async updatePerson(
    personId: string,
    updates: Partial<Omit<Person, 'id' | 'createdAt'>>
  ): Promise<Person> {
    await this.initialize();
    if (!this.db) throw new Error('Database not initialized');

    const person = await this.db.get(STORES.PEOPLE, personId);
    if (!person) throw new Error(`Person not found: ${personId}`);

    const updated: Person = {
      ...person,
      ...updates,
      updatedAt: Date.now(),
    };

    await this.db.put(STORES.PEOPLE, updated);
    console.log('[FaceStorage] Updated person:', personId);
    return updated;
  }

  /**
   * 刪除人物
   */
  async deletePerson(personId: string): Promise<void> {
    await this.initialize();
    if (!this.db) throw new Error('Database not initialized');

    // 移除所有關聯臉部的 personId
    const faces = await this.db.getAllFromIndex(STORES.FACES, 'personId', personId);
    const tx = this.db.transaction(STORES.FACES, 'readwrite');

    for (const face of faces) {
      face.personId = undefined;
      await tx.store.put(face);
    }

    await tx.done;

    // 刪除人物
    await this.db.delete(STORES.PEOPLE, personId);
    console.log('[FaceStorage] Deleted person:', personId);
  }

  /**
   * 新增臉部到人物
   */
  async addFaceToPerson(personId: string, faceId: string): Promise<void> {
    await this.initialize();
    if (!this.db) throw new Error('Database not initialized');

    const person = await this.db.get(STORES.PEOPLE, personId);
    if (!person) throw new Error(`Person not found: ${personId}`);

    // 更新 face first (so getPersonPhotoCount works correctly)
    await this.updateFacePersonId(faceId, personId);

    // 更新 person
    if (!person.faceIds.includes(faceId)) {
      person.faceIds.push(faceId);
      person.photoCount = await this.getPersonPhotoCount(personId);
      person.updatedAt = Date.now();
      await this.db.put(STORES.PEOPLE, person);
    }

    console.log(`[FaceStorage] Added face ${faceId} to person ${personId}`);
  }

  /**
   * 從人物移除臉部
   */
  async removeFaceFromPerson(personId: string, faceId: string): Promise<void> {
    await this.initialize();
    if (!this.db) throw new Error('Database not initialized');

    const person = await this.db.get(STORES.PEOPLE, personId);
    if (!person) throw new Error(`Person not found: ${personId}`);

    // 更新 face first (so getPersonPhotoCount works correctly)
    await this.updateFacePersonId(faceId, undefined);

    // 更新 person
    person.faceIds = person.faceIds.filter((id: string) => id !== faceId);
    person.photoCount = await this.getPersonPhotoCount(personId);
    person.updatedAt = Date.now();
    await this.db.put(STORES.PEOPLE, person);

    console.log(`[FaceStorage] Removed face ${faceId} from person ${personId}`);
  }

  /**
   * 計算人物出現在多少張照片中
   * 只計算真實存在的照片
   */
  private async getPersonPhotoCount(personId: string): Promise<number> {
    if (!this.db) return 0;

    const faces = await this.db.getAllFromIndex(STORES.FACES, 'personId', personId);
    const photoIds = new Set(faces.map((face) => face.photoId));

    // 驗證照片是否真實存在
    const { photoStorage } = await import('@/modules/storage/indexeddb/photoStorage');
    await photoStorage.initialize();

    let validPhotoCount = 0;
    for (const photoId of photoIds) {
      const photo = await photoStorage.getPhoto(photoId);
      if (photo) {
        validPhotoCount++;
      }
    }

    return validPhotoCount;
  }

  /**
   * 取得人物的所有臉部
   */
  async getPersonFaces(personId: string): Promise<PhotoFace[]> {
    await this.initialize();
    if (!this.db) throw new Error('Database not initialized');

    return this.db.getAllFromIndex(STORES.FACES, 'personId', personId);
  }

  /**
   * 清理孤立的臉部記錄（指向已刪除照片的臉部）
   * 返回清理的臉部數量
   */
  async cleanupOrphanedFaces(): Promise<number> {
    await this.initialize();
    if (!this.db) throw new Error('Database not initialized');

    console.log('[FaceStorage] Starting orphaned faces cleanup...');

    const { photoStorage } = await import('@/modules/storage/indexeddb/photoStorage');
    await photoStorage.initialize();

    const allFaces = await this.db.getAll(STORES.FACES);
    console.log(`[FaceStorage] Total faces in DB: ${allFaces.length}`);

    const orphanedFaceIds: string[] = [];

    // 檢查每個臉部的照片是否存在
    for (const face of allFaces) {
      const photo = await photoStorage.getPhoto(face.photoId);
      if (!photo) {
        console.log(`[FaceStorage] Found orphaned face ${face.id} pointing to missing photo ${face.photoId}, personId: ${face.personId || 'unidentified'}`);
        orphanedFaceIds.push(face.id);
      }
    }

    console.log(`[FaceStorage] Found ${orphanedFaceIds.length} orphaned faces to clean up`);

    // 刪除孤立的臉部記錄
    if (orphanedFaceIds.length > 0) {
      const tx = this.db.transaction(STORES.FACES, 'readwrite');
      for (const faceId of orphanedFaceIds) {
        await tx.store.delete(faceId);
        console.log(`[FaceStorage] Deleted orphaned face ${faceId}`);
      }
      await tx.done;

      // 更新所有人物的 faceIds 和 photoCount
      const people = await this.db.getAll(STORES.PEOPLE);
      for (const person of people) {
        // 移除孤立的 faceIds
        const validFaceIds = person.faceIds.filter((id: string) => !orphanedFaceIds.includes(id));
        if (validFaceIds.length !== person.faceIds.length) {
          console.log(`[FaceStorage] Updating person ${person.name}: removing ${person.faceIds.length - validFaceIds.length} orphaned faces`);
          person.faceIds = validFaceIds;
          person.photoCount = await this.getPersonPhotoCount(person.id);
          person.updatedAt = Date.now();
          await this.db.put(STORES.PEOPLE, person);
        }
      }

      console.log(`[FaceStorage] Cleaned up ${orphanedFaceIds.length} orphaned faces`);
    } else {
      console.log('[FaceStorage] No orphaned faces found');
    }

    return orphanedFaceIds.length;
  }

  /**
   * 清除所有資料（用於測試）
   */
  async clearAll(): Promise<void> {
    await this.initialize();
    if (!this.db) throw new Error('Database not initialized');

    await this.db.clear(STORES.FACES);
    await this.db.clear(STORES.PEOPLE);
    console.log('[FaceStorage] Cleared all data');
  }

  // ============ Face Descriptor & Thumbnail Utilities ============

  /**
   * 從原始照片裁切臉部縮圖
   * @param photoFile 原始照片 File/Blob
   * @param box 臉部邊界框 { x, y, width, height }
   * @returns 臉部縮圖 Blob
   */
  async extractFaceThumbnail(
    photoFile: Blob,
    box: { x: number; y: number; width: number; height: number }
  ): Promise<Blob> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(photoFile);

      img.onload = () => {
        try {
          // 建立 canvas 裁切臉部
          const canvas = document.createElement('canvas');
          const padding = 0.2; // 增加 20% 邊距避免裁太緊
          const expandedBox = {
            x: Math.max(0, box.x - box.width * padding),
            y: Math.max(0, box.y - box.height * padding),
            width: box.width * (1 + padding * 2),
            height: box.height * (1 + padding * 2),
          };

          // 設定固定大小 (例如 128x128)
          const targetSize = 128;
          canvas.width = targetSize;
          canvas.height = targetSize;

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Failed to get canvas context'));
            return;
          }

          // 裁切並縮放到固定大小
          ctx.drawImage(
            img,
            expandedBox.x,
            expandedBox.y,
            expandedBox.width,
            expandedBox.height,
            0,
            0,
            targetSize,
            targetSize
          );

          // 轉換為 Blob
          canvas.toBlob(
            (blob) => {
              URL.revokeObjectURL(url);
              if (blob) {
                resolve(blob);
              } else {
                reject(new Error('Failed to create blob'));
              }
            },
            'image/jpeg',
            0.85 // 品質
          );
        } catch (error) {
          URL.revokeObjectURL(url);
          reject(error);
        }
      };

      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Failed to load image'));
      };

      img.src = url;
    });
  }

  /**
   * 計算兩個臉部特徵向量的歐氏距離
   * @returns 距離值 (0-1)，越小表示越相似
   */
  calculateFaceDistance(descriptor1: number[], descriptor2: number[]): number {
    if (descriptor1.length !== descriptor2.length) {
      throw new Error('Descriptors must have the same length');
    }

    let sum = 0;
    for (let i = 0; i < descriptor1.length; i++) {
      const diff = descriptor1[i] - descriptor2[i];
      sum += diff * diff;
    }

    return Math.sqrt(sum);
  }

  /**
   * 比對兩張臉是否為同一人
   * @param threshold 相似度門檻 (預設 0.6)
   * @returns true 表示可能是同一人
   */
  isSamePerson(descriptor1: number[], descriptor2: number[], threshold = 0.6): boolean {
    const distance = this.calculateFaceDistance(descriptor1, descriptor2);
    return distance < threshold;
  }

  /**
   * 從人臉列表中找出最相似的人臉
   * @returns { faceId, distance } or null
   */
  async findMostSimilarFace(
    targetDescriptor: number[],
    candidateFaceIds: string[]
  ): Promise<{ faceId: string; distance: number } | null> {
    await this.initialize();
    if (!this.db) throw new Error('Database not initialized');

    let bestMatch: { faceId: string; distance: number } | null = null;

    for (const faceId of candidateFaceIds) {
      const face = await this.db.get(STORES.FACES, faceId);
      if (!face?.descriptor) continue;

      const distance = this.calculateFaceDistance(targetDescriptor, face.descriptor);

      if (!bestMatch || distance < bestMatch.distance) {
        bestMatch = { faceId, distance };
      }
    }

    return bestMatch;
  }
}

export const faceStorage = new FaceStorage();

