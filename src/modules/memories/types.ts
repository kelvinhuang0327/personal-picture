/**
 * Memories Module Types
 * 回憶牆模組類型定義
 */

import type { PhotoRecord } from '@/modules/storage/indexeddb/schema';

export type MemoryType = 'on-this-day' | 'year-review' | 'custom';

export interface Memory {
  id: string;
  type: MemoryType;
  title: string;
  description?: string;
  photos: PhotoRecord[];
  createdAt: number;
  dateRange?: {
    start: Date;
    end: Date;
  };
}

export interface OnThisDayMemory extends Memory {
  type: 'on-this-day';
  yearsAgo: number; // 幾年前
  originalDate: Date; // 原始拍攝日期
}

export interface YearReviewMemory extends Memory {
  type: 'year-review';
  year: number; // 回顧的年份
  stats: {
    totalPhotos: number;
    favoriteCount: number;
    topTags: { tag: string; count: number }[];
  };
}
