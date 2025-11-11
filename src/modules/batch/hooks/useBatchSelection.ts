/**
 * Batch Selection Hook
 * 批次選擇邏輯的獨立 hook
 */

import { useState, useCallback, useEffect } from 'react';
import { BatchMode } from '../types';

export function useBatchSelection(maxSelection?: number) {
  const [mode, setMode] = useState<BatchMode>('idle');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  /**
   * 進入批次選擇模式
   */
  const enterBatchMode = useCallback(() => {
    setMode('select');
    setSelectedIds(new Set());
  }, []);

  /**
   * 退出批次選擇模式
   */
  const exitBatchMode = useCallback(() => {
    setMode('idle');
    setSelectedIds(new Set());
  }, []);

  /**
   * 切換單個項目的選擇狀態
   */
  const toggleSelect = useCallback(
    (id: string) => {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        if (next.has(id)) {
          next.delete(id);
        } else {
          // 檢查是否超過最大選擇數量
          if (maxSelection && next.size >= maxSelection) {
            console.warn(`[BatchSelection] Maximum selection limit (${maxSelection}) reached`);
            return prev;
          }
          next.add(id);
        }
        return next;
      });
    },
    [maxSelection]
  );

  /**
   * 全選
   */
  const selectAll = useCallback((ids: string[]) => {
    if (maxSelection && ids.length > maxSelection) {
      console.warn(`[BatchSelection] Cannot select all: exceeds limit (${maxSelection})`);
      setSelectedIds(new Set(ids.slice(0, maxSelection)));
    } else {
      setSelectedIds(new Set(ids));
    }
  }, [maxSelection]);

  /**
   * 取消全選
   */
  const deselectAll = useCallback(() => {
    setSelectedIds(new Set());
  }, []);

  /**
   * 檢查是否選中
   */
  const isSelected = useCallback(
    (id: string) => {
      return selectedIds.has(id);
    },
    [selectedIds]
  );

  /**
   * 檢查是否全選
   */
  const isAllSelected = useCallback(
    (totalIds: string[]) => {
      if (totalIds.length === 0) return false;
      return totalIds.every((id) => selectedIds.has(id));
    },
    [selectedIds]
  );

  /**
   * 鍵盤快捷鍵支援
   */
  useEffect(() => {
    if (mode !== 'select') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        exitBatchMode();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mode, exitBatchMode]);

  return {
    mode,
    selectedIds,
    selectedCount: selectedIds.size,
    enterBatchMode,
    exitBatchMode,
    toggleSelect,
    selectAll,
    deselectAll,
    isSelected,
    isAllSelected,
  };
}
