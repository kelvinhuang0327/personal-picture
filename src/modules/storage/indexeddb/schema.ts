/**
 * IndexedDB Schema 定義
 * 用於本地儲存上傳的圖片與影片
 */

export const DB_NAME = 'PersonalPictureDB';
// v4: 添加 fileHash 索引用於重複檢測
// v5: 與 TagStorage 對齊版本（無 schema 變更）
// v6: 正式將 tags / photo_tags store 納入中央升級流程（PhotoStorage upgrade 會 ensure 這些 stores）
// v7: 添加 tag_rules store 用於自訂標籤規則
export const DB_VERSION = 7;

export const STORES = {
  PHOTOS: 'photos',
  METADATA: 'metadata',
} as const;

/**
 * Photo 資料結構
 */
export interface PhotoRecord {
  /** 唯一 ID (UUID v4) */
  id: string;

  /** 原始檔案 (Blob) */
  file: Blob;

  /** 縮圖 (200x200, Blob) */
  thumbnail: Blob;

  /** 檔案名稱 */
  fileName: string;

  /** 檔案大小 (bytes) */
  fileSize: number;

  /** MIME 類型 */
  mimeType: string; // image/jpeg, image/png, image/webp, video/mp4, etc.

  /** 圖片/影片尺寸 */
  width: number;
  height: number;

  /** 上傳時間 (timestamp) */
  uploadedAt: number;

  /** 使用者標籤 */
  tags: string[];

  /** 是否收藏 */
  isFavorite: boolean;

  /** 文件哈希值 (SHA-256, 用於重複檢測) */
  fileHash?: string;

  /** EXIF 元數據 (可選) */
  exif?: {
    dateTaken?: string;
    cameraMake?: string;
    cameraModel?: string;
    location?: {
      latitude: number;
      longitude: number;
    };
  };
}

/**
 * 元數據 (用於追蹤配額與統計)
 */
export interface MetadataRecord {
  key: string;
  value: unknown;
}

export const dbSchema = {
  name: DB_NAME,
  version: DB_VERSION,
  stores: [
    {
      name: STORES.PHOTOS,
      options: { keyPath: 'id' },
      indexes: [
        { name: 'uploadedAt', keyPath: 'uploadedAt' },
        { name: 'mimeType', keyPath: 'mimeType' },
        { name: 'isFavorite', keyPath: 'isFavorite' },
        { name: 'tags', keyPath: 'tags', options: { multiEntry: true } },
        { name: 'fileHash', keyPath: 'fileHash' },
      ],
    },
    {
      name: STORES.METADATA,
      options: { keyPath: 'key' },
      indexes: [],
    },
  ],
};
