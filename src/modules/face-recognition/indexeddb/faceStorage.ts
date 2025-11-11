/**
 * Face Storage (IndexedDB)
 * 儲存人臉檢測結果和人物資訊
 */

import { openDB, type IDBPDatabase } from 'idb';
import { v4 as uuidv4 } from 'uuid';
import type { PhotoFace, Person } from '../types';

const DB_NAME = 'FaceRecognitionDB';
const DB_VERSION = 1;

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
    person.faceIds = person.faceIds.filter((id) => id !== faceId);
    person.photoCount = await this.getPersonPhotoCount(personId);
    person.updatedAt = Date.now();
    await this.db.put(STORES.PEOPLE, person);

    console.log(`[FaceStorage] Removed face ${faceId} from person ${personId}`);
  }

  /**
   * 計算人物出現在多少張照片中
   */
  private async getPersonPhotoCount(personId: string): Promise<number> {
    if (!this.db) return 0;

    const faces = await this.db.getAllFromIndex(STORES.FACES, 'personId', personId);
    const photoIds = new Set(faces.map((face) => face.photoId));
    return photoIds.size;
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
   * 清除所有資料（用於測試）
   */
  async clearAll(): Promise<void> {
    await this.initialize();
    if (!this.db) throw new Error('Database not initialized');

    await this.db.clear(STORES.FACES);
    await this.db.clear(STORES.PEOPLE);
    console.log('[FaceStorage] Cleared all data');
  }
}

export const faceStorage = new FaceStorage();
