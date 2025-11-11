/**
 * Export Module Types
 * 獨立的匯出模組型別定義
 */

/**
 * 匯出格式
 */
export type ExportFormat = 'zip';

/**
 * 匯出選項
 */
export interface ExportOptions {
  format: ExportFormat;
  includeMetadata?: boolean; // 是否包含 metadata JSON
  quality?: 'original' | 'compressed'; // 原圖或壓縮
  folderStructure?: 'flat' | 'byDate' | 'byTag'; // 資料夾結構
}

/**
 * 匯出進度
 */
export interface ExportProgress {
  current: number; // 當前處理的檔案數
  total: number; // 總檔案數
  currentFileName: string; // 當前處理的檔案名稱
  status: 'preparing' | 'processing' | 'compressing' | 'complete' | 'error';
}

/**
 * 匯出項目
 * 解耦合：不直接依賴 PhotoRecord
 */
export interface ExportItem {
  id: string;
  fileName: string;
  file: Blob;
  mimeType: string;
  uploadedAt: number;
  tags?: string[];
}

/**
 * 匯出結果
 */
export interface ExportResult {
  success: boolean;
  fileName: string;
  fileSize: number;
  itemCount: number;
  error?: string;
}
