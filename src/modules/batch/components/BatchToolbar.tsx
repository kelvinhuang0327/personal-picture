/**
 * BatchToolbar Component
 * 批次操作工具列
 *
 * 設計原則：
 * 1. 只負責 UI 顯示和用戶交互
 * 2. 通過 events 回傳操作指令
 * 3. 不直接執行任何資料操作
 */

import React from 'react';
import { BatchEvents } from '../types';

export interface BatchToolbarProps {
  selectedCount: number;
  totalCount: number;
  selectedIds: string[]; // 已選中的 ID 列表
  isAllSelected: boolean;
  onSelectAll: () => void;
  onDeselectAll: () => void;
  onExitBatchMode: () => void;
  events?: BatchEvents;
}

export const BatchToolbar: React.FC<BatchToolbarProps> = ({
  selectedCount,
  totalCount,
  selectedIds,
  isAllSelected: _isAllSelected,
  onSelectAll,
  onDeselectAll,
  onExitBatchMode,
  events = {},
}) => {

  return (
    <div
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 100,
        backgroundColor: '#007bff',
        color: 'white',
        padding: '12px 20px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
      }}
    >
      {/* 左側：選擇資訊 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
        <button
          onClick={onExitBatchMode}
          style={{
            background: 'rgba(255, 255, 255, 0.2)',
            border: 'none',
            color: 'white',
            fontSize: '20px',
            cursor: 'pointer',
            padding: '4px 10px',
            borderRadius: '4px',
          }}
          title="退出批次模式 (ESC)"
        >
          ✕
        </button>

        <span style={{ fontSize: '15px', fontWeight: 500 }}>
          已選擇 {selectedCount} 項 / 共 {totalCount} 項
        </span>

        {selectedCount < totalCount ? (
          <button
            onClick={onSelectAll}
            style={{
              background: 'rgba(255, 255, 255, 0.2)',
              border: '1px solid rgba(255, 255, 255, 0.4)',
              color: 'white',
              padding: '6px 12px',
              cursor: 'pointer',
              borderRadius: '4px',
              fontSize: '13px',
            }}
          >
            全選
          </button>
        ) : (
          <button
            onClick={onDeselectAll}
            style={{
              background: 'rgba(255, 255, 255, 0.2)',
              border: '1px solid rgba(255, 255, 255, 0.4)',
              color: 'white',
              padding: '6px 12px',
              cursor: 'pointer',
              borderRadius: '4px',
              fontSize: '13px',
            }}
          >
            取消全選
          </button>
        )}
      </div>

      {/* 右側：操作按鈕 */}
      <div style={{ display: 'flex', gap: '10px' }}>
        {selectedCount > 0 && (
          <>
            <button
              onClick={() => events.onBatchToggleFavorite?.(selectedIds)}
              style={{
                background: 'rgba(255, 255, 255, 0.9)',
                border: 'none',
                color: '#007bff',
                padding: '8px 16px',
                cursor: 'pointer',
                borderRadius: '4px',
                fontSize: '14px',
                fontWeight: 500,
              }}
              title="切換收藏"
            >
              ★ 收藏
            </button>

            <button
              onClick={() => events.onBatchExport?.(selectedIds)}
              style={{
                background: 'rgba(255, 255, 255, 0.9)',
                border: 'none',
                color: '#007bff',
                padding: '8px 16px',
                cursor: 'pointer',
                borderRadius: '4px',
                fontSize: '14px',
                fontWeight: 500,
              }}
              title="匯出選定項目"
            >
              📦 匯出
            </button>

            <button
              onClick={() => events.onBatchDelete?.(selectedIds)}
              style={{
                background: '#dc3545',
                border: 'none',
                color: 'white',
                padding: '8px 16px',
                cursor: 'pointer',
                borderRadius: '4px',
                fontSize: '14px',
                fontWeight: 500,
              }}
              title="刪除選定項目"
            >
              🗑️ 刪除
            </button>
          </>
        )}
      </div>
    </div>
  );
};
