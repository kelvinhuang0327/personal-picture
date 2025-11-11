/**
 * EXIF Service
 * 處理圖片 EXIF 元數據讀取
 *
 * 設計原則：
 * 1. 封裝 exifr library
 * 2. 提供統一的錯誤處理
 * 3. 失敗時不中斷上傳流程
 */

import exifr from 'exifr';

/**
 * EXIF 資料結構
 */
export interface ExifData {
  dateTaken?: Date; // 拍攝日期時間
  cameraMake?: string; // 相機製造商
  cameraModel?: string; // 相機型號
  location?: {
    // GPS 位置
    latitude: number;
    longitude: number;
  };
}

/**
 * 從圖片檔案中提取 EXIF 資料
 *
 * @param file 圖片檔案
 * @returns EXIF 資料或 null（如果讀取失敗）
 */
export async function extractExifData(file: File): Promise<ExifData | null> {
  try {
    // 只讀取需要的欄位以提升效能
    const exif = await exifr.parse(file, {
      pick: [
        'DateTimeOriginal', // 原始拍攝時間（最優先）
        'CreateDate', // 建立時間（備用）
        'Make', // 製造商
        'Model', // 型號
        'latitude', // 緯度
        'longitude', // 經度
      ],
    });

    if (!exif) {
      console.log('[ExifService] No EXIF data found in file:', file.name);
      return null;
    }

    // 組裝 EXIF 資料
    const exifData: ExifData = {};

    // 拍攝時間：優先使用 DateTimeOriginal，其次 CreateDate
    if (exif.DateTimeOriginal) {
      exifData.dateTaken = exif.DateTimeOriginal;
      console.log('[ExifService] Found DateTimeOriginal:', exif.DateTimeOriginal);
    } else if (exif.CreateDate) {
      exifData.dateTaken = exif.CreateDate;
      console.log('[ExifService] Using CreateDate as fallback:', exif.CreateDate);
    }

    // 相機資訊
    if (exif.Make) {
      exifData.cameraMake = exif.Make;
    }
    if (exif.Model) {
      exifData.cameraModel = exif.Model;
    }

    // GPS 位置
    if (exif.latitude && exif.longitude) {
      exifData.location = {
        latitude: exif.latitude,
        longitude: exif.longitude,
      };
      console.log('[ExifService] Found GPS location:', exifData.location);
    }

    return exifData;
  } catch (error) {
    // EXIF 讀取失敗不應中斷上傳流程
    console.warn('[ExifService] Failed to read EXIF data:', error);
    return null;
  }
}

/**
 * 格式化相機資訊為可讀字串
 *
 * @param exifData EXIF 資料
 * @returns 相機資訊字串，例如 "Apple iPhone 13 Pro"
 */
export function formatCameraInfo(exifData?: ExifData): string | undefined {
  if (!exifData) return undefined;

  const make = exifData.cameraMake?.trim();
  const model = exifData.cameraModel?.trim();

  if (!make && !model) return undefined;

  // 如果型號已包含製造商名稱，不重複顯示
  if (make && model && model.toLowerCase().includes(make.toLowerCase())) {
    return model;
  }

  // 組合製造商和型號
  if (make && model) {
    return `${make} ${model}`;
  }

  return make || model;
}
