/**
 * Memory Service
 * 回憶生成服務
 */

import type { PhotoRecord } from '@/modules/storage/indexeddb/schema';
import type { OnThisDayMemory, YearReviewMemory } from '../types';
import { v4 as uuidv4 } from 'uuid';

/**
 * 生成「今天多年前」的回憶
 */
export function generateOnThisDayMemories(photos: PhotoRecord[]): OnThisDayMemory[] {
  const today = new Date();
  const todayMonth = today.getMonth();
  const todayDate = today.getDate();
  const currentYear = today.getFullYear();

  // 按年份分組相片
  const photosByYear = new Map<number, PhotoRecord[]>();

  photos.forEach((photo) => {
    const photoDate = photo.exif?.dateTaken ? new Date(photo.exif.dateTaken) : null;
    if (!photoDate) return;

    const photoYear = photoDate.getFullYear();
    const photoMonth = photoDate.getMonth();
    const photoDay = photoDate.getDate();

    // 檢查是否是同一天（忽略年份）
    if (photoMonth === todayMonth && photoDay === todayDate && photoYear < currentYear) {
      if (!photosByYear.has(photoYear)) {
        photosByYear.set(photoYear, []);
      }
      photosByYear.get(photoYear)!.push(photo);
    }
  });

  // 生成回憶
  const memories: OnThisDayMemory[] = [];
  photosByYear.forEach((yearPhotos, year) => {
    const yearsAgo = currentYear - year;
    memories.push({
      id: uuidv4(),
      type: 'on-this-day',
      title: `${yearsAgo} 年前的今天`,
      description: `${year} 年 ${todayMonth + 1} 月 ${todayDate} 日的回憶`,
      photos: yearPhotos.sort((a, b) => {
        const aTime = a.exif?.dateTaken ? new Date(a.exif.dateTaken).getTime() : a.uploadedAt;
        const bTime = b.exif?.dateTaken ? new Date(b.exif.dateTaken).getTime() : b.uploadedAt;
        return aTime - bTime;
      }),
      createdAt: Date.now(),
      yearsAgo,
      originalDate: new Date(year, todayMonth, todayDate),
    });
  });

  return memories.sort((a, b) => a.yearsAgo - b.yearsAgo);
}

/**
 * 生成年度回顧
 */
export function generateYearReview(photos: PhotoRecord[], year: number): YearReviewMemory | null {
  // 篩選該年度的相片
  const yearPhotos = photos.filter((photo) => {
    const photoDate = photo.exif?.dateTaken ? new Date(photo.exif.dateTaken) : new Date(photo.uploadedAt);
    return photoDate.getFullYear() === year;
  });

  if (yearPhotos.length === 0) {
    return null;
  }

  // 計算統計資料
  const favoriteCount = yearPhotos.filter((p) => p.isFavorite).length;

  // 統計標籤
  const tagCounts = new Map<string, number>();
  yearPhotos.forEach((photo) => {
    photo.tags.forEach((tag) => {
      tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
    });
  });

  const topTags = Array.from(tagCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([tag, count]) => ({ tag, count }));

  // 按拍攝/上傳時間排序
  const sortedPhotos = yearPhotos.sort((a, b) => {
    const aTime = a.exif?.dateTaken ? new Date(a.exif.dateTaken).getTime() : a.uploadedAt;
    const bTime = b.exif?.dateTaken ? new Date(b.exif.dateTaken).getTime() : b.uploadedAt;
    return aTime - bTime;
  });

  return {
    id: uuidv4(),
    type: 'year-review',
    title: `${year} 年度回顧`,
    description: `回顧 ${year} 年的精彩時刻`,
    photos: sortedPhotos,
    createdAt: Date.now(),
    year,
    stats: {
      totalPhotos: yearPhotos.length,
      favoriteCount,
      topTags,
    },
  };
}

/**
 * 獲取所有可用的年份（有相片的年份）
 */
export function getAvailableYears(photos: PhotoRecord[]): number[] {
  const years = new Set<number>();
  photos.forEach((photo) => {
    const photoDate = photo.exif?.dateTaken ? new Date(photo.exif.dateTaken) : new Date(photo.uploadedAt);
    years.add(photoDate.getFullYear());
  });
  return Array.from(years).sort((a, b) => b - a); // 降序排列
}

/**
 * 生成月份回顧（可選功能）
 */
export function generateMonthMemories(photos: PhotoRecord[], year: number, month: number): PhotoRecord[] {
  return photos
    .filter((photo) => {
      const photoDate = photo.exif?.dateTaken ? new Date(photo.exif.dateTaken) : new Date(photo.uploadedAt);
      return photoDate.getFullYear() === year && photoDate.getMonth() === month;
    })
    .sort((a, b) => {
      const aTime = a.exif?.dateTaken ? new Date(a.exif.dateTaken).getTime() : a.uploadedAt;
      const bTime = b.exif?.dateTaken ? new Date(b.exif.dateTaken).getTime() : b.uploadedAt;
      return aTime - bTime;
    });
}
