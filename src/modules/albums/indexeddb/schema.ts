/**
 * Album Module Schema
 * 相簿模組資料結構定義
 */

/**
 * 相簿記錄
 * 一個相簿可以包含多張相片
 */
export interface AlbumRecord {
  id: string; // 相簿 ID (UUID)
  name: string; // 相簿名稱
  description?: string; // 相簿描述
  coverPhotoId?: string; // 封面照片 ID（可選）
  photoIds: string[]; // 包含的相片 ID 列表
  createdAt: number; // 建立時間戳
  updatedAt: number; // 最後更新時間戳
}

/**
 * IndexedDB 資料庫配置
 */
export const ALBUM_DB_NAME = 'PersonalPictureAlbums';
export const ALBUM_DB_VERSION = 1;
export const ALBUM_STORE_NAME = 'albums';

/**
 * IndexedDB Store 配置
 */
export interface AlbumDBSchema {
  albums: {
    key: string; // id
    value: AlbumRecord;
    indexes: {
      createdAt: number;
      updatedAt: number;
    };
  };
}
