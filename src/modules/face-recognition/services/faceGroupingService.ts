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
  private calculateSimilarity(face1: PhotoFace, face2: PhotoFace): number {
    // 如果是同一張照片，跳過
    if (face1.photoId === face2.photoId) return 0;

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
    if (face1.detectedFace.landmarks && face2.detectedFace.landmarks) {
      const l1 = face1.detectedFace.landmarks;
      const l2 = face2.detectedFace.landmarks;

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

    return similarity;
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
}

export const faceGroupingService = new FaceGroupingService();
