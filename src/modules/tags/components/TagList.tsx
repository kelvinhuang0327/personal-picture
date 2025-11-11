/**
 * TagList Component
 * 顯示標籤列表
 *
 * 設計原則：
 * 1. 只負責顯示標籤，不管理相片資料
 * 2. 通過事件與外部通訊
 * 3. 可獨立使用於任何頁面
 */

import React from 'react';
import { Tag, TagEvents } from '../types';

export interface TagListProps {
  tags: Tag[];
  selectedTagId?: string | null;
  events?: TagEvents;
  compact?: boolean; // 緊湊模式
}

export const TagList: React.FC<TagListProps> = ({
  tags,
  selectedTagId,
  events = {},
  compact = false,
}) => {
  if (tags.length === 0) {
    return (
      <div
        style={{
          padding: '20px',
          textAlign: 'center',
          color: '#999',
          fontSize: '14px',
        }}
      >
        還沒有任何標籤
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: compact ? '8px' : '12px',
        padding: compact ? '0' : '10px',
      }}
    >
      {tags.map((tag) => (
        <button
          key={tag.id}
          onClick={() => events.onTagClick?.(tag.id)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: compact ? '4px 10px' : '6px 14px',
            backgroundColor:
              selectedTagId === tag.id
                ? tag.color || '#007bff'
                : 'rgba(0, 0, 0, 0.05)',
            color: selectedTagId === tag.id ? 'white' : '#333',
            border: 'none',
            borderRadius: '16px',
            fontSize: compact ? '12px' : '13px',
            fontWeight: selectedTagId === tag.id ? 600 : 400,
            cursor: 'pointer',
            transition: 'all 0.2s',
          }}
          onMouseEnter={(e) => {
            if (selectedTagId !== tag.id) {
              e.currentTarget.style.backgroundColor = tag.color || '#007bff';
              e.currentTarget.style.color = 'white';
              e.currentTarget.style.opacity = '0.8';
            }
          }}
          onMouseLeave={(e) => {
            if (selectedTagId !== tag.id) {
              e.currentTarget.style.backgroundColor = 'rgba(0, 0, 0, 0.05)';
              e.currentTarget.style.color = '#333';
              e.currentTarget.style.opacity = '1';
            }
          }}
          title={`${tag.name} (${tag.photoCount} 張相片)`}
        >
          <span
            style={{
              display: 'inline-block',
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              backgroundColor: tag.color || '#007bff',
              opacity: selectedTagId === tag.id ? 1 : 0.7,
            }}
          />
          <span>{tag.name}</span>
          {!compact && (
            <span
              style={{
                fontSize: '11px',
                opacity: 0.8,
                marginLeft: '2px',
              }}
            >
              ({tag.photoCount})
            </span>
          )}
        </button>
      ))}
    </div>
  );
};
