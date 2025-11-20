/**
 * Auto Tag Service
 * 輕量級的本地圖片語意貼標（無需外部 AI），以 heuristic 分析：
 *  - EXIF 位置存在 => 戶外
 *  - 平均亮度 & 綠/藍色佔比高 => 可能為自然/戶外 => 戶外
 *  - 影片 => 影片標記（示例）
 * 可擴充：後續可替換為 WASM / WebNN 模型或引入更精準分類。
 *
 * v2: 支援自訂規則系統
 */

import { PhotoRecord } from '@/modules/storage/indexeddb/schema';
import { tagStorage } from './tagStorage';
import { tagRuleStorage } from './tagRuleStorage';
import { evaluateRules, ImageAnalysisResult } from './ruleEvaluator';
import { isFeatureEnabled } from '@/shared/flags';
// 可選：人臉偵測提升人像貼標精準度（face-api.js）
import { faceRecognitionService, faceStorage } from '@/modules/face-recognition';

export interface AutoTagResult {
  photoId: string;
  addedTagNames: string[];
  skippedTagNames: string[]; // 已存在或未命中
}

/**
 * 分析單張照片並回傳建議標籤名稱陣列
 * v2: 使用規則系統評估
 */
export async function analyzePhotoForTags(photo: PhotoRecord): Promise<string[]> {
  // 取得啟用的規則
  await tagRuleStorage.initialize();
  const rules = await tagRuleStorage.getEnabledRules();

  // 如果沒有規則，使用舊的硬編碼邏輯（向後兼容）
  if (rules.length === 0) {
    return analyzePhotoForTagsLegacy(photo);
  }

  // 執行圖像分析
  let analysis: ImageAnalysisResult | null = null;

  try {
    const bmp = await blobToImageData(photo.thumbnail);
    const stats = computeImageStats(bmp);

    // 可選臉部偵測（僅在膚色略高時才執行，以降低成本）
    let facesDetected = 0;
    if (stats.skinRatio > 0.03) {
      try {
        const faceResult = await faceRecognitionService.detectFacesFromBlob(photo.thumbnail, photo.id);
        facesDetected = faceResult.faces.length;
      } catch (e) {
        // 模型尚未載入或瀏覽器不支援 WebGL 時忽略錯誤
      }
    }

    // 取得照片中已識別的人物
    const identifiedPeople: string[] = [];
    try {
      await faceStorage.initialize();
      const photoFaces = await faceStorage.getFacesByPhotoId(photo.id);
      const peopleIds = new Set(photoFaces.map(f => f.personId).filter((id): id is string => !!id));

      for (const personId of peopleIds) {
        const person = await faceStorage.getPerson(personId);
        if (person) {
          identifiedPeople.push(person.name);
        }
      }
    } catch (e) {
      // 人臉識別資料庫未初始化或無資料時忽略錯誤
      console.debug('[autoTagService] Face recognition data not available:', e);
    }

    analysis = {
      avgBrightness: stats.avgBrightness,
      greenRatio: stats.greenRatio,
      blueRatio: stats.blueRatio,
      redRatio: stats.redRatio,
      skinRatio: stats.skinRatio,
      whiteRatio: stats.whiteRatio,
      darkRatio: stats.darkRatio,
      colorVariance: stats.colorVariance,
      faceCount: facesDetected,
      identifiedPeople,
    };
  } catch (err) {
    console.warn('[autoTagService] Image analysis failed:', err);
  }

  // 使用規則評估器評估所有規則
  const tags = evaluateRules(rules, photo, analysis);

  return tags;
}

/**
 * 舊版硬編碼邏輯（向後兼容）
 */
async function analyzePhotoForTagsLegacy(photo: PhotoRecord): Promise<string[]> {
  const tags: string[] = [];

  // 影片標註
  if (photo.mimeType.startsWith('video/')) {
    tags.push('影片');
  }

  // EXIF 位置 => 戶外
  if (photo.exif?.location) {
    tags.push('戶外');
  }

  try {
    const bmp = await blobToImageData(photo.thumbnail);
    const stats = computeImageStats(bmp);
    const {
      avgBrightness,
      greenRatio,
      blueRatio,
      skinRatio,
      whiteRatio,
      darkRatio,
      colorVariance
    } = stats;

    // 額外中央區域膚色比例（降低背景膚色誤判，如大量膚色食物/物件）
    const centralSkinRatio = computeCentralSkinRatio(bmp);

    // 可選臉部偵測（僅在膚色略高時才執行，以降低成本）
    let facesDetected = 0;
    if (skinRatio > 0.03) {
      try {
        const faceResult = await faceRecognitionService.detectFacesFromBlob(photo.thumbnail, photo.id);
        facesDetected = faceResult.faces.length;
      } catch (e) {
        // 模型尚未載入或瀏覽器不支援 WebGL 時忽略錯誤
      }
    }

    // 風景（亮度高 + 綠/藍佔比）
    if (avgBrightness > 90 && (greenRatio + blueRatio) > 0.40) {
      tags.push('風景');
    }

    // 夜景（亮度低 + 深色比例高）
    if (avgBrightness < 50 && darkRatio > 0.55) {
      tags.push('夜景');
    }

    // 文件（白色比例高 + 低色彩變異）
    if (whiteRatio > 0.55 && colorVariance < 1800) {
      tags.push('文件');
    }

    // 家人（人像）：多階條件（任一命中）
    // 1) 偵測到人臉（至少 1 顆）且亮度合理
    // 2) 膚色整體比例高 + 中央膚色集中 + 亮度中等以上
    if (
      (facesDetected > 0 && avgBrightness > 40) ||
      (skinRatio > 0.06 && centralSkinRatio > 0.05 && avgBrightness > 45)
    ) {
      tags.push('家人');
    }
  } catch (err) {
    console.warn('[autoTagService] Pixel/face analysis failed:', err);
  }

  return Array.from(new Set(tags));
}

/** 將建議標籤套用到指定照片 */
export async function applyAutoTags(photo: PhotoRecord): Promise<AutoTagResult | null> {
  if (!isFeatureEnabled('autoTagging')) return null;
  const suggested = await analyzePhotoForTags(photo);
  if (suggested.length === 0) {
    return { photoId: photo.id, addedTagNames: [], skippedTagNames: [] };
  }

  await tagStorage.initialize();
  const existingTags = await tagStorage.getAllTags();
  const existingMap = new Map(existingTags.map(t => [t.name, t]));

  const addedTagNames: string[] = [];
  const skippedTagNames: string[] = [];

    for (const name of suggested) {
      let tag = existingMap.get(name);
      if (!tag) {
        tag = await tagStorage.createTag(name);
        existingMap.set(name, tag);
      }
      try {
        // 將標籤 ID 關聯至照片（tagStorage 內部會同步寫入 photoStorage.tags）
        await tagStorage.addTagToPhoto(photo.id, tag.id);
        addedTagNames.push(name);
      } catch (err) {
        skippedTagNames.push(name);
      }
    }

  return { photoId: photo.id, addedTagNames, skippedTagNames };
}

/** 批次處理 */
export async function batchAutoTag(photos: PhotoRecord[]): Promise<AutoTagResult[]> {
  const results: AutoTagResult[] = [];
  for (const p of photos) {
    const r = await applyAutoTags(p);
    if (r) results.push(r);
  }
  return results;
}

// ---- Helpers ----

async function blobToImageData(blob: Blob): Promise<ImageData> {
  const img = await blobToImage(blob);
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  ctx.drawImage(img, 0, 0);
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

function blobToImage(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (e) => {
      URL.revokeObjectURL(url);
      reject(e);
    };
    img.src = url;
  });
}

function computeImageStats(imageData: ImageData): {
  avgBrightness: number;
  greenRatio: number;
  blueRatio: number;
  redRatio: number;
  yellowRatio: number;
  skinRatio: number;
  whiteRatio: number;
  darkRatio: number;
  colorVariance: number;
} {
  const { data, width, height } = imageData;
  const totalPixels = width * height;
  let brightnessSum = 0;
  let greenCount = 0;
  let blueCount = 0;
  let redCount = 0;
  let yellowCount = 0;
  let skinCount = 0;
  let whiteCount = 0;
  let darkCount = 0;
  let sumSq = 0;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const brightness = (r + g + b) / 3;
    brightnessSum += brightness;
    sumSq += brightness * brightness;

    // Color category heuristics
    if (g > r + 15 && g > b + 10) greenCount++;
    if (b > r + 15 && b > g + 10) blueCount++;
    if (r > g + 20 && r > b + 20) redCount++;
    if (r > 150 && g > 150 && b < 120) yellowCount++; // simplistic yellow

    // Skin tone (approx ranges) - broad heuristic
    if (
      r > 95 && g > 40 && b > 20 &&
      r > g && r > b &&
      Math.abs(r - g) > 15 &&
      !(r > 200 && g > 200 && b > 200)
    ) {
      skinCount++;
    }

    if (r > 200 && g > 200 && b > 200) whiteCount++;
    if (brightness < 40) darkCount++;
  }

  const avgBrightness = brightnessSum / totalPixels;
  const meanSq = sumSq / totalPixels;
  const colorVariance = meanSq - avgBrightness * avgBrightness;

  return {
    avgBrightness,
    greenRatio: greenCount / totalPixels,
    blueRatio: blueCount / totalPixels,
    redRatio: redCount / totalPixels,
    yellowRatio: yellowCount / totalPixels,
    skinRatio: skinCount / totalPixels,
    whiteRatio: whiteCount / totalPixels,
    darkRatio: darkCount / totalPixels,
    colorVariance,
  };
}

// 針對中央 ROI (Region Of Interest) 計算膚色比例，降低邊緣噪音導致的人像誤判
function computeCentralSkinRatio(imageData: ImageData): number {
  const { data, width, height } = imageData;
  // 定義中央區域（寬度 40%，高度 50%）
  const startX = Math.floor(width * 0.30);
  const endX = Math.floor(width * 0.70);
  const startY = Math.floor(height * 0.25);
  const endY = Math.floor(height * 0.75);
  let skinCount = 0;
  let total = 0;

  for (let y = startY; y < endY; y++) {
    for (let x = startX; x < endX; x++) {
      const idx = (y * width + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      // 與 computeImageStats 相同膚色 heuristic
      if (
        r > 95 && g > 40 && b > 20 &&
        r > g && r > b &&
        Math.abs(r - g) > 15 &&
        !(r > 200 && g > 200 && b > 200)
      ) {
        skinCount++;
      }
      total++;
    }
  }
  return total === 0 ? 0 : skinCount / total;
}
