/**
 * People Management Page
 * 人物識別管理頁面：人臉分組、命名、管理
 */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  usePeople,
  useUnidentifiedFaces,
  useGroupSuggestions,
  useCreatePerson,
  useAutoGroupFaces,
} from '@/modules/face-recognition/hooks/usePeople';
import type { FaceGroupSuggestion, PhotoFace, DetectedFace } from '@/modules/face-recognition/types';
import { usePhotos } from '@/modules/gallery/hooks/usePhotos';
import { PhotoRecord } from '@/modules/storage/indexeddb/schema';
import { faceDetectionService } from '@/modules/face-recognition/services/faceDetectionService';
import { faceStorage } from '@/modules/face-recognition/services/faceStorage';

type TabType = 'people' | 'create' | 'suggestions' | 'unidentified';

export const PeopleManagementPage: React.FC = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<TabType>('create');
  const [selectedSuggestion, setSelectedSuggestion] = useState<FaceGroupSuggestion | null>(null);
  const [personName, setPersonName] = useState('');

  // 從照片建立人物的狀態
  const [selectedPhoto, setSelectedPhoto] = useState<PhotoRecord | null>(null);
  const [detectedFaces, setDetectedFaces] = useState<DetectedFace[]>([]);
  const [selectedFaceIndex, setSelectedFaceIndex] = useState<number | null>(null);
  const [isDetecting, setIsDetecting] = useState(false);

  const peopleQuery = usePeople();
  const unidentifiedFacesQuery = useUnidentifiedFaces();
  const suggestionsQuery = useGroupSuggestions(3, 0.6);
  const createPersonMutation = useCreatePerson();
  const autoGroupMutation = useAutoGroupFaces();
  const photosQuery = usePhotos();

  const people = peopleQuery.data || [];
  const unidentifiedFaces = unidentifiedFacesQuery.data || [];
  const suggestions = suggestionsQuery.data || [];
  const photos = photosQuery.data || [];

  const handleCreatePerson = async (suggestion: FaceGroupSuggestion) => {
    if (!personName.trim()) {
      alert('請輸入人物名稱');
      return;
    }

    try {
      await createPersonMutation.mutateAsync({
        name: personName.trim(),
        faceIds: suggestion.faceIds,
      });
      alert(`成功建立人物：${personName}`);
      setPersonName('');
      setSelectedSuggestion(null);
    } catch (error) {
      console.error('Failed to create person:', error);
      alert('建立人物失敗');
    }
  };

  const handleAutoGroup = async () => {
    if (!confirm('自動建立高信心度（≥75%）的人物分組？')) return;

    try {
      const result = await autoGroupMutation.mutateAsync({ minGroupSize: 3, similarityThreshold: 0.6 });
      alert(`自動建立了 ${result.created} 個人物`);
    } catch (error) {
      console.error('Auto group failed:', error);
      alert('自動分組失敗');
    }
  };

  return (
    <div style={{ padding: '20px', maxWidth: '1400px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ marginBottom: '30px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '15px', marginBottom: '10px' }}>
          <button
            onClick={() => navigate('/gallery')}
            style={{
              padding: '8px 16px',
              backgroundColor: '#f3f4f6',
              border: '1px solid #e5e7eb',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '14px',
              color: '#374151',
            }}
          >
            ← 返回相簿
          </button>
          <h1 style={{ fontSize: '28px', fontWeight: 'bold', margin: 0 }}>
            👥 人物識別管理
          </h1>
        </div>
        <p style={{ color: '#666', fontSize: '14px' }}>
          管理照片中的人物，設定人臉分組和命名
        </p>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px', marginBottom: '30px' }}>
        <div style={{ padding: '20px', backgroundColor: '#f0f9ff', borderRadius: '8px', border: '1px solid #bfdbfe' }}>
          <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#1e40af' }}>{people.length}</div>
          <div style={{ fontSize: '14px', color: '#64748b', marginTop: '5px' }}>已識別人物</div>
        </div>
        <div style={{ padding: '20px', backgroundColor: '#fef3c7', borderRadius: '8px', border: '1px solid #fde047' }}>
          <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#a16207' }}>{unidentifiedFaces.length}</div>
          <div style={{ fontSize: '14px', color: '#64748b', marginTop: '5px' }}>未識別人臉</div>
        </div>
        <div style={{ padding: '20px', backgroundColor: '#f3e8ff', borderRadius: '8px', border: '1px solid #d8b4fe' }}>
          <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#7c3aed' }}>{suggestions.length}</div>
          <div style={{ fontSize: '14px', color: '#64748b', marginTop: '5px' }}>分組建議</div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ borderBottom: '2px solid #e5e7eb', marginBottom: '20px' }}>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            onClick={() => setActiveTab('people')}
            style={{
              padding: '10px 20px',
              backgroundColor: activeTab === 'people' ? '#3b82f6' : 'transparent',
              color: activeTab === 'people' ? 'white' : '#64748b',
              border: 'none',
              borderRadius: '8px 8px 0 0',
              cursor: 'pointer',
              fontWeight: activeTab === 'people' ? 'bold' : 'normal',
            }}
          >
            已識別人物 ({people.length})
          </button>
          <button
            onClick={() => setActiveTab('suggestions')}
            style={{
              padding: '10px 20px',
              backgroundColor: activeTab === 'suggestions' ? '#3b82f6' : 'transparent',
              color: activeTab === 'suggestions' ? 'white' : '#64748b',
              border: 'none',
              borderRadius: '8px 8px 0 0',
              cursor: 'pointer',
              fontWeight: activeTab === 'suggestions' ? 'bold' : 'normal',
            }}
          >
            分組建議 ({suggestions.length})
          </button>
          <button
            onClick={() => setActiveTab('unidentified')}
            style={{
              padding: '10px 20px',
              backgroundColor: activeTab === 'unidentified' ? '#3b82f6' : 'transparent',
              color: activeTab === 'unidentified' ? 'white' : '#64748b',
              border: 'none',
              borderRadius: '8px 8px 0 0',
              cursor: 'pointer',
              fontWeight: activeTab === 'unidentified' ? 'bold' : 'normal',
            }}
          >
            未識別人臉 ({unidentifiedFaces.length})
          </button>
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === 'people' && (
        <div>
          {people.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '60px 20px', color: '#9ca3af' }}>
              <div style={{ fontSize: '48px', marginBottom: '10px' }}>👤</div>
              <p>尚未建立任何人物</p>
              <p style={{ fontSize: '14px', marginTop: '10px' }}>
                請到「分組建議」或「未識別人臉」頁面建立人物
              </p>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '20px' }}>
              {people.map((person) => (
                <PersonCard key={person.id} person={person} />
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'suggestions' && (
        <div>
          {/* Auto Group Button */}
          {suggestions.length > 0 && (
            <div style={{ marginBottom: '20px', display: 'flex', justifyContent: 'flex-end' }}>
              <button
                onClick={handleAutoGroup}
                disabled={autoGroupMutation.isPending}
                style={{
                  padding: '10px 20px',
                  backgroundColor: '#10b981',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: autoGroupMutation.isPending ? 'not-allowed' : 'pointer',
                  opacity: autoGroupMutation.isPending ? 0.6 : 1,
                }}
              >
                {autoGroupMutation.isPending ? '處理中...' : '🤖 自動建立高信心度分組'}
              </button>
            </div>
          )}

          {suggestionsQuery.isLoading ? (
            <div style={{ textAlign: 'center', padding: '40px', color: '#9ca3af' }}>
              載入分組建議中...
            </div>
          ) : suggestions.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '60px 20px', color: '#9ca3af' }}>
              <div style={{ fontSize: '48px', marginBottom: '10px' }}>✨</div>
              <p>沒有分組建議</p>
              <p style={{ fontSize: '14px', marginTop: '10px' }}>
                需要至少 3 張相似的未識別人臉才能產生分組建議
              </p>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '20px' }}>
              {suggestions.map((suggestion, index) => (
                <div
                  key={index}
                  style={{
                    padding: '20px',
                    border: '2px solid #e5e7eb',
                    borderRadius: '12px',
                    backgroundColor: 'white',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '15px' }}>
                    <div>
                      <h3 style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '5px' }}>
                        {suggestion.suggestedName}
                      </h3>
                      <p style={{ fontSize: '14px', color: '#64748b' }}>
                        {suggestion.reason}
                      </p>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div
                        style={{
                          display: 'inline-block',
                          padding: '4px 12px',
                          backgroundColor:
                            suggestion.confidence >= 0.75
                              ? '#dcfce7'
                              : suggestion.confidence >= 0.6
                                ? '#fef3c7'
                                : '#fee2e2',
                          color:
                            suggestion.confidence >= 0.75
                              ? '#166534'
                              : suggestion.confidence >= 0.6
                                ? '#a16207'
                                : '#991b1b',
                          borderRadius: '6px',
                          fontSize: '12px',
                          fontWeight: 'bold',
                        }}
                      >
                        信心度: {(suggestion.confidence * 100).toFixed(0)}%
                      </div>
                    </div>
                  </div>

                  <div style={{ marginBottom: '15px' }}>
                    <div style={{ fontSize: '14px', color: '#64748b', marginBottom: '5px' }}>
                      包含 {suggestion.faceIds.length} 個人臉，出現在 {suggestion.photoCount} 張照片
                    </div>
                  </div>

                  {selectedSuggestion?.faceIds === suggestion.faceIds ? (
                    <div style={{ marginTop: '15px', padding: '15px', backgroundColor: '#f9fafb', borderRadius: '8px' }}>
                      <input
                        type="text"
                        value={personName}
                        onChange={(e) => setPersonName(e.target.value)}
                        placeholder="輸入人物名稱（例如：爸爸、媽媽、小明）"
                        style={{
                          width: '100%',
                          padding: '10px',
                          border: '1px solid #d1d5db',
                          borderRadius: '6px',
                          marginBottom: '10px',
                        }}
                      />
                      <div style={{ display: 'flex', gap: '10px' }}>
                        <button
                          onClick={() => handleCreatePerson(suggestion)}
                          disabled={!personName.trim() || createPersonMutation.isPending}
                          style={{
                            flex: 1,
                            padding: '10px',
                            backgroundColor: '#3b82f6',
                            color: 'white',
                            border: 'none',
                            borderRadius: '6px',
                            cursor: !personName.trim() || createPersonMutation.isPending ? 'not-allowed' : 'pointer',
                            opacity: !personName.trim() || createPersonMutation.isPending ? 0.5 : 1,
                          }}
                        >
                          {createPersonMutation.isPending ? '建立中...' : '✓ 建立人物'}
                        </button>
                        <button
                          onClick={() => {
                            setSelectedSuggestion(null);
                            setPersonName('');
                          }}
                          style={{
                            padding: '10px 20px',
                            backgroundColor: '#e5e7eb',
                            color: '#374151',
                            border: 'none',
                            borderRadius: '6px',
                            cursor: 'pointer',
                          }}
                        >
                          取消
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      onClick={() => setSelectedSuggestion(suggestion)}
                      style={{
                        width: '100%',
                        padding: '10px',
                        backgroundColor: '#3b82f6',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                      }}
                    >
                      建立人物
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'unidentified' && (
        <div>
          {unidentifiedFaces.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '60px 20px', color: '#9ca3af' }}>
              <div style={{ fontSize: '48px', marginBottom: '10px' }}>✨</div>
              <p>所有人臉都已識別</p>
            </div>
          ) : (
            <div>
              <p style={{ marginBottom: '15px', color: '#64748b' }}>
                這些人臉尚未分配到任何人物。你可以手動將它們加入現有人物，或等待系統產生分組建議。
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: '15px' }}>
                {unidentifiedFaces.map((face) => (
                  <div
                    key={face.id}
                    style={{
                      border: '2px solid #e5e7eb',
                      borderRadius: '8px',
                      padding: '10px',
                      backgroundColor: 'white',
                    }}
                  >
                    <div
                      style={{
                        width: '100%',
                        height: '100px',
                        backgroundColor: '#f3f4f6',
                        borderRadius: '6px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginBottom: '8px',
                      }}
                    >
                      <span style={{ fontSize: '36px' }}>👤</span>
                    </div>
                    <div style={{ fontSize: '12px', color: '#9ca3af', textAlign: 'center' }}>
                      未識別
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// Person Card Component
const PersonCard: React.FC<{ person: any }> = ({ person }) => {
  return (
    <div
      style={{
        border: '2px solid #e5e7eb',
        borderRadius: '12px',
        padding: '20px',
        backgroundColor: 'white',
        transition: 'all 0.2s',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = '#3b82f6';
        e.currentTarget.style.boxShadow = '0 4px 12px rgba(59, 130, 246, 0.15)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = '#e5e7eb';
        e.currentTarget.style.boxShadow = 'none';
      }}
    >
      <div
        style={{
          width: '100%',
          height: '200px',
          backgroundColor: '#f3f4f6',
          borderRadius: '8px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: '15px',
        }}
      >
        <span style={{ fontSize: '72px' }}>👤</span>
      </div>
      <h3 style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '8px' }}>
        {person.name}
      </h3>
      <div style={{ fontSize: '14px', color: '#64748b' }}>
        {person.faceIds.length} 張臉部 · {person.photoCount} 張照片
      </div>
    </div>
  );
};
