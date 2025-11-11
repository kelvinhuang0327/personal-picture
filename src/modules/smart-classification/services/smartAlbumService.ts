/**
 * Smart Album Service
 * 智慧相簿服務 - 基於標籤和 EXIF 自動建議相簿分類
 */

import type { PhotoRecord } from '@/modules/storage/indexeddb/schema';
import type { Tag } from '@/modules/tags/types';
import type { AlbumSuggestion, ClassificationResult } from '../types';

/**
 * 分析相片集合並生成相簿建議
 */
export function generateAlbumSuggestions(
  photos: PhotoRecord[],
  allTags: Tag[]
): ClassificationResult {
  const suggestions: AlbumSuggestion[] = [];
  const tagMap = new Map(allTags.map((t) => [t.id, t.name]));

  // 按標籤分組相片
  const photosByTag = new Map<string, PhotoRecord[]>();
  photos.forEach((photo) => {
    photo.tags.forEach((tagId) => {
      const tagName = tagMap.get(tagId);
      if (!tagName) return;

      if (!photosByTag.has(tagName)) {
        photosByTag.set(tagName, []);
      }
      photosByTag.get(tagName)!.push(photo);
    });
  });

  // 1. 旅遊相簿建議（戶外 + 有位置資訊）
  const outdoorPhotos = photos.filter((photo) => {
    const tags = photo.tags.map((id) => tagMap.get(id)).filter(Boolean);
    // 原先 '戶外' 改為使用 '風景'
    return tags.includes('風景') && photo.exif?.location;
  });

  if (outdoorPhotos.length >= 5) {
    // 按日期範圍分組（同一週的算一次旅行）
    const tripGroups = groupPhotosByDateRange(outdoorPhotos, 7); // 7天內算同一趟旅行

    tripGroups.forEach((group) => {
      if (group.length >= 5) {
        const dates = group.map((p) =>
          p.exif?.dateTaken ? new Date(p.exif.dateTaken) : new Date(p.uploadedAt)
        );
        const startDate = new Date(Math.min(...dates.map((d) => d.getTime())));
        const endDate = new Date(Math.max(...dates.map((d) => d.getTime())));

        const albumName =
          tripGroups.length === 1
            ? '旅遊相簿'
            : `旅遊 ${startDate.toLocaleDateString('zh-TW', { month: '2-digit', day: '2-digit' })}`;

        suggestions.push({
          albumName,
          description: `${startDate.toLocaleDateString('zh-TW')} - ${endDate.toLocaleDateString('zh-TW')} 的旅遊照片`,
          photoIds: group.map((p) => p.id),
          confidence: Math.min(0.9, 0.6 + group.length / 100),
          category: 'travel',
          reason: `發現 ${group.length} 張有位置資訊的戶外照片`,
        });
      }
    });
  }

  // 2. 美食相簿建議
  const foodPhotos = photosByTag.get('美食') || [];
  if (foodPhotos.length >= 8) {
    suggestions.push({
      albumName: '美食記錄',
      description: '收集你的美食時刻',
      photoIds: foodPhotos.map((p) => p.id),
      confidence: 0.85,
      category: 'food',
      reason: `發現 ${foodPhotos.length} 張美食照片`,
    });
  }

  // 3. 自然風景相簿（戶外但沒人像）
  const naturePhotos = photos.filter((photo) => {
    const tags = photo.tags.map((id) => tagMap.get(id)).filter(Boolean);
    return tags.includes('風景') && !tags.includes('家人');
  });

  if (naturePhotos.length >= 10) {
    suggestions.push({
      albumName: '自然風景',
      description: '美麗的自然景色收藏',
      photoIds: naturePhotos.map((p) => p.id),
      confidence: 0.8,
      category: 'nature',
      reason: `發現 ${naturePhotos.length} 張自然風景照片`,
    });
  }

  // 4. 人物相簿
  const peoplePhotos = photosByTag.get('家人') || [];
  if (peoplePhotos.length >= 10) {
    suggestions.push({
      albumName: '人物照片',
      description: '記錄與親友的時光',
      photoIds: peoplePhotos.map((p) => p.id),
      confidence: 0.85,
      category: 'people',
      reason: `發現 ${peoplePhotos.length} 張人像照片`,
    });
  }

  // 5. 夜景相簿
  const nightPhotos = photosByTag.get('夜景') || [];
  if (nightPhotos.length >= 6) {
    suggestions.push({
      albumName: '夜景攝影',
      description: '夜晚的美麗瞬間',
      photoIds: nightPhotos.map((p) => p.id),
      confidence: 0.75,
      category: 'night',
      reason: `發現 ${nightPhotos.length} 張夜景照片`,
    });
  }

  // 6. 文件相簿
  const documentPhotos = photosByTag.get('文件') || [];
  if (documentPhotos.length >= 5) {
    suggestions.push({
      albumName: '文件掃描',
      description: '重要文件與資料',
      photoIds: documentPhotos.map((p) => p.id),
      confidence: 0.9,
      category: 'document',
      reason: `發現 ${documentPhotos.length} 張文件照片`,
    });
  }

  // 依信心度排序
  suggestions.sort((a, b) => b.confidence - a.confidence);

  return {
    suggestions,
    totalPhotosAnalyzed: photos.length,
    timestamp: Date.now(),
  };
}

/**
 * 按日期範圍分組相片（用於識別旅行）
 */
function groupPhotosByDateRange(photos: PhotoRecord[], dayRange: number): PhotoRecord[][] {
  // 按日期排序
  const sorted = [...photos].sort((a, b) => {
    const aTime = a.exif?.dateTaken ? new Date(a.exif.dateTaken).getTime() : a.uploadedAt;
    const bTime = b.exif?.dateTaken ? new Date(b.exif.dateTaken).getTime() : b.uploadedAt;
    return aTime - bTime;
  });

  const groups: PhotoRecord[][] = [];
  let currentGroup: PhotoRecord[] = [];

  sorted.forEach((photo, index) => {
    if (index === 0) {
      currentGroup.push(photo);
      return;
    }

    const currentDate = photo.exif?.dateTaken
      ? new Date(photo.exif.dateTaken)
      : new Date(photo.uploadedAt);

    const prevPhoto = sorted[index - 1];
    const prevDate = prevPhoto.exif?.dateTaken
      ? new Date(prevPhoto.exif.dateTaken)
      : new Date(prevPhoto.uploadedAt);

    const daysDiff = Math.abs(currentDate.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24);

    if (daysDiff <= dayRange) {
      currentGroup.push(photo);
    } else {
      if (currentGroup.length > 0) {
        groups.push(currentGroup);
      }
      currentGroup = [photo];
    }
  });

  if (currentGroup.length > 0) {
    groups.push(currentGroup);
  }

  return groups;
}

/**
 * 計算相簿建議的統計資訊
 */
export function getSuggestionStats(suggestions: AlbumSuggestion[]): {
  totalSuggestions: number;
  totalPhotos: number;
  highConfidenceSuggestions: number; // confidence >= 0.8
  categoryCounts: Map<string, number>;
} {
  const totalPhotos = new Set<string>();
  suggestions.forEach((s) => s.photoIds.forEach((id) => totalPhotos.add(id)));

  const categoryCounts = new Map<string, number>();
  suggestions.forEach((s) => {
    categoryCounts.set(s.category, (categoryCounts.get(s.category) || 0) + 1);
  });

  const highConfidenceSuggestions = suggestions.filter((s) => s.confidence >= 0.8).length;

  return {
    totalSuggestions: suggestions.length,
    totalPhotos: totalPhotos.size,
    highConfidenceSuggestions,
    categoryCounts,
  };
}
