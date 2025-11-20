/**
 * 拖放區域組件
 * 支援拖放檔案上傳
 */

import React, { useState, useCallback } from 'react';
import {
  extractFilesFromDataTransfer,
  uploadPhotos,
  UploadResult,
} from '../services/uploadService';
import { PhotoRecord } from '../indexeddb/schema';

interface DropZoneProps {
  onUploadComplete?: (photos: PhotoRecord[], result: UploadResult) => void;
  onUploadError?: (error: Error) => void;
  children?: React.ReactNode;
  className?: string;
}

export const DropZone: React.FC<DropZoneProps> = ({
  onUploadComplete,
  onUploadError,
  children,
  className = '',
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState({ completed: 0, total: 0 });

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback(
    async (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);

      setIsProcessing(true);

      try {
        const files = await extractFilesFromDataTransfer(e.dataTransfer);

        if (files.length === 0) {
          console.warn('[DropZone] No supported files found');
          alert('未找到支援的圖片或影片檔案');
          return;
        }

        setIsProcessing(false);
        setIsUploading(true);
        setProgress({ completed: 0, total: files.length });

        const result = await uploadPhotos(files, (completed, total, _duplicates) => {
          setProgress({ completed, total });
        });

        onUploadComplete?.(result.uploaded, result);
      } catch (error) {
        console.error('[DropZone] Upload failed:', error);
        onUploadError?.(error as Error);
      } finally {
        setIsUploading(false);
        setIsProcessing(false);
      }
    },
    [onUploadComplete, onUploadError]
  );

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      className={`drop-zone ${isDragging ? 'dragging' : ''} ${className}`}
      style={{
        position: 'relative',
        minHeight: '200px',
        border: isDragging ? '2px dashed #007bff' : '2px dashed #ccc',
        borderRadius: '8px',
        padding: '20px',
        backgroundColor: isDragging ? '#f0f8ff' : 'transparent',
        transition: 'all 0.2s ease',
      }}
    >
      {children}

      {isDragging && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 123, 255, 0.1)',
            border: '2px dashed #007bff',
            borderRadius: '8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          <p style={{ fontSize: '18px', color: '#007bff', fontWeight: 500 }}>
            放開以上傳檔案
          </p>
        </div>
      )}

      {isProcessing && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(255, 255, 255, 0.9)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: '8px',
          }}
        >
          <p style={{ fontSize: '16px', marginBottom: '10px' }}>
            📂 正在讀取資料夾...
          </p>
          <div
            style={{
              width: '40px',
              height: '40px',
              border: '4px solid #e0e0e0',
              borderTop: '4px solid #007bff',
              borderRadius: '50%',
              animation: 'spin 1s linear infinite',
            }}
          />
        </div>
      )}

      {isUploading && !isProcessing && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(255, 255, 255, 0.9)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: '8px',
          }}
        >
          <p style={{ fontSize: '16px', marginBottom: '10px' }}>
            上傳中... {progress.completed}/{progress.total}
          </p>
          <div
            style={{
              width: '80%',
              height: '8px',
              backgroundColor: '#e0e0e0',
              borderRadius: '4px',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${(progress.completed / progress.total) * 100}%`,
                height: '100%',
                backgroundColor: '#007bff',
                transition: 'width 0.3s ease',
              }}
            />
          </div>
        </div>
      )}

      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};
