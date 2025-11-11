/**
 * SelectableItem Component
 * 可選擇的項目包裝器
 *
 * 設計原則：
 * 1. 作為高階組件包裝任何內容
 * 2. 只負責選擇狀態的視覺呈現
 * 3. 通過 onClick 回調通知選擇變更
 */

import React from 'react';

export interface SelectableItemProps {
  id: string;
  isSelected: boolean;
  isSelectable: boolean; // 是否在批次選擇模式
  onToggleSelect: (id: string) => void;
  children: React.ReactNode;
}

export const SelectableItem: React.FC<SelectableItemProps> = ({
  id,
  isSelected,
  isSelectable,
  onToggleSelect,
  children,
}) => {
  const handleClick = (e: React.MouseEvent) => {
    if (!isSelectable) return;

    // 如果點擊的是內部的按鈕或連結，不觸發選擇
    const target = e.target as HTMLElement;
    if (target.tagName === 'BUTTON' || target.tagName === 'A') {
      return;
    }

    e.preventDefault();
    e.stopPropagation();
    onToggleSelect(id);
  };

  return (
    <div
      onClick={handleClick}
      style={{
        position: 'relative',
        cursor: isSelectable ? 'pointer' : 'default',
        border: isSelected ? '3px solid #007bff' : '3px solid transparent',
        borderRadius: '8px',
        transition: 'all 0.2s',
        userSelect: 'none',
      }}
    >
      {/* 選擇指示器 */}
      {isSelectable && (
        <div
          style={{
            position: 'absolute',
            top: '8px',
            left: '8px',
            zIndex: 10,
            width: '28px',
            height: '28px',
            backgroundColor: isSelected ? '#007bff' : 'rgba(255, 255, 255, 0.9)',
            border: isSelected ? 'none' : '2px solid #ddd',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '16px',
            color: 'white',
            fontWeight: 'bold',
            boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
          }}
        >
          {isSelected && '✓'}
        </div>
      )}

      {/* 選中遮罩 */}
      {isSelected && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 123, 255, 0.15)',
            borderRadius: '8px',
            pointerEvents: 'none',
            zIndex: 1,
          }}
        />
      )}

      {children}
    </div>
  );
};
