/**
 * SmartAlbumSuggestions Component
 * 顯示智慧相簿建議並允許使用者一鍵建立
 */

import { useState } from 'react';
import type { AlbumSuggestion } from '../types';

export interface SmartAlbumSuggestionsProps {
  suggestions: AlbumSuggestion[];
  onCreateAlbum: (suggestion: AlbumSuggestion) => Promise<void>;
  onClose: () => void;
}

const CATEGORY_ICONS: Record<string, string> = {
  travel: '🗺️',
  food: '🍴',
  nature: '🌿',
  people: '👥',
  document: '📄',
  night: '🌙',
  custom: '📁',
};

const CATEGORY_COLORS: Record<string, string> = {
  travel: '#4caf50',
  food: '#ff9800',
  nature: '#8bc34a',
  people: '#2196f3',
  document: '#9e9e9e',
  night: '#3f51b5',
  custom: '#607d8b',
};

export function SmartAlbumSuggestions({
  suggestions,
  onCreateAlbum,
  onClose,
}: SmartAlbumSuggestionsProps) {
  const [creating, setCreating] = useState<Set<number>>(new Set());
  const [created, setCreated] = useState<Set<number>>(new Set());

  const handleCreate = async (suggestion: AlbumSuggestion, index: number) => {
    if (creating.has(index) || created.has(index)) return;

    setCreating(new Set(creating).add(index));
    try {
      await onCreateAlbum(suggestion);
      setCreated(new Set(created).add(index));
    } catch (err) {
      console.error('[SmartAlbumSuggestions] Create failed:', err);
      alert('建立相簿失敗');
    } finally {
      setCreating((prev) => {
        const next = new Set(prev);
        next.delete(index);
        return next;
      });
    }
  };

  const getConfidenceLabel = (confidence: number): string => {
    if (confidence >= 0.85) return '高度推薦';
    if (confidence >= 0.7) return '推薦';
    return '建議';
  };

  const getConfidenceColor = (confidence: number): string => {
    if (confidence >= 0.85) return '#4caf50';
    if (confidence >= 0.7) return '#ff9800';
    return '#9e9e9e';
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.6)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 15000,
        padding: '20px',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        style={{
          backgroundColor: 'white',
          borderRadius: '12px',
          maxWidth: '800px',
          width: '100%',
          maxHeight: '85vh',
          overflow: 'auto',
          boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 標題 */}
        <div
          style={{
            padding: '24px',
            borderBottom: '1px solid #e0e0e0',
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            color: 'white',
            borderTopLeftRadius: '12px',
            borderTopRightRadius: '12px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '24px', fontWeight: 600 }}>
                🤖 智慧相簿建議
              </h2>
              <p style={{ margin: '8px 0 0 0', fontSize: '14px', opacity: 0.9 }}>
                AI 為你分析 {suggestions.length} 個相簿建議
              </p>
            </div>
            <button
              onClick={onClose}
              style={{
                background: 'rgba(255, 255, 255, 0.2)',
                border: 'none',
                color: 'white',
                fontSize: '24px',
                cursor: 'pointer',
                borderRadius: '50%',
                width: '36px',
                height: '36px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              ×
            </button>
          </div>
        </div>

        {/* 建議列表 */}
        <div style={{ padding: '24px' }}>
          {suggestions.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 20px', color: '#999' }}>
              <div style={{ fontSize: '48px', marginBottom: '16px' }}>🤔</div>
              <p style={{ fontSize: '16px', margin: 0 }}>
                暫無相簿建議
              </p>
              <p style={{ fontSize: '14px', margin: '8px 0 0 0' }}>
                上傳更多相片並套用自動貼標後，AI 會為你建議相簿分類
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {suggestions.map((suggestion, index) => {
                const icon = CATEGORY_ICONS[suggestion.category] || '📁';
                const color = CATEGORY_COLORS[suggestion.category] || '#607d8b';
                const isCreating = creating.has(index);
                const isCreated = created.has(index);

                return (
                  <div
                    key={index}
                    style={{
                      padding: '20px',
                      backgroundColor: isCreated ? '#f1f8e9' : '#fafafa',
                      border: `2px solid ${isCreated ? '#8bc34a' : '#e0e0e0'}`,
                      borderRadius: '12px',
                      transition: 'all 0.2s',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '16px' }}>
                      {/* 圖標 */}
                      <div
                        style={{
                          fontSize: '36px',
                          width: '60px',
                          height: '60px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: `${color}15`,
                          borderRadius: '12px',
                          flexShrink: 0,
                        }}
                      >
                        {icon}
                      </div>

                      {/* 內容 */}
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                          <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 600 }}>
                            {suggestion.albumName}
                          </h3>
                          <span
                            style={{
                              padding: '4px 10px',
                              backgroundColor: `${getConfidenceColor(suggestion.confidence)}20`,
                              color: getConfidenceColor(suggestion.confidence),
                              fontSize: '12px',
                              borderRadius: '12px',
                              fontWeight: 500,
                            }}
                          >
                            {getConfidenceLabel(suggestion.confidence)}
                          </span>
                        </div>

                        <p style={{ margin: '4px 0 12px 0', fontSize: '14px', color: '#666' }}>
                          {suggestion.description}
                        </p>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', fontSize: '13px', color: '#999', marginBottom: '12px' }}>
                          <span>📸 {suggestion.photoIds.length} 張相片</span>
                          <span>💡 {suggestion.reason}</span>
                        </div>

                        {/* 按鈕 */}
                        {isCreated ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#8bc34a', fontSize: '14px', fontWeight: 500 }}>
                            <span>✓</span>
                            <span>已建立</span>
                          </div>
                        ) : (
                          <button
                            onClick={() => handleCreate(suggestion, index)}
                            disabled={isCreating}
                            style={{
                              padding: '10px 20px',
                              backgroundColor: isCreating ? '#9e9e9e' : color,
                              color: 'white',
                              border: 'none',
                              borderRadius: '6px',
                              fontSize: '14px',
                              fontWeight: 500,
                              cursor: isCreating ? 'not-allowed' : 'pointer',
                              transition: 'all 0.2s',
                            }}
                            onMouseEnter={(e) => {
                              if (!isCreating) {
                                e.currentTarget.style.transform = 'translateY(-2px)';
                                e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.15)';
                              }
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.transform = 'translateY(0)';
                              e.currentTarget.style.boxShadow = 'none';
                            }}
                          >
                            {isCreating ? '建立中...' : '📁 一鍵建立相簿'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
