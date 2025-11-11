/**
 * TagInput Component
 * 標籤輸入與建立元件
 */

import React, { useState } from 'react';
import { DEFAULT_TAG_COLORS } from '../types';

export interface TagInputProps {
  onCreateTag: (name: string, color?: string) => void;
  existingTagNames: string[]; // 用於檢查重複
}

export const TagInput: React.FC<TagInputProps> = ({
  onCreateTag,
  existingTagNames,
}) => {
  const [tagName, setTagName] = useState('');
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const trimmedName = tagName.trim();

    if (!trimmedName) {
      setError('標籤名稱不能為空');
      return;
    }

    if (existingTagNames.includes(trimmedName)) {
      setError('此標籤已存在');
      return;
    }

    if (trimmedName.length > 20) {
      setError('標籤名稱不能超過 20 個字');
      return;
    }

    onCreateTag(trimmedName, selectedColor || undefined);
    setTagName('');
    setSelectedColor(null);
    setError(null);
  };

  return (
    <form
      onSubmit={handleSubmit}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        padding: '15px',
        backgroundColor: '#f9f9f9',
        borderRadius: '8px',
        border: '1px solid #e0e0e0',
      }}
    >
      <div style={{ display: 'flex', gap: '10px' }}>
        <input
          type="text"
          value={tagName}
          onChange={(e) => {
            setTagName(e.target.value);
            setError(null);
          }}
          placeholder="輸入新標籤名稱..."
          maxLength={20}
          style={{
            flex: 1,
            padding: '8px 12px',
            border: error ? '1px solid #dc3545' : '1px solid #ddd',
            borderRadius: '4px',
            fontSize: '14px',
            outline: 'none',
          }}
          onFocus={(e) => {
            e.target.style.borderColor = '#007bff';
          }}
          onBlur={(e) => {
            e.target.style.borderColor = error ? '#dc3545' : '#ddd';
          }}
        />

        <button
          type="submit"
          disabled={!tagName.trim()}
          style={{
            padding: '8px 20px',
            backgroundColor: tagName.trim() ? '#007bff' : '#ccc',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            fontSize: '14px',
            cursor: tagName.trim() ? 'pointer' : 'not-allowed',
            fontWeight: 500,
          }}
        >
          建立
        </button>
      </div>

      {/* 顏色選擇器 */}
      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
        <span style={{ fontSize: '13px', color: '#666' }}>顏色:</span>
        {DEFAULT_TAG_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            onClick={() => setSelectedColor(color)}
            style={{
              width: '24px',
              height: '24px',
              borderRadius: '50%',
              backgroundColor: color,
              border: selectedColor === color ? '3px solid #333' : '2px solid #ddd',
              cursor: 'pointer',
              padding: 0,
            }}
            title={color}
          />
        ))}
        <button
          type="button"
          onClick={() => setSelectedColor(null)}
          style={{
            padding: '4px 10px',
            fontSize: '12px',
            backgroundColor: 'transparent',
            border: '1px solid #ddd',
            borderRadius: '4px',
            cursor: 'pointer',
            color: '#666',
          }}
        >
          隨機
        </button>
      </div>

      {error && (
        <div
          style={{
            fontSize: '13px',
            color: '#dc3545',
            marginTop: '-6px',
          }}
        >
          {error}
        </div>
      )}
    </form>
  );
};
