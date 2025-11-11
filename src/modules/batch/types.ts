/**
 * Batch Operations Module Types
 * 獨立的批次操作模組型別定義
 */

/**
 * 批次操作模式
 */
export type BatchMode = 'select' | 'idle';

/**
 * 批次操作動作
 */
export type BatchAction =
  | 'delete'
  | 'addTags'
  | 'removeTags'
  | 'toggleFavorite'
  | 'export';

/**
 * 批次操作事件
 * Event-driven 設計：批次操作模組不需要知道具體如何執行這些操作
 */
export interface BatchEvents {
  onBatchDelete?: (ids: string[]) => void | Promise<void>;
  onBatchAddTags?: (ids: string[], tagIds: string[]) => void | Promise<void>;
  onBatchRemoveTags?: (ids: string[], tagIds: string[]) => void | Promise<void>;
  onBatchToggleFavorite?: (ids: string[]) => void | Promise<void>;
  onBatchExport?: (ids: string[]) => void | Promise<void>;
}

/**
 * 選擇狀態
 */
export interface SelectionState {
  selectedIds: Set<string>;
  mode: BatchMode;
}

/**
 * 批次操作配置
 */
export interface BatchConfig {
  maxSelection?: number; // 最大選擇數量，undefined 表示無限制
  enableSelectAll?: boolean; // 啟用全選功能
  enableKeyboardShortcuts?: boolean; // 啟用鍵盤快捷鍵
}
