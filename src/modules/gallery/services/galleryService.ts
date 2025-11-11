/**
 * Gallery Service
 * 從 IndexedDB 讀取本地上傳的相片
 */

import { photoStorage } from '@/modules/storage/indexeddb/photoStorage';
import { PhotoRecord } from '@/modules/storage/indexeddb/schema';

/**
 * 取得所有相片
 */
export async function fetchPhotos(): Promise<PhotoRecord[]> {
  return photoStorage.getAllPhotos('desc'); // 最新的在前
}

/**
 * 取得單一相片
 */
export async function fetchPhoto(id: string): Promise<PhotoRecord | undefined> {
  return photoStorage.getPhoto(id);
}

/**
 * 篩選相片
 */
export async function filterPhotos(filter: {
  tags?: string[];
  favoritesOnly?: boolean;
  photosOnly?: boolean;
  videosOnly?: boolean;
}): Promise<PhotoRecord[]> {
  const mimeTypePrefix = filter.photosOnly
    ? 'image/'
    : filter.videosOnly
    ? 'video/'
    : undefined;

  return photoStorage.filterPhotos({
    tags: filter.tags,
    favoritesOnly: filter.favoritesOnly,
    mimeTypePrefix,
  });
}

/**
 * 切換收藏狀態
 */
export async function toggleFavorite(id: string): Promise<boolean> {
  return photoStorage.toggleFavorite(id);
}

/**
 * 新增標籤
 */
export async function addTag(id: string, tag: string): Promise<void> {
  return photoStorage.addTag(id, tag);
}

/**
 * 移除標籤
 */
export async function removeTag(id: string, tag: string): Promise<void> {
  return photoStorage.removeTag(id, tag);
}

/**
 * 刪除相片
 */
export async function deletePhoto(id: string): Promise<void> {
  return photoStorage.deletePhoto(id);
}

/**
 * 批次刪除
 */
export async function deletePhotos(ids: string[]): Promise<void> {
  return photoStorage.deletePhotos(ids);
}

/**
 * 取得統計資訊
 */
export async function getStats() {
  return photoStorage.getStats();
}
