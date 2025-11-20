/**
 * Photo Similarity Analysis Service
 * 照片相似度分析服務 - 分析照片之間的相似度
 */

import { PhotoRecord } from '@/modules/storage/indexeddb/schema';
import { PhotoFace } from '../types';
import { faceRecognitionService } from './faceRecognitionService';

export interface PhotoSimilarityResult {
  photo1: PhotoRecord;
  photo2: PhotoRecord;
  overallSimilarity: number; // 0-100 整體相似度百分比
  faceCount1: number;
  faceCount2: number;
  peopleCountMatch: number; // 0-100 人物數量匹配度
  faceSimilarity: number; // 0-100 臉部相似度
  colorSimilarity: number; // 0-100 顏色相似度（代表衣服相似度）
  recommendDelete: boolean; // 是否建議刪除
  reason: string; // 建議理由
}

export interface SimilarPhotoGroup {
  id: string;
  photos: PhotoRecord[];
  similarity: number; // 平均相似度
  recommendKeep: PhotoRecord; // 建議保留的照片
  recommendDelete: PhotoRecord[]; // 建議刪除的照片
  reason: string;
}

/**
 * 計算兩張照片的人物數量匹配度
 */
function calculatePeopleCountMatch(count1: number, count2: number): number {
  if (count1 === 0 && count2 === 0) return 100;
  if (count1 === 0 || count2 === 0) return 0;

  const min = Math.min(count1, count2);
  const max = Math.max(count1, count2);

  return (min / max) * 100;
}

/**
 * 計算兩組臉部特徵的相似度
 */
function calculateFaceSimilarity(faces1: PhotoFace[], faces2: PhotoFace[]): number {
  if (faces1.length === 0 || faces2.length === 0) return 0;

  let totalSimilarity = 0;
  let matchCount = 0;

  // 對於每張照片中的每張臉，找出最相似的臉
  for (const face1 of faces1) {
    if (!face1.descriptor) continue;

    let maxSimilarity = 0;
    for (const face2 of faces2) {
      if (!face2.descriptor) continue;

      const distance = faceRecognitionService.calculateDistance(
        face1.descriptor,
        face2.descriptor
      );

      // 將距離轉換為相似度 (距離越小，相似度越高)
      // 一般人臉識別距離 < 0.6 被認為是同一個人
      const similarity = Math.max(0, (1 - distance) * 100);
      maxSimilarity = Math.max(maxSimilarity, similarity);
    }

    if (maxSimilarity > 0) {
      totalSimilarity += maxSimilarity;
      matchCount++;
    }
  }

  return matchCount > 0 ? totalSimilarity / matchCount : 0;
}

/**
 * 計算圖片的平均顏色（用於衣服相似度）
 */
async function calculateAverageColor(blob: Blob): Promise<{ r: number; g: number; b: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      reject(new Error('Cannot get canvas context'));
      return;
    }

    const objectUrl = URL.createObjectURL(blob);

    img.onload = () => {
      try {
        // 縮小到 50x50 來加快計算
        const size = 50;
        canvas.width = size;
        canvas.height = size;

        ctx.drawImage(img, 0, 0, size, size);
        const imageData = ctx.getImageData(0, 0, size, size);
        const data = imageData.data;

        let r = 0, g = 0, b = 0;
        const pixelCount = size * size;

        for (let i = 0; i < data.length; i += 4) {
          r += data[i];
          g += data[i + 1];
          b += data[i + 2];
        }

        URL.revokeObjectURL(objectUrl);
        resolve({
          r: r / pixelCount,
          g: g / pixelCount,
          b: b / pixelCount,
        });
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to load image'));
    };

    img.src = objectUrl;
  });
}

/**
 * 計算兩個顏色之間的相似度
 */
function calculateColorSimilarity(
  color1: { r: number; g: number; b: number },
  color2: { r: number; g: number; b: number }
): number {
  // 使用歐幾里得距離計算顏色差異
  const rDiff = color1.r - color2.r;
  const gDiff = color1.g - color2.g;
  const bDiff = color1.b - color2.b;

  const distance = Math.sqrt(rDiff * rDiff + gDiff * gDiff + bDiff * bDiff);

  // 最大距離約為 441 (255 * sqrt(3))
  const maxDistance = 441;
  const similarity = (1 - distance / maxDistance) * 100;

  return Math.max(0, Math.min(100, similarity));
}

/**
 * 分析兩張照片的相似度
 */
export async function analyzePhotoSimilarity(
  photo1: PhotoRecord,
  photo2: PhotoRecord,
  faces1: PhotoFace[],
  faces2: PhotoFace[]
): Promise<PhotoSimilarityResult> {
  // 1. 計算人物數量匹配度
  const peopleCountMatch = calculatePeopleCountMatch(faces1.length, faces2.length);

  // 2. 計算臉部相似度
  const faceSimilarity = calculateFaceSimilarity(faces1, faces2);

  // 3. 計算顏色相似度（衣服相似度）
  let colorSimilarity = 0;
  try {
    const color1 = await calculateAverageColor(photo1.file);
    const color2 = await calculateAverageColor(photo2.file);
    colorSimilarity = calculateColorSimilarity(color1, color2);
  } catch (err) {
    console.warn('[PhotoSimilarity] Failed to calculate color similarity:', err);
  }

  // 4. 計算整體相似度（加權平均）
  // 權重：臉部相似度 60%、人物數量 25%、顏色相似度 15%
  const overallSimilarity =
    faceSimilarity * 0.6 +
    peopleCountMatch * 0.25 +
    colorSimilarity * 0.15;

  // 5. 決定是否建議刪除
  let recommendDelete = false;
  let reason = '';

  if (overallSimilarity >= 90) {
    recommendDelete = true;
    reason = '照片極度相似，建議保留品質較好的一張';
  } else if (overallSimilarity >= 80) {
    recommendDelete = true;
    reason = '照片非常相似，可能是連拍或重複';
  } else if (overallSimilarity >= 70 && faceSimilarity >= 85) {
    recommendDelete = true;
    reason = '人物相同且姿勢相似，建議保留較佳的一張';
  } else if (faceSimilarity >= 95 && peopleCountMatch === 100) {
    recommendDelete = true;
    reason = '相同的人物，可能只是背景不同';
  }

  return {
    photo1,
    photo2,
    overallSimilarity,
    faceCount1: faces1.length,
    faceCount2: faces2.length,
    peopleCountMatch,
    faceSimilarity,
    colorSimilarity,
    recommendDelete,
    reason,
  };
}

/**
 * 尋找相似的照片群組
 * 使用基於代表照片的嚴格聚類方法，避免傳遞性錯誤
 */
export async function findSimilarPhotoGroups(
  photos: PhotoRecord[],
  photoFaces: Map<string, PhotoFace[]>,
  options: {
    minSimilarity?: number; // 最小相似度閾值 (0-100)
    maxGroupSize?: number; // 每組最大照片數
    onProgress?: (current: number, total: number) => void;
  } = {}
): Promise<SimilarPhotoGroup[]> {
  const { minSimilarity = 80, maxGroupSize = 10, onProgress } = options;

  console.log('[PhotoSimilarity] Finding similar photo groups with strict clustering...');

  // 只處理有臉部資料的照片
  const photosWithFaces = photos.filter(p => {
    const faces = photoFaces.get(p.id);
    return faces && faces.length > 0;
  });

  if (photosWithFaces.length < 2) {
    console.log('[PhotoSimilarity] Not enough photos with faces');
    return [];
  }

  // 按上傳時間排序（最新的優先）
  const sortedPhotos = [...photosWithFaces].sort((a, b) => b.uploadedAt - a.uploadedAt);

  // 建立相似度矩陣（只計算需要的配對）
  const similarityMap = new Map<string, Map<string, PhotoSimilarityResult>>();

  const getSimilarity = async (photo1: PhotoRecord, photo2: PhotoRecord): Promise<PhotoSimilarityResult> => {
    const key1 = photo1.id;
    const key2 = photo2.id;

    // 確保較小的ID在前面以避免重複計算
    const [id1, id2] = key1 < key2 ? [key1, key2] : [key2, key1];
    const [p1, p2] = key1 < key2 ? [photo1, photo2] : [photo2, photo1];

    if (!similarityMap.has(id1)) {
      similarityMap.set(id1, new Map());
    }

    const innerMap = similarityMap.get(id1)!;
    if (innerMap.has(id2)) {
      return innerMap.get(id2)!;
    }

    const faces1 = photoFaces.get(p1.id) || [];
    const faces2 = photoFaces.get(p2.id) || [];
    const result = await analyzePhotoSimilarity(p1, p2, faces1, faces2);
    innerMap.set(id2, result);

    return result;
  };

  // 使用基於代表照片的聚類
  const groups: SimilarPhotoGroup[] = [];
  const assignedPhotos = new Set<string>();

  let processed = 0;
  const total = sortedPhotos.length;

  for (const candidatePhoto of sortedPhotos) {
    if (assignedPhotos.has(candidatePhoto.id)) {
      processed++;
      if (onProgress) {
        onProgress(processed, total);
      }
      continue;
    }

    // 找出與此照片相似的所有照片（尚未被分組的）
    const similarPhotos: { photo: PhotoRecord; similarity: PhotoSimilarityResult }[] = [];

    for (const otherPhoto of sortedPhotos) {
      if (otherPhoto.id === candidatePhoto.id || assignedPhotos.has(otherPhoto.id)) {
        continue;
      }

      const similarity = await getSimilarity(candidatePhoto, otherPhoto);

      // 只有當相似度足夠高時才考慮
      if (similarity.overallSimilarity >= minSimilarity) {
        similarPhotos.push({ photo: otherPhoto, similarity });
      }
    }

    // 如果找到相似的照片，創建一個群組
    if (similarPhotos.length > 0) {
      // 按相似度排序，取最相似的幾張（限制群組大小）
      similarPhotos.sort((a, b) => b.similarity.overallSimilarity - a.similarity.overallSimilarity);
      const selectedPhotos = similarPhotos.slice(0, maxGroupSize - 1);

      // 計算平均相似度
      const avgSimilarity = selectedPhotos.reduce((sum, item) => sum + item.similarity.overallSimilarity, 0) / selectedPhotos.length;

      // 標記為已分組
      assignedPhotos.add(candidatePhoto.id);
      selectedPhotos.forEach(item => assignedPhotos.add(item.photo.id));

      const groupPhotos = [candidatePhoto, ...selectedPhotos.map(item => item.photo)];
      const recommendKeep = candidatePhoto; // 最新的照片
      const recommendDelete = selectedPhotos.map(item => item.photo);

      const reason = avgSimilarity >= 90
        ? `${recommendDelete.length} 張照片與保留的照片極度相似（相似度 ${avgSimilarity.toFixed(0)}%）`
        : `${recommendDelete.length} 張照片與保留的照片相似（相似度 ${avgSimilarity.toFixed(0)}%）`;

      groups.push({
        id: `group_${candidatePhoto.id}`,
        photos: groupPhotos,
        similarity: avgSimilarity,
        recommendKeep,
        recommendDelete,
        reason,
      });
    }

    processed++;
    if (onProgress && processed % 5 === 0) {
      onProgress(processed, total);
    }
  }

  if (onProgress) {
    onProgress(total, total);
  }

  // 按相似度排序
  groups.sort((a, b) => b.similarity - a.similarity);

  console.log(`[PhotoSimilarity] Found ${groups.length} similar photo groups using strict clustering`);

  return groups;
}
