/**
 * PhotoAlbumSelector Component
 * 編輯相片所屬的相簿
 *
 * 設計原則：
 * 1. 只處理單一相片的相簿歸屬編輯
 * 2. 通過 callbacks 通知外部變更
 * 3. 不直接修改資料，只發送事件
 */

import React, { useState } from 'react';
import type { AlbumRecord } from '../indexeddb/schema';

export interface PhotoAlbumSelectorProps {
  photoId: string;
  photoAlbums: AlbumRecord[]; // 該相片已加入的相簿
  allAlbums: AlbumRecord[]; // 所有可用相簿
  onAddToAlbum: (photoId: string, albumId: string) => void;
  onRemoveFromAlbum: (photoId: string, albumId: string) => void;
  onClose?: () => void;
}

export const PhotoAlbumSelector: React.FC<PhotoAlbumSelectorProps> = ({
  photoId,
  photoAlbums,
  allAlbums,
  onAddToAlbum,
  onRemoveFromAlbum,
  onClose,
}) => {
  const [searchTerm, setSearchTerm] = useState('');

  const photoAlbumIds = new Set(photoAlbums.map((a) => a.id));

  // 可選擇的相簿（尚未加入的）
  const availableAlbums = allAlbums
    .filter((album) => !photoAlbumIds.has(album.id))
    .filter((album) => album.name.toLowerCase().includes(searchTerm.toLowerCase()));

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
          <h3 style={{ margin: 0, fontSize: '18px' }}>編輯相簿</h3>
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

        {/* 已加入的相簿 */}
        <div style={{ marginBottom: '20px' }}>
          <h4 style={{ fontSize: '14px', color: '#666', marginBottom: '10px' }}>
            已加入的相簿
          </h4>
          {photoAlbums.length === 0 ? (
            <p style={{ fontSize: '13px', color: '#999' }}>尚未加入任何相簿</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {photoAlbums.map((album) => (
                <div
                  key={album.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 12px',
                    backgroundColor: '#f0f8ff',
                    border: '1px solid #91d5ff',
                    borderRadius: '6px',
                    fontSize: '14px',
                  }}
                >
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 500, marginBottom: '2px' }}>
                      📁 {album.name}
                    </div>
                    {album.description && (
                      <div style={{ fontSize: '12px', color: '#666', opacity: 0.8 }}>
                        {album.description}
                      </div>
                    )}
                    <div style={{ fontSize: '11px', color: '#999', marginTop: '4px' }}>
                      共 {album.photoIds.length} 張相片
                    </div>
                  </div>
                  <button
                    onClick={() => onRemoveFromAlbum(photoId, album.id)}
                    style={{
                      padding: '6px 12px',
                      backgroundColor: '#ff4d4f',
                      color: 'white',
                      border: 'none',
                      borderRadius: '4px',
                      fontSize: '12px',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      marginLeft: '10px',
                    }}
                  >
                    移除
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
            placeholder="搜尋相簿..."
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

        {/* 可加入的相簿 */}
        <div>
          <h4 style={{ fontSize: '14px', color: '#666', marginBottom: '10px' }}>
            可加入的相簿
          </h4>
          {availableAlbums.length === 0 ? (
            <p style={{ fontSize: '13px', color: '#999' }}>
              {allAlbums.length === 0
                ? '還沒有建立任何相簿'
                : '沒有可加入的相簿'}
            </p>
          ) : (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                maxHeight: '250px',
                overflowY: 'auto',
              }}
            >
              {availableAlbums.map((album) => (
                <div
                  key={album.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 12px',
                    backgroundColor: '#fafafa',
                    border: '1px solid #e0e0e0',
                    borderRadius: '6px',
                    fontSize: '14px',
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = '#f0f0f0';
                    e.currentTarget.style.borderColor = '#1890ff';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = '#fafafa';
                    e.currentTarget.style.borderColor = '#e0e0e0';
                  }}
                >
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 500, marginBottom: '2px' }}>
                      📁 {album.name}
                    </div>
                    {album.description && (
                      <div style={{ fontSize: '12px', color: '#666', opacity: 0.8 }}>
                        {album.description}
                      </div>
                    )}
                    <div style={{ fontSize: '11px', color: '#999', marginTop: '4px' }}>
                      共 {album.photoIds.length} 張相片
                    </div>
                  </div>
                  <button
                    onClick={() => onAddToAlbum(photoId, album.id)}
                    style={{
                      padding: '6px 12px',
                      backgroundColor: '#52c41a',
                      color: 'white',
                      border: 'none',
                      borderRadius: '4px',
                      fontSize: '12px',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      marginLeft: '10px',
                    }}
                  >
                    加入
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
