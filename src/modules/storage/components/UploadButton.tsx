/**
 * 上傳按鈕組件
 * 點擊開啟檔案選擇器
 */

import React, { useRef, useState } from 'react';
import { getSupportedTypesString, uploadPhotos, UploadResult, extractFilesFromInput } from '../services/uploadService';
import { PhotoRecord } from '../indexeddb/schema';

interface UploadButtonProps {
  onUploadComplete?: (photos: PhotoRecord[], result: UploadResult) => void;
  onUploadError?: (error: Error) => void;
  multiple?: boolean;
  allowFolders?: boolean;
  className?: string;
}

export const UploadButton: React.FC<UploadButtonProps> = ({
  onUploadComplete,
  onUploadError,
  multiple = true,
  allowFolders = false,
  className = '',
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState({ completed: 0, total: 0 });

  const handleFileClick = () => {
    fileInputRef.current?.click();
  };

  const handleFolderClick = () => {
    folderInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    if (!input.files || input.files.length === 0) return;

    setIsProcessing(true);

    try {
      const files = await extractFilesFromInput(input);

      if (files.length === 0) {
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
      console.error('[UploadButton] Upload failed:', error);
      onUploadError?.(error as Error);
    } finally {
      setIsUploading(false);
      setIsProcessing(false);
      // 清空 input 以允許重複上傳相同檔案
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      if (folderInputRef.current) {
        folderInputRef.current.value = '';
      }
    }
  };

  const isDisabled = isUploading || isProcessing;

  return (
    <div className={`upload-button-container ${className}`} style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
      {/* 文件選擇 input */}
      <input
        ref={fileInputRef}
        type="file"
        accept={getSupportedTypesString()}
        multiple={multiple}
        onChange={handleFileChange}
        style={{ display: 'none' }}
      />

      {/* 資料夾選擇 input */}
      {allowFolders && (
        <input
          ref={folderInputRef}
          type="file"
          {...({ webkitdirectory: '', directory: '' } as any)}
          multiple
          onChange={handleFileChange}
          style={{ display: 'none' }}
        />
      )}

      {/* 上傳文件按鈕 */}
      <button
        onClick={handleFileClick}
        disabled={isDisabled}
        className="upload-button"
        style={{
          padding: '10px 20px',
          backgroundColor: isDisabled ? '#ccc' : '#007bff',
          color: 'white',
          border: 'none',
          borderRadius: '4px',
          cursor: isDisabled ? 'not-allowed' : 'pointer',
          fontSize: '14px',
          fontWeight: 500,
        }}
      >
        {isProcessing
          ? '處理中...'
          : isUploading
          ? `上傳中... (${progress.completed}/${progress.total})`
          : '📁 上傳檔案'}
      </button>

      {/* 上傳資料夾按鈕 */}
      {allowFolders && (
        <button
          onClick={handleFolderClick}
          disabled={isDisabled}
          className="upload-folder-button"
          style={{
            padding: '10px 20px',
            backgroundColor: isDisabled ? '#ccc' : '#28a745',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: isDisabled ? 'not-allowed' : 'pointer',
            fontSize: '14px',
            fontWeight: 500,
          }}
        >
          {isProcessing
            ? '處理中...'
            : isUploading
            ? `上傳中... (${progress.completed}/${progress.total})`
            : '📂 上傳資料夾'}
        </button>
      )}
    </div>
  );
};
