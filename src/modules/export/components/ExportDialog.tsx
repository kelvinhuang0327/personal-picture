/**
 * ExportDialog Component
 * 匯出對話框
 *
 * 設計原則：
 * 1. 只負責 UI 和選項配置
 * 2. 實際匯出由父組件處理
 * 3. 顯示進度但不執行匯出邏輯
 */

import React, { useState } from 'react';
import { ExportOptions, ExportProgress } from '../types';
import { formatFileSize } from '../services/exportService';

export interface ExportDialogProps {
  itemCount: number;
  estimatedSize: number;
  progress: ExportProgress | null;
  onExport: (options: ExportOptions) => void;
  onClose: () => void;
}

export const ExportDialog: React.FC<ExportDialogProps> = ({
  itemCount,
  estimatedSize,
  progress,
  onExport,
  onClose,
}) => {
  const [options, setOptions] = useState<ExportOptions>({
    format: 'zip',
    includeMetadata: false,
    quality: 'original',
    folderStructure: 'flat',
  });

  const isExporting = progress !== null;

  const handleExport = () => {
    onExport(options);
  };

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
        if (e.target === e.currentTarget && !isExporting) {
          onClose();
        }
      }}
    >
      <div
        style={{
          backgroundColor: 'white',
          borderRadius: '8px',
          padding: '24px',
          maxWidth: '500px',
          width: '90%',
        }}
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
          <h3 style={{ margin: 0, fontSize: '20px' }}>匯出相片</h3>
          {!isExporting && (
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
          )}
        </div>

        {/* 資訊 */}
        <div
          style={{
            padding: '12px',
            backgroundColor: '#f0f8ff',
            borderRadius: '4px',
            marginBottom: '20px',
            fontSize: '14px',
          }}
        >
          <p style={{ margin: '4px 0' }}>
            <strong>項目數量:</strong> {itemCount} 個檔案
          </p>
          <p style={{ margin: '4px 0' }}>
            <strong>預估大小:</strong> {formatFileSize(estimatedSize)}
          </p>
        </div>

        {/* 選項 */}
        {!isExporting && (
          <div style={{ marginBottom: '20px' }}>
            {/* 品質選項 */}
            <div style={{ marginBottom: '15px' }}>
              <label style={{ fontSize: '14px', fontWeight: 500, display: 'block', marginBottom: '8px' }}>
                匯出品質
              </label>
              <select
                value={options.quality}
                onChange={(e) => setOptions({ ...options, quality: e.target.value as 'original' | 'compressed' })}
                style={{
                  width: '100%',
                  padding: '8px',
                  border: '1px solid #ddd',
                  borderRadius: '4px',
                  fontSize: '14px',
                }}
              >
                <option value="original">原始品質（較大檔案）</option>
                <option value="compressed">壓縮品質（較小檔案）</option>
              </select>
            </div>

            {/* 資料夾結構 */}
            <div style={{ marginBottom: '15px' }}>
              <label style={{ fontSize: '14px', fontWeight: 500, display: 'block', marginBottom: '8px' }}>
                資料夾結構
              </label>
              <select
                value={options.folderStructure}
                onChange={(e) => setOptions({ ...options, folderStructure: e.target.value as any })}
                style={{
                  width: '100%',
                  padding: '8px',
                  border: '1px solid #ddd',
                  borderRadius: '4px',
                  fontSize: '14px',
                }}
              >
                <option value="flat">扁平結構（所有檔案在同一層）</option>
                <option value="byDate">依日期分類（依上傳年月）</option>
                <option value="byTag">依標籤分類（依第一個標籤）</option>
              </select>
            </div>

            {/* Metadata 選項 */}
            <div style={{ marginBottom: '15px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={options.includeMetadata}
                  onChange={(e) => setOptions({ ...options, includeMetadata: e.target.checked })}
                />
                包含 metadata 資訊（JSON 檔案）
              </label>
            </div>
          </div>
        )}

        {/* 進度顯示 */}
        {progress && (
          <div style={{ marginBottom: '20px' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginBottom: '8px',
                fontSize: '14px',
              }}
            >
              <span>{getStatusText(progress.status)}</span>
              <span>
                {progress.current} / {progress.total}
              </span>
            </div>

            <div
              style={{
                width: '100%',
                height: '8px',
                backgroundColor: '#e0e0e0',
                borderRadius: '4px',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${(progress.current / progress.total) * 100}%`,
                  height: '100%',
                  backgroundColor: '#007bff',
                  transition: 'width 0.3s ease',
                }}
              />
            </div>

            {progress.currentFileName && (
              <p style={{ fontSize: '13px', color: '#666', marginTop: '8px' }}>
                {progress.currentFileName}
              </p>
            )}
          </div>
        )}

        {/* 按鈕 */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
          {!isExporting && (
            <>
              <button
                onClick={onClose}
                style={{
                  padding: '10px 20px',
                  backgroundColor: 'transparent',
                  border: '1px solid #ddd',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontSize: '14px',
                }}
              >
                取消
              </button>
              <button
                onClick={handleExport}
                style={{
                  padding: '10px 20px',
                  backgroundColor: '#007bff',
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: 500,
                }}
              >
                開始匯出
              </button>
            </>
          )}

          {progress?.status === 'complete' && (
            <button
              onClick={onClose}
              style={{
                padding: '10px 20px',
                backgroundColor: '#28a745',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: 500,
              }}
            >
              完成
            </button>
          )}

          {progress?.status === 'error' && (
            <button
              onClick={onClose}
              style={{
                padding: '10px 20px',
                backgroundColor: '#dc3545',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: 500,
              }}
            >
              關閉
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

function getStatusText(status: ExportProgress['status']): string {
  switch (status) {
    case 'preparing':
      return '準備中...';
    case 'processing':
      return '處理檔案中...';
    case 'compressing':
      return '壓縮中...';
    case 'complete':
      return '匯出完成！';
    case 'error':
      return '匯出失敗';
    default:
      return '';
  }
}
