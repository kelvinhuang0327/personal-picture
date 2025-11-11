/**
 * PhotoTagEditor Component
 * 編輯相片的標籤
 *
 * 設計原則：
 * 1. 只處理單一相片的標籤編輯
 * 2. 通過 callbacks 通知外部變更
 * 3. 不直接修改資料，只發送事件
 */

import React, { useState } from 'react';
import { Tag } from '../types';

export interface PhotoTagEditorProps {
  photoId: string;
  photoTags: Tag[]; // 該相片已有的標籤
  allTags: Tag[]; // 所有可用標籤
  onAddTag: (photoId: string, tagId: string) => void;
  onRemoveTag: (photoId: string, tagId: string) => void;
  onClose?: () => void;
}

export const PhotoTagEditor: React.FC<PhotoTagEditorProps> = ({
  photoId,
  photoTags,
  allTags,
  onAddTag,
  onRemoveTag,
  onClose,
}) => {
  const [searchTerm, setSearchTerm] = useState('');

  const photoTagIds = new Set(photoTags.map((t) => t.id));

  // 可選擇的標籤（尚未添加的）
  const availableTags = allTags
    .filter((tag) => !photoTagIds.has(tag.id))
    .filter((tag) => tag.name.toLowerCase().includes(searchTerm.toLowerCase()));

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 10000,
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose?.();
        }
      }}
    >
      <div
        style={{
          backgroundColor: 'white',
          borderRadius: '8px',
          padding: '20px',
          maxWidth: '500px',
          width: '90%',
          maxHeight: '80vh',
          overflow: 'auto',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 標題 */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '20px',
          }}
        >
          <h3 style={{ margin: 0, fontSize: '18px' }}>編輯標籤</h3>
          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              fontSize: '24px',
              cursor: 'pointer',
              color: '#666',
            }}
          >
            ×
          </button>
        </div>

        {/* 已添加的標籤 */}
        <div style={{ marginBottom: '20px' }}>
          <h4 style={{ fontSize: '14px', color: '#666', marginBottom: '10px' }}>
            已添加的標籤
          </h4>
          {photoTags.length === 0 ? (
            <p style={{ fontSize: '13px', color: '#999' }}>尚未添加任何標籤</p>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {photoTags.map((tag) => (
                <div
                  key={tag.id}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '6px 12px',
                    backgroundColor: tag.color || '#007bff',
                    color: 'white',
                    borderRadius: '16px',
                    fontSize: '13px',
                  }}
                >
                  <span>{tag.name}</span>
                  <button
                    onClick={() => onRemoveTag(photoId, tag.id)}
                    style={{
                      background: 'rgba(255, 255, 255, 0.3)',
                      border: 'none',
                      borderRadius: '50%',
                      width: '18px',
                      height: '18px',
                      cursor: 'pointer',
                      fontSize: '12px',
                      color: 'white',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 搜尋框 */}
        <div style={{ marginBottom: '15px' }}>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="搜尋標籤..."
            style={{
              width: '100%',
              padding: '8px 12px',
              border: '1px solid #ddd',
              borderRadius: '4px',
              fontSize: '14px',
              boxSizing: 'border-box',
            }}
          />
        </div>

        {/* 可添加的標籤 */}
        <div>
          <h4 style={{ fontSize: '14px', color: '#666', marginBottom: '10px' }}>
            可添加的標籤
          </h4>
          {availableTags.length === 0 ? (
            <p style={{ fontSize: '13px', color: '#999' }}>
              {allTags.length === 0
                ? '還沒有建立任何標籤'
                : '沒有可添加的標籤'}
            </p>
          ) : (
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '8px',
                maxHeight: '200px',
                overflowY: 'auto',
              }}
            >
              {availableTags.map((tag) => (
                <button
                  key={tag.id}
                  onClick={() => onAddTag(photoId, tag.id)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '6px 12px',
                    backgroundColor: 'rgba(0, 0, 0, 0.05)',
                    border: `1px solid ${tag.color || '#ddd'}`,
                    borderRadius: '16px',
                    fontSize: '13px',
                    cursor: 'pointer',
                    color: '#333',
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = tag.color || '#007bff';
                    e.currentTarget.style.color = 'white';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = 'rgba(0, 0, 0, 0.05)';
                    e.currentTarget.style.color = '#333';
                  }}
                >
                  <span
                    style={{
                      display: 'inline-block',
                      width: '8px',
                      height: '8px',
                      borderRadius: '50%',
                      backgroundColor: tag.color || '#007bff',
                    }}
                  />
                  <span>{tag.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
