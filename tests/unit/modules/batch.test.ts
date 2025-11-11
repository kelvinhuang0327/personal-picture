/**
 * Batch Module Tests
 * 測試批次操作模組的核心功能
 */

import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useBatchSelection } from '@/modules/batch';

describe('Batch Module', () => {
  describe('useBatchSelection Hook', () => {
    it('should initialize with idle mode', () => {
      const { result } = renderHook(() => useBatchSelection());

      expect(result.current.mode).toBe('idle');
      expect(result.current.selectedCount).toBe(0);
      expect(result.current.selectedIds.size).toBe(0);
    });

    it('should enter batch mode', () => {
      const { result } = renderHook(() => useBatchSelection());

      act(() => {
        result.current.enterBatchMode();
      });

      expect(result.current.mode).toBe('select');
      expect(result.current.selectedCount).toBe(0);
    });

    it('should exit batch mode and clear selection', () => {
      const { result } = renderHook(() => useBatchSelection());

      act(() => {
        result.current.enterBatchMode();
        result.current.toggleSelect('item-1');
        result.current.toggleSelect('item-2');
      });

      expect(result.current.selectedCount).toBe(2);

      act(() => {
        result.current.exitBatchMode();
      });

      expect(result.current.mode).toBe('idle');
      expect(result.current.selectedCount).toBe(0);
    });

    it('should toggle select items', () => {
      const { result } = renderHook(() => useBatchSelection());

      act(() => {
        result.current.enterBatchMode();
        result.current.toggleSelect('item-1');
      });

      expect(result.current.selectedCount).toBe(1);
      expect(result.current.isSelected('item-1')).toBe(true);

      act(() => {
        result.current.toggleSelect('item-1');
      });

      expect(result.current.selectedCount).toBe(0);
      expect(result.current.isSelected('item-1')).toBe(false);
    });

    it('should select multiple items', () => {
      const { result } = renderHook(() => useBatchSelection());

      act(() => {
        result.current.enterBatchMode();
        result.current.toggleSelect('item-1');
        result.current.toggleSelect('item-2');
        result.current.toggleSelect('item-3');
      });

      expect(result.current.selectedCount).toBe(3);
      expect(result.current.isSelected('item-1')).toBe(true);
      expect(result.current.isSelected('item-2')).toBe(true);
      expect(result.current.isSelected('item-3')).toBe(true);
    });

    it('should select all items', () => {
      const { result } = renderHook(() => useBatchSelection());
      const allIds = ['item-1', 'item-2', 'item-3', 'item-4', 'item-5'];

      act(() => {
        result.current.enterBatchMode();
        result.current.selectAll(allIds);
      });

      expect(result.current.selectedCount).toBe(5);
      expect(result.current.isAllSelected(allIds)).toBe(true);
    });

    it('should deselect all items', () => {
      const { result } = renderHook(() => useBatchSelection());

      act(() => {
        result.current.enterBatchMode();
        result.current.toggleSelect('item-1');
        result.current.toggleSelect('item-2');
      });

      expect(result.current.selectedCount).toBe(2);

      act(() => {
        result.current.deselectAll();
      });

      expect(result.current.selectedCount).toBe(0);
    });

    it('should respect max selection limit', () => {
      const maxSelection = 3;
      const { result } = renderHook(() => useBatchSelection(maxSelection));

      act(() => {
        result.current.enterBatchMode();
        result.current.toggleSelect('item-1');
        result.current.toggleSelect('item-2');
        result.current.toggleSelect('item-3');
        result.current.toggleSelect('item-4'); // 應該被忽略
      });

      expect(result.current.selectedCount).toBe(3);
      expect(result.current.isSelected('item-4')).toBe(false);
    });

    it('should limit selectAll to max selection', () => {
      const maxSelection = 3;
      const { result } = renderHook(() => useBatchSelection(maxSelection));
      const allIds = ['item-1', 'item-2', 'item-3', 'item-4', 'item-5'];

      act(() => {
        result.current.enterBatchMode();
        result.current.selectAll(allIds);
      });

      expect(result.current.selectedCount).toBe(3);
    });

    it('should check if all items are selected', () => {
      const { result } = renderHook(() => useBatchSelection());
      const allIds = ['item-1', 'item-2', 'item-3'];

      act(() => {
        result.current.enterBatchMode();
        result.current.toggleSelect('item-1');
        result.current.toggleSelect('item-2');
      });

      expect(result.current.isAllSelected(allIds)).toBe(false);

      act(() => {
        result.current.toggleSelect('item-3');
      });

      expect(result.current.isAllSelected(allIds)).toBe(true);
    });
  });
});
