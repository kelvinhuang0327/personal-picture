/**
 * MemorySelector Component
 * 回憶選擇器 - 讓使用者選擇想查看的回憶
 */

import type { OnThisDayMemory } from '../types';

export interface MemorySelectorProps {
  onThisDayMemories: OnThisDayMemory[];
  availableYears: number[];
  onSelectOnThisDay: (memory: OnThisDayMemory) => void;
  onSelectYearReview: (year: number) => void;
  onClose: () => void;
}

export function MemorySelector({
  onThisDayMemories,
  availableYears,
  onSelectOnThisDay,
  onSelectYearReview,
  onClose,
}: MemorySelectorProps) {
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
          maxWidth: '700px',
          width: '100%',
          maxHeight: '80vh',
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
            <h2 style={{ margin: 0, fontSize: '24px', fontWeight: 600 }}>✨ 回憶牆</h2>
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
          <p style={{ margin: '8px 0 0 0', fontSize: '14px', opacity: 0.9 }}>
            重溫過去的美好時光
          </p>
        </div>

        <div style={{ padding: '24px' }}>
          {/* 今天多年前 */}
          <section style={{ marginBottom: '30px' }}>
            <h3
              style={{
                fontSize: '18px',
                fontWeight: 600,
                color: '#333',
                marginBottom: '16px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              📅 今天多年前
            </h3>
            {onThisDayMemories.length === 0 ? (
              <p style={{ fontSize: '14px', color: '#999', padding: '16px', textAlign: 'center' }}>
                今天沒有多年前的回憶
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {onThisDayMemories.map((memory) => (
                  <button
                    key={memory.id}
                    onClick={() => onSelectOnThisDay(memory)}
                    style={{
                      padding: '16px',
                      backgroundColor: '#f8f9fa',
                      border: '1px solid #e0e0e0',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'all 0.2s',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = '#e3f2fd';
                      e.currentTarget.style.borderColor = '#2196f3';
                      e.currentTarget.style.transform = 'translateY(-2px)';
                      e.currentTarget.style.boxShadow = '0 4px 12px rgba(33, 150, 243, 0.15)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = '#f8f9fa';
                      e.currentTarget.style.borderColor = '#e0e0e0';
                      e.currentTarget.style.transform = 'translateY(0)';
                      e.currentTarget.style.boxShadow = 'none';
                    }}
                  >
                    <div style={{ fontWeight: 600, fontSize: '16px', color: '#333', marginBottom: '4px' }}>
                      {memory.title}
                    </div>
                    <div style={{ fontSize: '13px', color: '#666', marginBottom: '8px' }}>
                      {memory.description}
                    </div>
                    <div style={{ fontSize: '12px', color: '#999' }}>
                      {memory.photos.length} 張相片
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* 年度回顧 */}
          <section>
            <h3
              style={{
                fontSize: '18px',
                fontWeight: 600,
                color: '#333',
                marginBottom: '16px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              🎉 年度回顧
            </h3>
            {availableYears.length === 0 ? (
              <p style={{ fontSize: '14px', color: '#999', padding: '16px', textAlign: 'center' }}>
                還沒有足夠的相片建立年度回顧
              </p>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))',
                  gap: '12px',
                }}
              >
                {availableYears.map((year) => (
                  <button
                    key={year}
                    onClick={() => onSelectYearReview(year)}
                    style={{
                      padding: '20px 16px',
                      backgroundColor: '#f8f9fa',
                      border: '1px solid #e0e0e0',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      fontSize: '20px',
                      fontWeight: 600,
                      color: '#333',
                      transition: 'all 0.2s',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = '#fff3e0';
                      e.currentTarget.style.borderColor = '#ff9800';
                      e.currentTarget.style.transform = 'translateY(-2px)';
                      e.currentTarget.style.boxShadow = '0 4px 12px rgba(255, 152, 0, 0.15)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = '#f8f9fa';
                      e.currentTarget.style.borderColor = '#e0e0e0';
                      e.currentTarget.style.transform = 'translateY(0)';
                      e.currentTarget.style.boxShadow = 'none';
                    }}
                  >
                    {year}
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
