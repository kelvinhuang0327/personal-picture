/**
 * People Manager Component
 * 人物管理介面
 */

import { useState } from 'react';
import {
  usePeople,
  useCreatePerson,
  useUpdatePerson,
  useDeletePerson,
  useGroupSuggestions,
} from '../hooks/useFaceRecognition';
import type { Person, FaceGroupSuggestion } from '../types';

export interface PeopleManagerProps {
  onClose: () => void;
}

export function PeopleManager({ onClose }: PeopleManagerProps) {
  const [editingPerson, setEditingPerson] = useState<Person | null>(null);
  const [newPersonName, setNewPersonName] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);

  const peopleQuery = usePeople();
  const suggestionsQuery = useGroupSuggestions();
  const createPersonMutation = useCreatePerson();
  const updatePersonMutation = useUpdatePerson();
  const deletePersonMutation = useDeletePerson();

  const people = peopleQuery.data || [];
  const suggestions = suggestionsQuery.data || [];

  const handleCreatePerson = async () => {
    if (!newPersonName.trim()) {
      alert('請輸入人物名稱');
      return;
    }

    try {
      await createPersonMutation.mutateAsync({ name: newPersonName, faceIds: [] });
      setNewPersonName('');
    } catch (error) {
      console.error('[PeopleManager] Create failed:', error);
      alert('建立人物失敗');
    }
  };

  const handleUpdatePerson = async (person: Person) => {
    if (!editingPerson) return;

    try {
      await updatePersonMutation.mutateAsync({
        personId: person.id,
        updates: { name: editingPerson.name },
      });
      setEditingPerson(null);
    } catch (error) {
      console.error('[PeopleManager] Update failed:', error);
      alert('更新人物失敗');
    }
  };

  const handleDeletePerson = async (personId: string) => {
    if (!confirm('確定要刪除這個人物嗎？所有關聯的臉部將被取消識別。')) return;

    try {
      await deletePersonMutation.mutateAsync(personId);
    } catch (error) {
      console.error('[PeopleManager] Delete failed:', error);
      alert('刪除人物失敗');
    }
  };

  const handleCreateFromSuggestion = async (suggestion: FaceGroupSuggestion) => {
    try {
      await createPersonMutation.mutateAsync({
        name: suggestion.suggestedName,
        faceIds: suggestion.faceIds,
      });
    } catch (error) {
      console.error('[PeopleManager] Create from suggestion failed:', error);
      alert('建立人物失敗');
    }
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
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          backgroundColor: 'white',
          borderRadius: '12px',
          maxWidth: '900px',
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
              <h2 style={{ margin: 0, fontSize: '24px', fontWeight: 600 }}>👥 人物管理</h2>
              <p style={{ margin: '8px 0 0 0', fontSize: '14px', opacity: 0.9 }}>
                已識別 {people.length} 個人物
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

        <div style={{ padding: '24px' }}>
          {/* 分組建議 */}
          {suggestions.length > 0 && (
            <div style={{ marginBottom: '24px' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '12px',
                }}
              >
                <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 600 }}>
                  🤖 智慧分組建議
                </h3>
                <button
                  onClick={() => setShowSuggestions(!showSuggestions)}
                  style={{
                    padding: '6px 12px',
                    backgroundColor: '#f5f5f5',
                    border: '1px solid #ddd',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    fontSize: '13px',
                  }}
                >
                  {showSuggestions ? '隱藏' : '顯示'} ({suggestions.length})
                </button>
              </div>

              {showSuggestions && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {suggestions.map((suggestion, index) => (
                    <div
                      key={index}
                      style={{
                        padding: '16px',
                        backgroundColor: '#f9f9f9',
                        border: '1px solid #e0e0e0',
                        borderRadius: '8px',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                        }}
                      >
                        <div style={{ flex: 1 }}>
                          <div style={{ fontWeight: 600, marginBottom: '4px' }}>
                            {suggestion.suggestedName}
                          </div>
                          <div style={{ fontSize: '13px', color: '#666' }}>
                            {suggestion.reason}
                          </div>
                          <div
                            style={{
                              fontSize: '12px',
                              color: '#999',
                              marginTop: '4px',
                            }}
                          >
                            信心度: {(suggestion.confidence * 100).toFixed(0)}%
                          </div>
                        </div>
                        <button
                          onClick={() => handleCreateFromSuggestion(suggestion)}
                          disabled={createPersonMutation.isPending}
                          style={{
                            padding: '8px 16px',
                            backgroundColor: '#667eea',
                            color: 'white',
                            border: 'none',
                            borderRadius: '6px',
                            cursor: 'pointer',
                            fontSize: '13px',
                          }}
                        >
                          建立人物
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 新增人物 */}
          <div style={{ marginBottom: '24px' }}>
            <h3 style={{ margin: '0 0 12px 0', fontSize: '18px', fontWeight: 600 }}>
              ➕ 新增人物
            </h3>
            <div style={{ display: 'flex', gap: '12px' }}>
              <input
                type="text"
                value={newPersonName}
                onChange={(e) => setNewPersonName(e.target.value)}
                placeholder="輸入人物名稱..."
                style={{
                  flex: 1,
                  padding: '10px 14px',
                  border: '1px solid #ddd',
                  borderRadius: '6px',
                  fontSize: '14px',
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCreatePerson();
                }}
              />
              <button
                onClick={handleCreatePerson}
                disabled={createPersonMutation.isPending || !newPersonName.trim()}
                style={{
                  padding: '10px 20px',
                  backgroundColor: createPersonMutation.isPending ? '#999' : '#667eea',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: createPersonMutation.isPending ? 'not-allowed' : 'pointer',
                  fontSize: '14px',
                  fontWeight: 500,
                }}
              >
                {createPersonMutation.isPending ? '建立中...' : '建立'}
              </button>
            </div>
          </div>

          {/* 人物列表 */}
          <div>
            <h3 style={{ margin: '0 0 12px 0', fontSize: '18px', fontWeight: 600 }}>
              📋 人物列表
            </h3>

            {peopleQuery.isLoading && <div style={{ textAlign: 'center', padding: '20px' }}>載入中...</div>}

            {people.length === 0 && !peopleQuery.isLoading && (
              <div
                style={{
                  textAlign: 'center',
                  padding: '40px 20px',
                  color: '#666',
                  backgroundColor: '#f9f9f9',
                  borderRadius: '8px',
                  border: '2px dashed #ddd',
                }}
              >
                <div style={{ fontSize: '48px', marginBottom: '16px' }}>👤</div>
                <h4 style={{ fontSize: '16px', margin: '0 0 12px 0', fontWeight: 600 }}>
                  尚未建立任何人物
                </h4>
                <div style={{ fontSize: '13px', lineHeight: '1.6', color: '#777' }}>
                  <p style={{ margin: '8px 0' }}>
                    💡 <strong>如何開始使用人臉識別：</strong>
                  </p>
                  <ol style={{ textAlign: 'left', margin: '12px auto', maxWidth: '400px', paddingLeft: '20px' }}>
                    <li style={{ marginBottom: '8px' }}>
                      <strong>上傳照片：</strong>回到主頁面，點擊「上傳照片」按鈕
                    </li>
                    <li style={{ marginBottom: '8px' }}>
                      <strong>自動檢測：</strong>系統會自動檢測照片中的人臉
                    </li>
                    <li style={{ marginBottom: '8px' }}>
                      <strong>查看建議：</strong>檢測完成後，這裡會顯示「智慧分組建議」
                    </li>
                    <li style={{ marginBottom: '8px' }}>
                      <strong>建立人物：</strong>可以直接在上方輸入名稱手動建立，或使用 AI 建議
                    </li>
                  </ol>
                  <p style={{ margin: '16px 0 0 0', fontSize: '12px', color: '#999' }}>
                    ℹ️ 注意：人物管理用於組織已檢測的人臉，不支援直接上傳照片
                  </p>
                </div>
              </div>
            )}

            {people.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {people.map((person) => (
                  <div
                    key={person.id}
                    style={{
                      padding: '16px',
                      backgroundColor: '#fafafa',
                      border: '1px solid #e0e0e0',
                      borderRadius: '8px',
                    }}
                  >
                    {editingPerson?.id === person.id ? (
                      // 編輯模式
                      <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                        <input
                          type="text"
                          value={editingPerson.name}
                          onChange={(e) =>
                            setEditingPerson({ ...editingPerson, name: e.target.value })
                          }
                          style={{
                            flex: 1,
                            padding: '8px 12px',
                            border: '1px solid #ddd',
                            borderRadius: '6px',
                            fontSize: '14px',
                          }}
                          autoFocus
                        />
                        <button
                          onClick={() => handleUpdatePerson(person)}
                          disabled={updatePersonMutation.isPending}
                          style={{
                            padding: '8px 16px',
                            backgroundColor: '#667eea',
                            color: 'white',
                            border: 'none',
                            borderRadius: '6px',
                            cursor: 'pointer',
                            fontSize: '13px',
                          }}
                        >
                          儲存
                        </button>
                        <button
                          onClick={() => setEditingPerson(null)}
                          style={{
                            padding: '8px 16px',
                            backgroundColor: '#f5f5f5',
                            color: '#666',
                            border: '1px solid #ddd',
                            borderRadius: '6px',
                            cursor: 'pointer',
                            fontSize: '13px',
                          }}
                        >
                          取消
                        </button>
                      </div>
                    ) : (
                      // 顯示模式
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontWeight: 600, fontSize: '16px', marginBottom: '4px' }}>
                            {person.name}
                          </div>
                          <div style={{ fontSize: '13px', color: '#666' }}>
                            {person.photoCount} 張照片 · {person.faceIds.length} 個臉部
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <button
                            onClick={() => setEditingPerson(person)}
                            style={{
                              padding: '6px 12px',
                              backgroundColor: '#f5f5f5',
                              border: '1px solid #ddd',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              fontSize: '13px',
                            }}
                          >
                            編輯
                          </button>
                          <button
                            onClick={() => handleDeletePerson(person.id)}
                            disabled={deletePersonMutation.isPending}
                            style={{
                              padding: '6px 12px',
                              backgroundColor: '#fff',
                              color: '#dc3545',
                              border: '1px solid #dc3545',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              fontSize: '13px',
                            }}
                          >
                            刪除
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
