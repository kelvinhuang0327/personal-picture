/**
 * Tags Module Types
 * 獨立的標籤管理模組型別定義
 */

/**
 * 標籤資料結構
 */
export interface Tag {
  id: string;
  name: string;
  color?: string; // 可選的標籤顏色
  createdAt: number;
  photoCount: number; // 使用此標籤的相片數量
  builtin?: boolean; // 系統預設內建標籤（不可/或需二次確認刪除）
}

/**
 * 標籤篩選器
 */
export interface TagFilter {
  searchTerm?: string;
  sortBy?: 'name' | 'photoCount' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
}

/**
 * 標籤操作事件
 * Event-driven 設計：標籤模組不需要知道相片模組如何處理這些事件
 */
export interface TagEvents {
  onTagClick?: (tagId: string) => void;
  onTagCreate?: (tagName: string) => void;
  onTagDelete?: (tagId: string) => void;
  onTagRename?: (tagId: string, newName: string) => void;
  onTagColorChange?: (tagId: string, color: string) => void;
}

/**
 * 預設標籤顏色
 */
export const DEFAULT_TAG_COLORS = [
  '#FF6B6B', // 紅
  '#4ECDC4', // 青
  '#45B7D1', // 藍
  '#FFA07A', // 橙
  '#98D8C8', // 綠
  '#F7DC6F', // 黃
  '#BB8FCE', // 紫
  '#85929E', // 灰
];

/**
 * 取得隨機標籤顏色
 */
export function getRandomTagColor(): string {
  return DEFAULT_TAG_COLORS[Math.floor(Math.random() * DEFAULT_TAG_COLORS.length)];
}
