/**
 * Face Recognition Module Types
 * 人臉識別模組類型定義
 */

/**
 * 檢測到的人臉資訊
 */
export interface DetectedFace {
  /** 在照片中的邊界框 */
  box: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  /** 檢測信心度 (0-1) */
  probability: number;
  /** 臉部關鍵點（眼睛、鼻子、嘴巴） */
  landmarks?: {
    leftEye: [number, number];
    rightEye: [number, number];
    nose: [number, number];
    mouth: [number, number];
  };
}

/**
 * 照片中的人臉記錄
 */
export interface PhotoFace {
  id: string; // UUID
  photoId: string; // 所屬照片 ID
  detectedFace: DetectedFace;
  personId?: string; // 關聯的人物 ID（如已識別）
  createdAt: number;
  
  // 新增：用於識別和顯示的關鍵資料
  /** 臉部特徵向量 (128 維，用於比對) */
  descriptor?: number[];
  /** 臉部裁切縮圖 (Blob，用於顯示) */
  thumbnail?: Blob;
  /** 偵測信心度 (0-1) */
  confidence?: number;
}

/**
 * 人物（一群相似的臉）
 */
export interface Person {
  id: string; // UUID
  name: string; // 人物名稱（用戶設定）
  faceIds: string[]; // 屬於這個人的臉部 ID
  coverFaceId?: string; // 代表性臉部 ID（用於顯示）
  avatarPhotoId?: string; // 頭像照片 ID（用戶設定）
  photoCount: number; // 包含此人的照片數量
  createdAt: number;
  updatedAt: number;
}

/**
 * 人臉分組建議
 */
export interface FaceGroupSuggestion {
  suggestedName: string; // 建議名稱（如 "人物 1"）
  faceIds: string[]; // 相似臉部 ID
  photoCount: number; // 涉及的照片數量
  confidence: number; // 分組信心度 (0-1)
  reason: string; // 為什麼這些臉被分組
}

/**
 * 人臉識別結果
 */
export interface FaceRecognitionResult {
  photoId: string;
  faces: DetectedFace[];
  processingTime: number; // 處理時間（毫秒）
  descriptors?: number[][]; // 每個人臉的特徵向量 (128 維)
}

/**
 * 人臉識別統計
 */
export interface FaceRecognitionStats {
  totalPhotosProcessed: number;
  totalFacesDetected: number;
  photosWithFaces: number;
  photosWithoutFaces: number;
  identifiedPeople: number;
  unidentifiedFaces: number;
}
