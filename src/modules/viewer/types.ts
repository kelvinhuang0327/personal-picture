/**
 * PhotoViewer Module Types
 * 獨立的檢視器模組型別定義
 */

import { PhotoRecord } from '@/modules/storage/indexeddb/schema';

/**
 * 檢視器項目 - 只包含檢視器需要的資料
 * 解耦合：不直接依賴 PhotoRecord 的所有欄位
 */
export interface ViewerItem {
  id: string;
  fileName: string;
  mimeType: string;
  width: number;
  height: number;
  file: Blob; // 原始檔案
  isFavorite: boolean;
  uploadedAt: number;
  exif?: {
    // EXIF 元數據
    dateTaken?: string; // ISO 8601 格式
    cameraMake?: string;
    cameraModel?: string;
    location?: {
      latitude: number;
      longitude: number;
    };
  };
}

/**
 * 檢視器配置
 */
export interface ViewerConfig {
  enableKeyboardNav?: boolean; // 啟用鍵盤導航
  enableZoom?: boolean; // 啟用縮放
  showMetadata?: boolean; // 顯示 metadata
  autoPlayVideo?: boolean; // 自動播放影片
}

/**
 * 檢視器事件
 * Event-driven 設計：檢視器不需要知道外部如何處理這些事件
 */
export interface ViewerEvents {
  onClose?: () => void;
  onNext?: () => void;
  onPrev?: () => void;
  onToggleFavorite?: (id: string) => void;
  onDelete?: (id: string) => void;
}

/**
 * 從 PhotoRecord 轉換為 ViewerItem
 */
export function toViewerItem(photo: PhotoRecord): ViewerItem {
  return {
    id: photo.id,
    fileName: photo.fileName,
    mimeType: photo.mimeType,
    width: photo.width,
    height: photo.height,
    file: photo.file,
    isFavorite: photo.isFavorite,
    uploadedAt: photo.uploadedAt,
    exif: photo.exif, // 傳遞 EXIF 資料
  };
}
