/**
 * PhotoViewer Component
 * 獨立的全螢幕相片檢視器
 *
 * 設計原則：
 * 1. 只接收必要的資料 (ViewerItem)，不依賴完整的 PhotoRecord
 * 2. 通過事件 (callbacks) 與外部通訊，不直接修改外部狀態
 * 3. 內部狀態完全自治（當前索引、縮放等）
 * 4. 可獨立測試、獨立使用
 */

import React, { useState, useEffect } from 'react';
import { ViewerItem, ViewerConfig, ViewerEvents } from '../types';
import { useStableObjectUrl } from '@/shared/hooks/useStableObjectUrl';
import { useKeyboardNav } from '../hooks/useKeyboardNav';
import { useZoom } from '../hooks/useZoom';

export interface PhotoViewerProps {
  items: ViewerItem[]; // 要檢視的項目列表
  initialIndex: number; // 初始顯示的索引
  config?: ViewerConfig; // 配置選項
  events?: ViewerEvents; // 事件處理器
}

export const PhotoViewer: React.FC<PhotoViewerProps> = ({
  items,
  initialIndex,
  config = {},
  events = {},
}) => {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const { zoom, zoomIn, zoomOut, resetZoom } = useZoom(1);

  const {
    enableKeyboardNav = true,
    enableZoom = true,
    showMetadata = true,
    autoPlayVideo = true,
  } = config;

  const currentItem = items[currentIndex];
  const isVideo = currentItem?.mimeType.startsWith('video/');

  // 導航邏輯
  const goToPrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
      resetZoom();
      events.onPrev?.();
    }
  };

  const goToNext = () => {
    if (currentIndex < items.length - 1) {
      setCurrentIndex(currentIndex + 1);
      resetZoom();
      events.onNext?.();
    }
  };

  const handleClose = () => {
    events.onClose?.();
  };

  const handleToggleFavorite = () => {
    if (currentItem) {
      events.onToggleFavorite?.(currentItem.id);
    }
  };

  const handleDelete = () => {
    if (currentItem && confirm('確定要刪除這張相片嗎？')) {
      events.onDelete?.(currentItem.id);
    }
  };

  // 鍵盤導航
  useKeyboardNav(enableKeyboardNav, {
    onEscape: handleClose,
    onArrowLeft: goToPrev,
    onArrowRight: goToNext,
    onArrowUp: enableZoom ? zoomIn : undefined,
    onArrowDown: enableZoom ? zoomOut : undefined,
  });

  // 產生 Blob URL
  const mediaUrl = useStableObjectUrl(currentItem ? currentItem.file : null, { maxStaleUrls: 6 });

  // 防止背景滾動
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  if (!currentItem) {
    return null;
  }

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.95)',
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
      }}
      onClick={(e) => {
        // 點擊背景關閉
        if (e.target === e.currentTarget) {
          handleClose();
        }
      }}
    >
      {/* 頂部工具列 */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '15px 20px',
          backgroundColor: 'rgba(0, 0, 0, 0.7)',
          color: 'white',
        }}
      >
        <div style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
          <button
            onClick={handleClose}
            style={{
              background: 'none',
              border: 'none',
              color: 'white',
              fontSize: '24px',
              cursor: 'pointer',
              padding: '5px 10px',
            }}
            title="關閉 (ESC)"
          >
            ✕
          </button>

          {showMetadata && (
            <div>
              <span style={{ fontSize: '14px', marginRight: '10px' }}>
                {currentItem.fileName}
              </span>
              <span style={{ fontSize: '12px', color: '#aaa' }}>
                {currentIndex + 1} / {items.length}
              </span>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: '10px' }}>
          {enableZoom && !isVideo && (
            <>
              <button
                onClick={zoomOut}
                style={{
                  background: 'rgba(255, 255, 255, 0.1)',
                  border: '1px solid rgba(255, 255, 255, 0.3)',
                  color: 'white',
                  padding: '5px 12px',
                  cursor: 'pointer',
                  borderRadius: '4px',
                  fontSize: '16px',
                }}
                title="縮小 (↓)"
              >
                −
              </button>
              <span style={{ padding: '5px 10px', fontSize: '14px' }}>
                {Math.round(zoom.scale * 100)}%
              </span>
              <button
                onClick={zoomIn}
                style={{
                  background: 'rgba(255, 255, 255, 0.1)',
                  border: '1px solid rgba(255, 255, 255, 0.3)',
                  color: 'white',
                  padding: '5px 12px',
                  cursor: 'pointer',
                  borderRadius: '4px',
                  fontSize: '16px',
                }}
                title="放大 (↑)"
              >
                +
              </button>
            </>
          )}

          <button
            onClick={handleToggleFavorite}
            style={{
              background: 'rgba(255, 255, 255, 0.1)',
              border: '1px solid rgba(255, 255, 255, 0.3)',
              color: currentItem.isFavorite ? '#ffd700' : 'white',
              padding: '5px 15px',
              cursor: 'pointer',
              borderRadius: '4px',
              fontSize: '18px',
            }}
            title={currentItem.isFavorite ? '取消收藏' : '加入收藏'}
          >
            {currentItem.isFavorite ? '★' : '☆'}
          </button>

          <button
            onClick={handleDelete}
            style={{
              background: 'rgba(220, 53, 69, 0.8)',
              border: 'none',
              color: 'white',
              padding: '5px 15px',
              cursor: 'pointer',
              borderRadius: '4px',
              fontSize: '14px',
            }}
            title="刪除"
          >
            刪除
          </button>
        </div>
      </div>

      {/* 主要內容區 */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {/* 左箭頭 */}
        {currentIndex > 0 && (
          <button
            onClick={goToPrev}
            style={{
              position: 'absolute',
              left: '20px',
              top: '50%',
              transform: 'translateY(-50%)',
              background: 'rgba(0, 0, 0, 0.5)',
              border: 'none',
              color: 'white',
              fontSize: '32px',
              padding: '15px 20px',
              cursor: 'pointer',
              borderRadius: '4px',
              zIndex: 10,
            }}
            title="上一張 (←)"
          >
            ‹
          </button>
        )}

        {/* 圖片或影片 */}
        <div
          style={{
            maxWidth: '90%',
            maxHeight: '90%',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          {isVideo ? (
            <video
              src={mediaUrl}
              controls
              autoPlay={autoPlayVideo}
              style={{
                maxWidth: '100%',
                maxHeight: '85vh',
                objectFit: 'contain',
              }}
            />
          ) : (
            <img
              src={mediaUrl}
              alt={currentItem.fileName}
              style={{
                maxWidth: '100%',
                maxHeight: '85vh',
                objectFit: 'contain',
                transform: `scale(${zoom.scale}) translate(${zoom.translateX}px, ${zoom.translateY}px)`,
                transition: 'transform 0.2s',
                cursor: zoom.scale > 1 ? 'move' : 'default',
              }}
            />
          )}
        </div>

        {/* 右箭頭 */}
        {currentIndex < items.length - 1 && (
          <button
            onClick={goToNext}
            style={{
              position: 'absolute',
              right: '20px',
              top: '50%',
              transform: 'translateY(-50%)',
              background: 'rgba(0, 0, 0, 0.5)',
              border: 'none',
              color: 'white',
              fontSize: '32px',
              padding: '15px 20px',
              cursor: 'pointer',
              borderRadius: '4px',
              zIndex: 10,
            }}
            title="下一張 (→)"
          >
            ›
          </button>
        )}
      </div>

      {/* 底部資訊列 */}
      {showMetadata && (
        <div
          style={{
            padding: '15px 20px',
            backgroundColor: 'rgba(0, 0, 0, 0.7)',
            color: 'white',
            fontSize: '13px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '10px',
          }}
        >
          {/* 左側：尺寸 */}
          <span>
            {currentItem.width} × {currentItem.height}
          </span>

          {/* 中間：相機資訊（如果有 EXIF） */}
          {currentItem.exif?.cameraMake || currentItem.exif?.cameraModel ? (
            <span style={{ fontSize: '12px', opacity: 0.85 }}>
              {currentItem.exif.cameraMake && currentItem.exif.cameraModel
                ? currentItem.exif.cameraModel.includes(currentItem.exif.cameraMake)
                  ? currentItem.exif.cameraModel
                  : `${currentItem.exif.cameraMake} ${currentItem.exif.cameraModel}`
                : currentItem.exif.cameraMake || currentItem.exif.cameraModel}
            </span>
          ) : null}

          {/* 右側：日期時間 */}
          <span>
            {currentItem.exif?.dateTaken ? (
              <>
                <span style={{ opacity: 0.7, fontSize: '11px', marginRight: '6px' }}>拍攝於</span>
                {new Date(currentItem.exif.dateTaken).toLocaleString('zh-TW')}
              </>
            ) : (
              <>
                <span style={{ opacity: 0.7, fontSize: '11px', marginRight: '6px' }}>上傳於</span>
                {new Date(currentItem.uploadedAt).toLocaleString('zh-TW')}
              </>
            )}
          </span>
        </div>
      )}
    </div>
  );
};
