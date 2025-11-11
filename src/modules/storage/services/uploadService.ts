/**
 * 上傳服務
 * 處理檔案上傳、縮圖生成、儲存至 IndexedDB
 */

import { v4 as uuidv4 } from 'uuid';
import { photoStorage } from '../indexeddb/photoStorage';
import { PhotoRecord } from '../indexeddb/schema';
import {
  generateImageThumbnail,
  generateVideoThumbnail,
  getImageDimensions,
  getVideoDimensions,
} from './thumbnailGenerator';
import { extractExifData } from './exifService';
import { calculateFileHash } from '../utils/fileHash';

// 檔案大小限制
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB

// 支援的檔案類型
const SUPPORTED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/bmp',
];

const SUPPORTED_VIDEO_TYPES = [
  'video/mp4',
  'video/quicktime', // .mov
  'video/webm',
  'video/x-msvideo', // .avi
];

export const SUPPORTED_TYPES = [...SUPPORTED_IMAGE_TYPES, ...SUPPORTED_VIDEO_TYPES];

// 壓縮檔的 MIME 類型與副檔名（需要過濾掉）
const ARCHIVE_MIME_TYPES = [
  'application/zip',
  'application/x-zip-compressed',
  'application/x-rar-compressed',
  'application/x-7z-compressed',
  'application/x-tar',
  'application/gzip',
  'application/x-gzip',
  'application/x-bzip2',
  'application/x-compressed',
];

const ARCHIVE_EXTENSIONS = [
  '.zip', '.rar', '.7z', '.tar', '.gz', '.bz2', '.xz', '.tgz', '.tbz2',
];

/**
 * 檢查是否為壓縮檔
 */
function isArchiveFile(file: File): boolean {
  // 檢查 MIME 類型
  if (ARCHIVE_MIME_TYPES.includes(file.type)) {
    return true;
  }

  // 檢查副檔名
  const fileName = file.name.toLowerCase();
  return ARCHIVE_EXTENSIONS.some(ext => fileName.endsWith(ext));
}

/**
 * 驗證檔案是否符合規格
 */
function validateFile(file: File): void {
  // 檢查檔案大小
  if (file.size > MAX_FILE_SIZE) {
    throw new Error(`檔案過大：${(file.size / 1024 / 1024).toFixed(1)}MB（限制 50MB）`);
  }

  // 檢查檔案類型
  if (!SUPPORTED_TYPES.includes(file.type)) {
    throw new Error(`不支援的檔案類型：${file.type}`);
  }
}

/**
 * 上傳單一圖片
 */
// 確保 photoStorage 已初始化（避免使用者極快速操作導致尚未初始化）
// 增加重試與更清楚的錯誤訊息（處理 Safari 私密瀏覽或 IndexedDB 被封鎖情境）
async function ensurePhotoStorageInitialized(retries = 2): Promise<void> {
  if (photoStorage.isInitialized()) return;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      await photoStorage.initialize();
      if (photoStorage.isInitialized()) return;
    } catch (err) {
      console.warn(
        `[UploadService] photoStorage initialize failed (attempt ${attempt + 1}/${retries + 1}):`,
        err
      );
      if (attempt === retries) {
        const reason = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
        throw new Error(
          `照片儲存初始化失敗：${reason}。可能是瀏覽器封鎖 IndexedDB（例如私密模式）或資源尚未就緒，請稍後再試。`
        );
      }
      // 指數退避（輕量）：100ms, 200ms...
      await new Promise((r) => setTimeout(r, 100 * (attempt + 1)));
    }
  }
}

export async function uploadPhoto(file: File, skipDuplicateCheck = false): Promise<PhotoRecord> {
  await ensurePhotoStorageInitialized();
  // 驗證檔案
  validateFile(file);

  const id = uuidv4();
  const isVideo = file.type.startsWith('video/');

  // 並行執行：縮圖生成、尺寸取得、EXIF 讀取、文件哈希
  const [thumbnail, dimensions, exifData, fileHash] = await Promise.all([
    isVideo ? generateVideoThumbnail(file) : generateImageThumbnail(file),
    isVideo ? getVideoDimensions(file) : getImageDimensions(file),
    // 影片不讀取 EXIF，圖片才讀取
    isVideo ? Promise.resolve(null) : extractExifData(file),
    calculateFileHash(file),
  ]);

  // 檢查是否已存在（除非跳過重複檢查）
  if (!skipDuplicateCheck) {
    const existingPhoto = await photoStorage.findPhotoByHash(fileHash);
    if (existingPhoto) {
      throw new Error(`DUPLICATE:${existingPhoto.id}`);
    }
  }

  // 決定時間戳優先級：
  // 1. EXIF 拍攝時間（最優先）
  // 2. 檔案最後修改時間
  // 3. 當前上傳時間（最後備案）
  let uploadedAt = Date.now();

  if (exifData?.dateTaken) {
    uploadedAt = exifData.dateTaken.getTime();
    console.log(`[UploadService] Using EXIF date for ${file.name}:`, exifData.dateTaken);
  } else if (file.lastModified) {
    uploadedAt = file.lastModified;
    console.log(`[UploadService] Using file modification date for ${file.name}`);
  } else {
    console.log(`[UploadService] Using upload date for ${file.name}`);
  }

  // 建立 PhotoRecord
  const photoRecord: PhotoRecord = {
    id,
    file: file, // 儲存原始檔案
    thumbnail,
    fileName: file.name,
    fileSize: file.size,
    mimeType: file.type,
    width: dimensions.width,
    height: dimensions.height,
    uploadedAt,
    tags: [],
    isFavorite: false,
    fileHash, // 儲存文件哈希
    // 儲存 EXIF 資料（如果有）
    exif: exifData
      ? {
          dateTaken: exifData.dateTaken?.toISOString(),
          cameraMake: exifData.cameraMake,
          cameraModel: exifData.cameraModel,
          location: exifData.location,
        }
      : undefined,
  };

  // 儲存至 IndexedDB
  await photoStorage.addPhoto(photoRecord);

  console.log(`[UploadService] Uploaded: ${file.name} (${id})`);

  return photoRecord;
}

/**
 * 上傳結果
 */
export interface UploadResult {
  /** 成功上傳的照片 */
  uploaded: PhotoRecord[];
  /** 重複的文件數量 */
  duplicates: number;
  /** 失敗的文件數量 */
  failed: number;
  /** 重複文件的詳細信息 */
  duplicateFiles: Array<{ fileName: string; existingId: string }>;
}

/**
 * 批次上傳多張圖片
 */
export async function uploadPhotos(
  files: File[],
  onProgress?: (completed: number, total: number, duplicates: number) => void
): Promise<UploadResult> {
  // 先一次初始化（避免每張重複等待）
  await ensurePhotoStorageInitialized();

  const uploaded: PhotoRecord[] = [];
  const duplicateFiles: Array<{ fileName: string; existingId: string }> = [];
  let completed = 0;
  let failed = 0;

  for (const file of files) {
    try {
      const photo = await uploadPhoto(file, false);
      uploaded.push(photo);
      completed++;

      if (onProgress) {
        onProgress(completed, files.length, duplicateFiles.length);
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);

      // 檢查是否為重複文件錯誤
      if (errorMsg.startsWith('DUPLICATE:')) {
        const existingId = errorMsg.replace('DUPLICATE:', '');
        duplicateFiles.push({ fileName: file.name, existingId });
        console.log(`[UploadService] Duplicate file skipped: ${file.name}`);
        completed++;

        if (onProgress) {
          onProgress(completed, files.length, duplicateFiles.length);
        }
      } else {
        console.error(`[UploadService] Failed to upload ${file.name}:`, error);
        failed++;
      }
    }
  }

  return {
    uploaded,
    duplicates: duplicateFiles.length,
    failed,
    duplicateFiles,
  };
}

/**
 * 檢查儲存空間是否足夠
 */
export async function checkStorageAvailable(fileSize: number): Promise<boolean> {
  const quota = await photoStorage.checkQuota();

  if (quota.quota === 0) {
    // 無法取得配額資訊，允許上傳
    return true;
  }

  const available = quota.quota - quota.usage;
  return fileSize < available;
}

/**
 * 取得支援的檔案類型 (用於 file input accept)
 */
export function getSupportedTypesString(): string {
  return SUPPORTED_TYPES.join(',');
}

/**
 * 遞迴讀取資料夾中的所有文件
 */
async function readDirectoryRecursively(
  entry: FileSystemDirectoryEntry
): Promise<File[]> {
  const files: File[] = [];

  return new Promise((resolve) => {
    const reader = entry.createReader();

    const readEntries = () => {
      reader.readEntries(async (entries) => {
        if (entries.length === 0) {
          resolve(files);
          return;
        }

        for (const entry of entries) {
          if (entry.isFile) {
            const fileEntry = entry as FileSystemFileEntry;
            const file = await new Promise<File>((resolve) => {
              fileEntry.file((file) => resolve(file));
            });

            // 跳過壓縮檔
            if (isArchiveFile(file)) {
              console.log(`[UploadService] Skipping archive file: ${file.name}`);
              continue;
            }

            if (SUPPORTED_TYPES.includes(file.type)) {
              files.push(file);
            }
          } else if (entry.isDirectory) {
            const dirEntry = entry as FileSystemDirectoryEntry;
            const subFiles = await readDirectoryRecursively(dirEntry);
            files.push(...subFiles);
          }
        }

        // 繼續讀取（因為 readEntries 可能分批返回）
        readEntries();
      });
    };

    readEntries();
  });
}

/**
 * 從 DataTransfer 提取檔案（用於拖放）
 * 支持資料夾遞迴讀取
 */
export async function extractFilesFromDataTransfer(
  dataTransfer: DataTransfer
): Promise<File[]> {
  const files: File[] = [];

  // 優先使用 DataTransferItem API（支持資料夾）
  if (dataTransfer.items) {
    const items = Array.from(dataTransfer.items);

    for (const item of items) {
      const entry = item.webkitGetAsEntry?.() || (item as any).getAsEntry?.();

      if (!entry) continue;

      if (entry.isFile) {
        const fileEntry = entry as FileSystemFileEntry;
        const file = await new Promise<File>((resolve, reject) => {
          fileEntry.file(resolve, reject);
        });

        // 跳過壓縮檔
        if (isArchiveFile(file)) {
          console.log(`[UploadService] Skipping archive file: ${file.name}`);
          continue;
        }

        if (SUPPORTED_TYPES.includes(file.type)) {
          files.push(file);
        }
      } else if (entry.isDirectory) {
        const dirEntry = entry as FileSystemDirectoryEntry;
        const dirFiles = await readDirectoryRecursively(dirEntry);
        files.push(...dirFiles);
      }
    }
  } else {
    // 降級處理：直接使用 files（不支持資料夾）
    for (let i = 0; i < dataTransfer.files.length; i++) {
      const file = dataTransfer.files[i];

      // 跳過壓縮檔
      if (isArchiveFile(file)) {
        console.log(`[UploadService] Skipping archive file: ${file.name}`);
        continue;
      }

      if (SUPPORTED_TYPES.includes(file.type)) {
        files.push(file);
      }
    }
  }

  return files;
}

/**
 * 從 FileList 或 input 提取檔案（支持 webkitdirectory）
 */
export async function extractFilesFromInput(input: HTMLInputElement): Promise<File[]> {
  const files: File[] = [];

  if (!input.files) return files;

  for (let i = 0; i < input.files.length; i++) {
    const file = input.files[i];

    // 跳過壓縮檔
    if (isArchiveFile(file)) {
      console.log(`[UploadService] Skipping archive file: ${file.name}`);
      continue;
    }

    if (SUPPORTED_TYPES.includes(file.type)) {
      files.push(file);
    }
  }

  return files;
}
