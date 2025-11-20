/**
 * Duplicate Photo Detection Service
 * 偵測重複的照片（基於檔案大小、尺寸、和視覺相似度）
 */

import { PhotoRecord } from '@/modules/storage/indexeddb/schema';

export interface DuplicateGroup {
  id: string;
  photos: PhotoRecord[];
  reason: 'exact' | 'similar' | 'size'; // exact: 完全相同, similar: 視覺相似, size: 檔案大小相同
  similarity: number; // 0-1, 1 表示完全相同
}

/**
 * 計算圖片的簡單 hash（基於像素採樣）
 */
async function calculateImageHash(blob: Blob, fileName: string): Promise<string> {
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
        // 縮小到 8x8 來快速比較
        const size = 8;
        canvas.width = size;
        canvas.height = size;

        // 繪製並轉為灰階
        ctx.drawImage(img, 0, 0, size, size);
        const imageData = ctx.getImageData(0, 0, size, size);
        const data = imageData.data;

        // 計算平均亮度
        let sum = 0;
        for (let i = 0; i < data.length; i += 4) {
          sum += (data[i] + data[i + 1] + data[i + 2]) / 3;
        }
        const avg = sum / (size * size);

        // 生成 hash（每個像素高於平均值為 1，否則為 0）
        let hash = '';
        for (let i = 0; i < data.length; i += 4) {
          const brightness = (data[i] + data[i + 1] + data[i + 2]) / 3;
          hash += brightness > avg ? '1' : '0';
        }

        URL.revokeObjectURL(objectUrl);
        resolve(hash);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`Failed to load image: ${fileName}`));
    };

    img.src = objectUrl;
  });
}

/**
 * 計算兩個 hash 的漢明距離（Hamming Distance）
 */
function hammingDistance(hash1: string, hash2: string): number {
  if (hash1.length !== hash2.length) return Infinity;

  let distance = 0;
  for (let i = 0; i < hash1.length; i++) {
    if (hash1[i] !== hash2[i]) distance++;
  }
  return distance;
}

/**
 * 偵測重複照片
 */
export async function detectDuplicates(
  photos: PhotoRecord[],
  options: {
    checkExact?: boolean; // 檢查完全相同（檔案大小 + 名稱）
    checkSimilar?: boolean; // 檢查視覺相似
    similarityThreshold?: number; // 相似度閾值 (0-1)
    onProgress?: (current: number, total: number) => void;
  } = {}
): Promise<DuplicateGroup[]> {
  const {
    checkExact = true,
    checkSimilar = true,
    similarityThreshold = 0.9,
    onProgress,
  } = options;

  const groups: Map<string, PhotoRecord[]> = new Map();
  const processedPhotos = new Set<string>();
  const duplicateGroups: DuplicateGroup[] = [];

  // 第一步：檢查完全相同（基於檔案大小和名稱）
  if (checkExact) {
    console.log('[DuplicateDetection] Checking exact duplicates...');

    for (const photo of photos) {
      const key = `${photo.fileSize}_${photo.fileName}`;

      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key)!.push(photo);
    }

    // 收集重複組
    for (const [key, photoGroup] of groups.entries()) {
      if (photoGroup.length > 1) {
        duplicateGroups.push({
          id: `exact_${key}`,
          photos: photoGroup,
          reason: 'exact',
          similarity: 1.0,
        });
        photoGroup.forEach(p => processedPhotos.add(p.id));
      }
    }

    console.log(`[DuplicateDetection] Found ${duplicateGroups.length} exact duplicate groups`);
  }

  // 第二步：檢查視覺相似（基於圖片 hash）
  if (checkSimilar) {
    console.log('[DuplicateDetection] Checking similar photos...');

    // 只檢查圖片類型且未被處理的照片
    const imagePhotos = photos.filter(
      p => p.mimeType && p.mimeType.startsWith('image/') && !processedPhotos.has(p.id)
    );

    console.log(`[DuplicateDetection] Found ${imagePhotos.length} image photos to check for similarity`);

    if (imagePhotos.length > 1) {
      // 為了避免處理太多照片導致瀏覽器卡住，限制最多處理 100 張
      const maxPhotosToProcess = 100;
      const photosToProcess = imagePhotos.slice(0, maxPhotosToProcess);

      if (imagePhotos.length > maxPhotosToProcess) {
        console.warn(`[DuplicateDetection] Too many photos (${imagePhotos.length}), only processing first ${maxPhotosToProcess}`);
      }

      // 計算所有照片的 hash
      const photoHashes: Map<string, string> = new Map();
      let successCount = 0;
      let failCount = 0;

      for (let i = 0; i < photosToProcess.length; i++) {
        const photo = photosToProcess[i];

        if (onProgress) {
          onProgress(i + 1, photosToProcess.length);
        }

        try {
          console.log(`[DuplicateDetection] Hashing photo ${i + 1}/${photosToProcess.length}: ${photo.fileName}`);
          const hash = await calculateImageHash(photo.file, photo.fileName);
          photoHashes.set(photo.id, hash);
          successCount++;
        } catch (err) {
          failCount++;
          console.warn(`[DuplicateDetection] Failed to hash photo ${photo.id} (${photo.fileName}):`, err);
        }
      }

      console.log(`[DuplicateDetection] Hash calculation complete: ${successCount} succeeded, ${failCount} failed`);

      // 比較所有照片對
      const similarGroups: Map<string, Set<string>> = new Map();
      const photoArray = Array.from(photoHashes.entries());
      const maxDistance = 64 * (1 - similarityThreshold); // 64 bits hash

      console.log(`[DuplicateDetection] Comparing ${photoArray.length} photo hashes...`);

      for (let i = 0; i < photoArray.length; i++) {
        const [id1, hash1] = photoArray[i];

        for (let j = i + 1; j < photoArray.length; j++) {
          const [id2, hash2] = photoArray[j];

          const distance = hammingDistance(hash1, hash2);

          if (distance <= maxDistance) {
            // 找出或創建群組
            let groupId: string | null = null;

            // 檢查是否已在某個群組中
            for (const [gid, members] of similarGroups.entries()) {
              if (members.has(id1) || members.has(id2)) {
                groupId = gid;
                break;
              }
            }

            if (!groupId) {
              groupId = `similar_${id1}`;
              similarGroups.set(groupId, new Set());
            }

            similarGroups.get(groupId)!.add(id1);
            similarGroups.get(groupId)!.add(id2);
          }
        }
      }

      console.log(`[DuplicateDetection] Comparison complete, found ${similarGroups.size} similar groups`);

      // 轉換為 DuplicateGroup
      for (const [groupId, memberIds] of similarGroups.entries()) {
        if (memberIds.size > 1) {
          const groupPhotos = photosToProcess.filter(p => memberIds.has(p.id));
          duplicateGroups.push({
            id: groupId,
            photos: groupPhotos,
            reason: 'similar',
            similarity: similarityThreshold,
          });
        }
      }

      console.log(`[DuplicateDetection] Found ${similarGroups.size} similar photo groups`);
    }
  }

  console.log(`[DuplicateDetection] Total duplicate groups: ${duplicateGroups.length}`);
  return duplicateGroups;
}

/**
 * 獲取重複照片的統計資訊
 */
export function getDuplicateStats(groups: DuplicateGroup[]): {
  totalGroups: number;
  totalDuplicates: number;
  potentialSavings: number; // bytes
  byReason: { exact: number; similar: number; size: number };
} {
  let totalDuplicates = 0;
  let potentialSavings = 0;
  const byReason = { exact: 0, similar: 0, size: 0 };

  for (const group of groups) {
    // 每個群組有 n 張照片，則有 n-1 張是重複的
    const duplicateCount = group.photos.length - 1;
    totalDuplicates += duplicateCount;

    // 計算可節省空間（保留最小的一張）
    const sortedBySize = [...group.photos].sort((a, b) => a.fileSize - b.fileSize);
    for (let i = 1; i < sortedBySize.length; i++) {
      potentialSavings += sortedBySize[i].fileSize;
    }

    byReason[group.reason]++;
  }

  return {
    totalGroups: groups.length,
    totalDuplicates,
    potentialSavings,
    byReason,
  };
}
