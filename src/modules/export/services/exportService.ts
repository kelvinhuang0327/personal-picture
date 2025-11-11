/**
 * Export Service
 * 獨立的匯出服務
 *
 * 設計原則：
 * 1. 不依賴其他模組的資料結構
 * 2. 接收標準的 ExportItem 陣列
 * 3. 只負責匯出邏輯，不管理資料獲取
 */

import JSZip from 'jszip';
import { ExportItem, ExportOptions, ExportProgress, ExportResult } from '../types';

/**
 * 匯出相片為 ZIP
 */
export async function exportAsZip(
  items: ExportItem[],
  options: ExportOptions,
  onProgress?: (progress: ExportProgress) => void
): Promise<ExportResult> {
  try {
    const zip = new JSZip();
    const total = items.length;

    // 準備階段
    onProgress?.({
      current: 0,
      total,
      currentFileName: '',
      status: 'preparing',
    });

    // 根據 folderStructure 組織檔案
    for (let i = 0; i < items.length; i++) {
      const item = items[i];

      // 處理中
      onProgress?.({
        current: i + 1,
        total,
        currentFileName: item.fileName,
        status: 'processing',
      });

      // 決定檔案路徑
      let filePath = item.fileName;

      if (options.folderStructure === 'byDate') {
        const date = new Date(item.uploadedAt);
        const folder = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        filePath = `${folder}/${item.fileName}`;
      } else if (options.folderStructure === 'byTag' && item.tags && item.tags.length > 0) {
        // 使用第一個標籤作為資料夾名稱
        const folder = item.tags[0];
        filePath = `${folder}/${item.fileName}`;
      }

      // 添加檔案到 ZIP
      zip.file(filePath, item.file);

      // 如果需要 metadata
      if (options.includeMetadata) {
        const metadata = {
          id: item.id,
          fileName: item.fileName,
          mimeType: item.mimeType,
          uploadedAt: item.uploadedAt,
          tags: item.tags || [],
        };
        const metadataFileName = `${filePath}.json`;
        zip.file(metadataFileName, JSON.stringify(metadata, null, 2));
      }
    }

    // 壓縮階段
    onProgress?.({
      current: total,
      total,
      currentFileName: '',
      status: 'compressing',
    });

    const blob = await zip.generateAsync({
      type: 'blob',
      compression: options.quality === 'compressed' ? 'DEFLATE' : 'STORE',
      compressionOptions: {
        level: options.quality === 'compressed' ? 6 : 0,
      },
    });

    // 下載
    const fileName = `photos_export_${Date.now()}.zip`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);

    // 完成
    onProgress?.({
      current: total,
      total,
      currentFileName: '',
      status: 'complete',
    });

    return {
      success: true,
      fileName,
      fileSize: blob.size,
      itemCount: items.length,
    };
  } catch (error) {
    console.error('[ExportService] Export failed:', error);

    onProgress?.({
      current: 0,
      total: items.length,
      currentFileName: '',
      status: 'error',
    });

    return {
      success: false,
      fileName: '',
      fileSize: 0,
      itemCount: 0,
      error: (error as Error).message,
    };
  }
}

/**
 * 從 PhotoRecord 轉換為 ExportItem
 */
export function toExportItem(
  photo: {
    id: string;
    fileName: string;
    file: Blob;
    mimeType: string;
    uploadedAt: number;
  },
  tags?: string[]
): ExportItem {
  return {
    id: photo.id,
    fileName: photo.fileName,
    file: photo.file,
    mimeType: photo.mimeType,
    uploadedAt: photo.uploadedAt,
    tags,
  };
}

/**
 * 估算匯出檔案大小
 */
export function estimateExportSize(items: ExportItem[]): number {
  return items.reduce((sum, item) => sum + item.file.size, 0);
}

/**
 * 格式化檔案大小
 */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
