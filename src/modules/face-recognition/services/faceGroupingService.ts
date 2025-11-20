/**
 * Face Grouping Service
 * 使用啟發式方法將相似的臉部分組
 *
 * 注意：這是簡化版本，使用基於位置和大小的相似度
 * 真正的人臉識別需要深度學習特徵向量比對
 */

import type { PhotoFace, FaceGroupSuggestion } from '../types';
import { faceStorage } from '../indexeddb/faceStorage';

interface FaceSimilarityScore {
  face1Id: string;
  face2Id: string;
  similarity: number; // 0-1
}

class FaceGroupingService {
  /**
   * 計算兩個臉部的相似度
   * 使用簡單的啟發式：
   * 1. 臉部大小相似（寬高比）
   * 2. 臉部位置相似（在圖片中的相對位置）
   * 3. 檢測時間接近（可能是同一個人）
   */
  private calculateSimilarity(face1: PhotoFace, face2: PhotoFace, debug = false): number {
    // 如果是同一張照片，跳過
    if (face1.photoId === face2.photoId) return 0;

    // 防禦性檢查：確保 detectedFace 和 box 存在
    if (!face1 || !face1.detectedFace || !face1.detectedFace.box) {
      console.error('[Similarity] face1 has invalid structure:', {
        hasFace1: !!face1,
        hasDetectedFace: !!(face1 && face1.detectedFace),
        hasBox: !!(face1 && face1.detectedFace && face1.detectedFace.box),
        face1PhotoId: face1?.photoId,
        face1Id: face1?.id,
        face1DetectedFace: face1?.detectedFace,
      });
      return 0;
    }
    if (!face2 || !face2.detectedFace || !face2.detectedFace.box) {
      console.error('[Similarity] face2 has invalid structure:', {
        hasFace2: !!face2,
        hasDetectedFace: !!(face2 && face2.detectedFace),
        hasBox: !!(face2 && face2.detectedFace && face2.detectedFace.box),
        face2PhotoId: face2?.photoId,
        face2Id: face2?.id,
        face2DetectedFace: face2?.detectedFace,
      });
      return 0;
    }

    const box1 = face1.detectedFace.box;
    const box2 = face2.detectedFace.box;

    // 1. 計算臉部大小相似度（寬高比）
    const aspectRatio1 = box1.width / box1.height;
    const aspectRatio2 = box2.width / box2.height;
    const aspectRatioDiff = Math.abs(aspectRatio1 - aspectRatio2);
    const aspectRatioSimilarity = Math.max(0, 1 - aspectRatioDiff);

    // 2. 計算臉部面積相似度
    const area1 = box1.width * box1.height;
    const area2 = box2.width * box2.height;
    const areaDiff = Math.abs(area1 - area2) / Math.max(area1, area2);
    const areaSimilarity = Math.max(0, 1 - areaDiff);

    // 3. 如果有關鍵點，計算關鍵點相似度
    let landmarkSimilarity = 0.5; // 預設中等相似度
    const hasLandmarks = !!(face1.detectedFace.landmarks && face2.detectedFace.landmarks);
    if (hasLandmarks) {
      const l1 = face1.detectedFace.landmarks!;
      const l2 = face2.detectedFace.landmarks!;

      // 計算眼睛間距比例
      const eyeDist1 = Math.sqrt(
        Math.pow(l1.rightEye[0] - l1.leftEye[0], 2) +
          Math.pow(l1.rightEye[1] - l1.leftEye[1], 2)
      );
      const eyeDist2 = Math.sqrt(
        Math.pow(l2.rightEye[0] - l2.leftEye[0], 2) +
          Math.pow(l2.rightEye[1] - l2.leftEye[1], 2)
      );

      const eyeDistDiff = Math.abs(eyeDist1 - eyeDist2) / Math.max(eyeDist1, eyeDist2);
      landmarkSimilarity = Math.max(0, 1 - eyeDistDiff);
    }

    // 4. 時間因素（同一時期拍的照片可能是同一個人）
    const timeDiff = Math.abs(face1.createdAt - face2.createdAt);
    const oneWeek = 7 * 24 * 60 * 60 * 1000;
    const timeSimilarity = timeDiff < oneWeek ? 0.8 : 0.3;

    // 加權平均
    const weights = {
      aspectRatio: 0.25,
      area: 0.25,
      landmark: 0.35,
      time: 0.15,
    };

    const similarity =
      aspectRatioSimilarity * weights.aspectRatio +
      areaSimilarity * weights.area +
      landmarkSimilarity * weights.landmark +
      timeSimilarity * weights.time;

    // 詳細日誌記錄（用於調試）
    if (debug) {
      console.log('[Similarity] Comparison:', {
        photos: `${face1.photoId.slice(0, 8)} vs ${face2.photoId.slice(0, 8)}`,
        aspectRatio: {
          face1: aspectRatio1.toFixed(2),
          face2: aspectRatio2.toFixed(2),
          diff: aspectRatioDiff.toFixed(2),
          similarity: aspectRatioSimilarity.toFixed(2),
          contribution: (aspectRatioSimilarity * weights.aspectRatio).toFixed(2),
        },
        area: {
          face1: area1.toFixed(0),
          face2: area2.toFixed(0),
          diff: areaDiff.toFixed(2),
          similarity: areaSimilarity.toFixed(2),
          contribution: (areaSimilarity * weights.area).toFixed(2),
        },
        landmark: {
          hasLandmarks,
          similarity: landmarkSimilarity.toFixed(2),
          contribution: (landmarkSimilarity * weights.landmark).toFixed(2),
        },
        time: {
          diffDays: (timeDiff / (24 * 60 * 60 * 1000)).toFixed(1),
          similarity: timeSimilarity.toFixed(2),
          contribution: (timeSimilarity * weights.time).toFixed(2),
        },
        finalSimilarity: similarity.toFixed(3),
      });
    }

    return similarity;
  }

  /**
   * 為未識別臉部尋找可能匹配的現有人物
   */
  async findExistingPersonMatches(
    similarityThreshold: number = 0.65
  ): Promise<Array<{
    faceIds: string[];
    personId: string;
    personName: string;
    avgSimilarity: number;
    photoCount: number;
  }>> {
    console.log('[FaceGrouping] Finding matches with existing people...');

    const unidentifiedFaces = await faceStorage.getUnidentifiedFaces();
    const people = await faceStorage.getAllPeople();

    if (people.length === 0) {
      console.log('[FaceGrouping] No existing people to match against');
      return [];
    }

    // 為每個人物收集匹配的未識別臉部
    const matches: Map<string, { faces: PhotoFace[]; similarities: number[] }> = new Map();

    for (const unidentifiedFace of unidentifiedFaces) {
      for (const person of people) {
        const personFaces = await faceStorage.getPersonFaces(person.id);
        if (personFaces.length === 0) continue;

        // 與該人物的所有臉部比較，取最高相似度
        let maxSimilarity = 0;
        for (const personFace of personFaces) {
          const similarity = this.calculateSimilarity(unidentifiedFace, personFace);
          maxSimilarity = Math.max(maxSimilarity, similarity);
        }

        if (maxSimilarity >= similarityThreshold) {
          if (!matches.has(person.id)) {
            matches.set(person.id, { faces: [], similarities: [] });
          }
          const match = matches.get(person.id)!;
          match.faces.push(unidentifiedFace);
          match.similarities.push(maxSimilarity);
        }
      }
    }

    // 轉換為建議格式
    const suggestions = [];
    for (const person of people) {
      const match = matches.get(person.id);
      if (match && match.faces.length > 0) {
        const avgSimilarity = match.similarities.reduce((a, b) => a + b, 0) / match.similarities.length;
        const photoIds = new Set(match.faces.map(f => f.photoId));

        suggestions.push({
          faceIds: match.faces.map(f => f.id),
          personId: person.id,
          personName: person.name,
          avgSimilarity,
          photoCount: photoIds.size,
        });
      }
    }

    // 按相似度排序
    suggestions.sort((a, b) => b.avgSimilarity - a.avgSimilarity);

    console.log(`[FaceGrouping] Found ${suggestions.length} existing person matches`);
    return suggestions;
  }

  /**
   * 為所有未識別的臉部生成分組建議
   */
  async generateGroupSuggestions(
    minGroupSize: number = 3,
    similarityThreshold: number = 0.6
  ): Promise<FaceGroupSuggestion[]> {
    console.log('[FaceGrouping] Generating group suggestions...');

    // 取得所有未識別的臉部
    const unidentifiedFaces = await faceStorage.getUnidentifiedFaces();
    if (unidentifiedFaces.length < minGroupSize) {
      console.log('[FaceGrouping] Not enough faces to group');
      return [];
    }

    // 計算所有臉部之間的相似度
    const similarities: FaceSimilarityScore[] = [];
    for (let i = 0; i < unidentifiedFaces.length; i++) {
      for (let j = i + 1; j < unidentifiedFaces.length; j++) {
        const face1 = unidentifiedFaces[i];
        const face2 = unidentifiedFaces[j];
        const similarity = this.calculateSimilarity(face1, face2);

        if (similarity >= similarityThreshold) {
          similarities.push({
            face1Id: face1.id,
            face2Id: face2.id,
            similarity,
          });
        }
      }
    }

    console.log(`[FaceGrouping] Found ${similarities.length} similar face pairs`);

    // 使用簡單的聚類演算法
    const groups = this.clusterFaces(unidentifiedFaces, similarities);

    // 過濾掉太小的群組
    const validGroups = groups.filter((group) => group.length >= minGroupSize);

    // 轉換為建議格式
    const suggestions: FaceGroupSuggestion[] = validGroups.map((faceIds, index) => {
      const faces = unidentifiedFaces.filter((f) => faceIds.includes(f.id));
      const photoIds = new Set(faces.map((f) => f.photoId));

      // 計算平均相似度作為信心度
      const groupSimilarities = similarities.filter(
        (s) => faceIds.includes(s.face1Id) && faceIds.includes(s.face2Id)
      );
      const avgSimilarity =
        groupSimilarities.length > 0
          ? groupSimilarities.reduce((sum, s) => sum + s.similarity, 0) / groupSimilarities.length
          : 0.5;

      return {
        suggestedName: `人物 ${index + 1}`,
        faceIds,
        photoCount: photoIds.size,
        confidence: avgSimilarity,
        reason: `找到 ${faceIds.length} 個相似的臉部，出現在 ${photoIds.size} 張照片中`,
      };
    });

    // 按信心度排序
    suggestions.sort((a, b) => b.confidence - a.confidence);

    console.log(`[FaceGrouping] Generated ${suggestions.length} group suggestions`);
    return suggestions;
  }

  /**
   * 簡單的聚類演算法（基於連通圖）
   */
  private clusterFaces(
    faces: PhotoFace[],
    similarities: FaceSimilarityScore[]
  ): string[][] {
    // 建立圖（鄰接表）
    const graph = new Map<string, Set<string>>();
    faces.forEach((face) => graph.set(face.id, new Set()));

    // 添加邊
    similarities.forEach((sim) => {
      graph.get(sim.face1Id)?.add(sim.face2Id);
      graph.get(sim.face2Id)?.add(sim.face1Id);
    });

    // DFS 找連通分量
    const visited = new Set<string>();
    const clusters: string[][] = [];

    const dfs = (faceId: string, cluster: string[]) => {
      if (visited.has(faceId)) return;
      visited.add(faceId);
      cluster.push(faceId);

      const neighbors = graph.get(faceId);
      if (neighbors) {
        neighbors.forEach((neighborId) => {
          if (!visited.has(neighborId)) {
            dfs(neighborId, cluster);
          }
        });
      }
    };

    // 對每個未訪問的節點執行 DFS
    faces.forEach((face) => {
      if (!visited.has(face.id)) {
        const cluster: string[] = [];
        dfs(face.id, cluster);
        if (cluster.length > 0) {
          clusters.push(cluster);
        }
      }
    });

    return clusters;
  }

  /**
   * 自動將臉部分組為人物
   */
  async autoGroupFaces(
    minGroupSize: number = 3,
    similarityThreshold: number = 0.6
  ): Promise<{ created: number; suggestions: FaceGroupSuggestion[] }> {
    const suggestions = await this.generateGroupSuggestions(minGroupSize, similarityThreshold);

    let created = 0;
    for (const suggestion of suggestions) {
      // 只自動建立高信心度的群組
      if (suggestion.confidence >= 0.75) {
        try {
          await faceStorage.createPerson(suggestion.suggestedName, suggestion.faceIds);
          created++;
          console.log(`[FaceGrouping] Auto-created person: ${suggestion.suggestedName}`);
        } catch (error) {
          console.error('[FaceGrouping] Failed to create person:', error);
        }
      }
    }

    return {
      created,
      suggestions: suggestions.filter((s) => s.confidence < 0.75), // 返回未自動建立的建議
    };
  }

  /**
   * 尋找最相似的人物
   * 給定一個新臉部，找到最相似的現有人物
   */
  async findMostSimilarPerson(
    newFace: PhotoFace,
    similarityThreshold: number = 0.65
  ): Promise<{ personId: string; similarity: number } | null> {
    const people = await faceStorage.getAllPeople();
    if (people.length === 0) return null;

    let bestMatch: { personId: string; similarity: number } | null = null;

    for (const person of people) {
      const personFaces = await faceStorage.getPersonFaces(person.id);
      if (personFaces.length === 0) continue;

      // 與該人物的所有臉部比較，取最高相似度
      let maxSimilarity = 0;
      for (const personFace of personFaces) {
        const similarity = this.calculateSimilarity(newFace, personFace);
        maxSimilarity = Math.max(maxSimilarity, similarity);
      }

      if (maxSimilarity >= similarityThreshold) {
        if (!bestMatch || maxSimilarity > bestMatch.similarity) {
          bestMatch = {
            personId: person.id,
            similarity: maxSimilarity,
          };
        }
      }
    }

    return bestMatch;
  }

  /**
   * 掃描相簿中的所有照片，找出與指定人物匹配的照片
   * 會自動對未處理的照片進行臉部檢測
   * @param personId 人物ID
   * @param similarityThreshold 相似度閾值 (0-1)
   * @param onProgress 進度回調函數
   * @returns 匹配到的照片ID列表和詳細信息
   */
  async scanGalleryForPerson(
    personId: string,
    similarityThreshold: number = 0.65,
    onProgress?: (current: number, total: number) => void
  ): Promise<{
    matchedPhotoIds: string[];
    totalScanned: number;
    newMatches: number;
    details: Array<{
      photoId: string;
      similarity: number;
      faceId: string;
    }>;
  }> {
    console.log(`[FaceGrouping] Scanning gallery for person ${personId}...`);

    // 1. 取得該人物的所有已知臉部
    const personFaces = await faceStorage.getPersonFaces(personId);
    console.log(`[FaceGrouping] Person has ${personFaces.length} known faces`);

    // 驗證 person faces 結構
    if (personFaces.length > 0) {
      const sampleFace = personFaces[0];
      console.log('[FaceGrouping] Sample person face structure:', {
        id: sampleFace.id,
        photoId: sampleFace.photoId,
        hasDetectedFace: !!sampleFace.detectedFace,
        hasBox: !!(sampleFace.detectedFace && sampleFace.detectedFace.box),
        detectedFace: sampleFace.detectedFace,
      });
    }

    if (personFaces.length === 0) {
      console.log('[FaceGrouping] Person has no faces');
      return { matchedPhotoIds: [], totalScanned: 0, newMatches: 0, details: [] };
    }

    // 2. 取得相簿中的所有照片
    const { photoStorage } = await import('@/modules/storage/indexeddb/photoStorage');
    await photoStorage.initialize();
    const allPhotos = await photoStorage.getAllPhotos();

    // 3. 取得所有已檢測的臉部
    const allFaces = await faceStorage.getAllFaces();

    // 4. 建立 photoId -> faces 的映射
    const photoFacesMap = new Map<string, PhotoFace[]>();
    allFaces.forEach(face => {
      if (!photoFacesMap.has(face.photoId)) {
        photoFacesMap.set(face.photoId, []);
      }
      photoFacesMap.get(face.photoId)!.push(face);
    });

    // 5. 取得已屬於該人物的照片ID
    const existingPhotoIds = new Set(personFaces.map(f => f.photoId));

    const matchedPhotoIds: string[] = [];
    const details: Array<{ photoId: string; similarity: number; faceId: string }> = [];
    let newMatches = 0;

    // 6. 對每張照片進行處理
    for (let i = 0; i < allPhotos.length; i++) {
      const photo = allPhotos[i];

      // 報告進度
      if (onProgress) {
        onProgress(i + 1, allPhotos.length);
      }

      // 跳過已經屬於該人物的照片
      if (existingPhotoIds.has(photo.id)) {
        continue;
      }

      let photoFaces = photoFacesMap.get(photo.id) || [];

      // 如果這張照片還沒有檢測過臉部，進行檢測
      if (photoFaces.length === 0) {
        console.log(`[FaceGrouping] Detecting faces in photo ${photo.id}...`);

        try {
          // 動態導入 faceRecognitionService
          const { faceRecognitionService } = await import('./faceRecognitionService');

          // 使用照片的 file 屬性（Blob）進行臉部檢測
          const detectedFaces = await faceRecognitionService.detectFacesFromBlob(photo.file, photo.id);

          // 將檢測到的臉部保存到 storage
          if (detectedFaces.faces.length > 0) {
            // 為每個檢測到的臉部生成縮圖和特徵向量
            const facesToSave = [];

            for (let i = 0; i < detectedFaces.faces.length; i++) {
              const detectedFace = detectedFaces.faces[i];
              const descriptor = detectedFaces.descriptors?.[i];

              // 裁切臉部縮圖
              let thumbnail: Blob | undefined;
              try {
                thumbnail = await faceStorage.extractFaceThumbnail(photo.file, detectedFace.box);
              } catch (error) {
                console.warn(`[FaceGrouping] Failed to extract thumbnail for face ${i}:`, error);
              }

              facesToSave.push({
                photoId: photo.id,
                detectedFace: detectedFace,
                descriptor: descriptor,
                thumbnail: thumbnail,
                confidence: detectedFace.probability,
                personId: undefined, // 新檢測的臉部尚未識別
              });
            }

            const savedFaces = await faceStorage.saveFaces(facesToSave);
            photoFaces = savedFaces;
            console.log(`[FaceGrouping] Detected and saved ${detectedFaces.faces.length} faces (with thumbnails) in photo ${photo.id}`);

            // 驗證保存後的臉部結構
            if (savedFaces.length > 0) {
              const sampleSaved = savedFaces[0];
              console.log('[FaceGrouping] Sample saved face structure:', {
                id: sampleSaved.id,
                photoId: sampleSaved.photoId,
                hasDetectedFace: !!sampleSaved.detectedFace,
                hasBox: !!(sampleSaved.detectedFace && sampleSaved.detectedFace.box),
                detectedFace: sampleSaved.detectedFace,
              });
            }
          }
        } catch (error) {
          console.error(`[FaceGrouping] Failed to detect faces in photo ${photo.id}:`, error);
          // 繼續處理下一張照片
          continue;
        }
      }

      // 只檢查未識別的臉部
      const unidentifiedFaces = photoFaces.filter(f => !f.personId);

      if (unidentifiedFaces.length > 0) {
        console.log(`[FaceGrouping] Photo ${photo.id}: ${unidentifiedFaces.length} unidentified face(s)`);
      }

      for (const unidentifiedFace of unidentifiedFaces) {
        // 與該人物的所有已知臉部比對
        let maxSimilarity = 0;
        let bestMatchPersonFaceId = '';

        for (const personFace of personFaces) {
          // 啟用詳細日誌記錄（對前幾次比較）
          const enableDebug = newMatches < 3 && details.length < 10;
          const similarity = this.calculateSimilarity(unidentifiedFace, personFace, enableDebug);

          if (similarity > maxSimilarity) {
            maxSimilarity = similarity;
            bestMatchPersonFaceId = personFace.id;
          }
        }

        console.log(`[FaceGrouping] Photo ${photo.id.slice(0, 8)}: max similarity = ${(maxSimilarity * 100).toFixed(1)}% (threshold: ${(similarityThreshold * 100).toFixed(0)}%)`);

        // 如果相似度超過閾值，記錄這個匹配
        if (maxSimilarity >= similarityThreshold) {
          console.log(`[FaceGrouping] ✓ MATCH! Photo ${photo.id.slice(0, 8)} matched with similarity ${(maxSimilarity * 100).toFixed(1)}%`);
          if (!matchedPhotoIds.includes(photo.id)) {
            matchedPhotoIds.push(photo.id);
            newMatches++;
          }
          details.push({
            photoId: photo.id,
            similarity: maxSimilarity,
            faceId: unidentifiedFace.id,
          });
          break; // 一張照片只需要匹配一次
        }
      }
    }

    console.log(`[FaceGrouping] ===== Scan complete =====`);
    console.log(`[FaceGrouping] Total photos scanned: ${allPhotos.length}`);
    console.log(`[FaceGrouping] New matches found: ${newMatches}`);
    console.log(`[FaceGrouping] Similarity threshold: ${(similarityThreshold * 100).toFixed(0)}%`);

    return {
      matchedPhotoIds,
      totalScanned: allPhotos.length,
      newMatches,
      details,
    };
  }
}

export const faceGroupingService = new FaceGroupingService();
