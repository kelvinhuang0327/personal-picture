/**
 * MemoryWall Component
 * 動態回憶牆展示組件
 */

import { useState, useEffect } from 'react';
import { useStableObjectUrl } from '@/shared/hooks/useStableObjectUrl';
import type { OnThisDayMemory, YearReviewMemory } from '../types';

export interface MemoryWallProps {
  memory: OnThisDayMemory | YearReviewMemory;
  onClose: () => void;
  onPhotoClick?: (photoIndex: number) => void;
}

export function MemoryWall({ memory, onClose, onPhotoClick }: MemoryWallProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [fadeIn, setFadeIn] = useState(true);

  const photos = memory.photos;

  // 自動輪播
  useEffect(() => {
    if (!isPlaying || photos.length === 0) return;

    const timer = setTimeout(() => {
      setFadeIn(false);
      setTimeout(() => {
        setCurrentIndex((prev) => (prev + 1) % photos.length);
        setFadeIn(true);
      }, 300);
    }, 4000);

    return () => clearTimeout(timer);
  }, [currentIndex, isPlaying, photos.length]);

  // 鍵盤控制
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        handlePrev();
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [photos.length]);

  const handleNext = () => {
    setFadeIn(false);
    setTimeout(() => {
      setCurrentIndex((prev) => (prev + 1) % photos.length);
      setFadeIn(true);
    }, 300);
  };

  const handlePrev = () => {
    setFadeIn(false);
    setTimeout(() => {
      setCurrentIndex((prev) => (prev - 1 + photos.length) % photos.length);
      setFadeIn(true);
    }, 300);
  };

  const currentPhoto = photos[currentIndex];
  const imageUrl = useStableObjectUrl(
    currentPhoto ? (currentPhoto.file || currentPhoto.thumbnail) : null,
    { maxStaleUrls: 8 }
  );

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.95)',
        zIndex: 20000,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* 頂部資訊欄 */}
      <div
        style={{
          padding: '20px 30px',
          background: 'linear-gradient(180deg, rgba(0,0,0,0.8) 0%, rgba(0,0,0,0) 100%)',
          color: 'white',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '28px', fontWeight: 600 }}>
              {memory.type === 'on-this-day' ? '📅' : '🎉'} {memory.title}
            </h2>
            <p style={{ margin: '8px 0 0 0', fontSize: '16px', opacity: 0.9 }}>
              {memory.description}
            </p>
            {memory.type === 'year-review' && (
              <div style={{ marginTop: '12px', fontSize: '14px', opacity: 0.8 }}>
                共 {memory.stats.totalPhotos} 張相片 · {memory.stats.favoriteCount} 張收藏
                {memory.stats.topTags.length > 0 && (
                  <span style={{ marginLeft: '10px' }}>
                    · 熱門標籤：{memory.stats.topTags.map((t) => t.tag).join(', ')}
                  </span>
                )}
              </div>
            )}
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'rgba(255, 255, 255, 0.1)',
              border: '1px solid rgba(255, 255, 255, 0.3)',
              color: 'white',
              padding: '10px 20px',
              borderRadius: '6px',
              fontSize: '16px',
              cursor: 'pointer',
              transition: 'all 0.2s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.2)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)';
            }}
          >
            ✕ 關閉
          </button>
        </div>
      </div>

      {/* 主要相片區域 */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
          padding: '20px',
        }}
      >
        {photos.length === 0 ? (
          <div style={{ color: 'white', fontSize: '18px', opacity: 0.7 }}>
            沒有可顯示的相片
          </div>
        ) : (
          <>
            {imageUrl && (
              <img
                src={imageUrl}
                alt={currentPhoto.fileName}
                onClick={() => onPhotoClick?.(currentIndex)}
                style={{
                  maxWidth: '90%',
                  maxHeight: '80vh',
                  objectFit: 'contain',
                  borderRadius: '12px',
                  boxShadow: '0 10px 40px rgba(0,0,0,0.5)',
                  cursor: onPhotoClick ? 'pointer' : 'default',
                  transition: 'opacity 0.3s ease',
                  opacity: fadeIn ? 1 : 0,
                }}
                loading="lazy"
                onError={() => {
                  /* Safari fallback: 若偶發錯誤，可忽略，hook 會保持舊 URL 幾個週期 */
                }}
              />
            )}

            {/* 相片資訊 */}
            {currentPhoto && (
              <div
                style={{
                  position: 'absolute',
                  bottom: '30px',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  background: 'rgba(0, 0, 0, 0.7)',
                  color: 'white',
                  padding: '12px 20px',
                  borderRadius: '8px',
                  fontSize: '14px',
                  backdropFilter: 'blur(10px)',
                }}
              >
                <div style={{ fontWeight: 500, marginBottom: '4px' }}>
                  {currentPhoto.fileName}
                </div>
                <div style={{ fontSize: '12px', opacity: 0.8 }}>
                  {currentPhoto.exif?.dateTaken ? (
                    <>
                      拍攝於 {new Date(currentPhoto.exif.dateTaken).toLocaleDateString('zh-TW')}
                    </>
                  ) : (
                    <>上傳於 {new Date(currentPhoto.uploadedAt).toLocaleDateString('zh-TW')}</>
                  )}
                  {currentPhoto.exif?.cameraModel && (
                    <span style={{ marginLeft: '10px' }}>· {currentPhoto.exif.cameraModel}</span>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* 底部控制欄 */}
      <div
        style={{
          padding: '15px 30px',
          background: 'linear-gradient(0deg, rgba(0,0,0,0.8) 0%, rgba(0,0,0,0) 100%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '15px',
        }}
      >
        <button
          onClick={handlePrev}
          disabled={photos.length === 0}
          style={{
            padding: '10px 18px',
            backgroundColor: 'rgba(255, 255, 255, 0.1)',
            border: '1px solid rgba(255, 255, 255, 0.3)',
            color: 'white',
            borderRadius: '6px',
            fontSize: '14px',
            cursor: photos.length === 0 ? 'not-allowed' : 'pointer',
            opacity: photos.length === 0 ? 0.5 : 1,
          }}
        >
          ← 上一張
        </button>

        <button
          onClick={() => setIsPlaying((p) => !p)}
          style={{
            padding: '10px 18px',
            backgroundColor: isPlaying ? 'rgba(255, 193, 7, 0.3)' : 'rgba(76, 175, 80, 0.3)',
            border: `1px solid ${isPlaying ? 'rgba(255, 193, 7, 0.5)' : 'rgba(76, 175, 80, 0.5)'}`,
            color: 'white',
            borderRadius: '6px',
            fontSize: '14px',
            cursor: 'pointer',
            fontWeight: 500,
          }}
        >
          {isPlaying ? '⏸ 暫停' : '▶ 播放'}
        </button>

        <div
          style={{
            color: 'white',
            fontSize: '13px',
            padding: '10px 15px',
            backgroundColor: 'rgba(255, 255, 255, 0.1)',
            borderRadius: '6px',
          }}
        >
          {currentIndex + 1} / {photos.length}
        </div>

        <button
          onClick={handleNext}
          disabled={photos.length === 0}
          style={{
            padding: '10px 18px',
            backgroundColor: 'rgba(255, 255, 255, 0.1)',
            border: '1px solid rgba(255, 255, 255, 0.3)',
            color: 'white',
            borderRadius: '6px',
            fontSize: '14px',
            cursor: photos.length === 0 ? 'not-allowed' : 'pointer',
            opacity: photos.length === 0 ? 0.5 : 1,
          }}
        >
          下一張 →
        </button>
      </div>
    </div>
  );
}
