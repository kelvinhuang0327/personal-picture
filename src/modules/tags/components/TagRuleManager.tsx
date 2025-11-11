/**
 * Tag Rule Manager Component
 * 標籤規則管理介面
 */

import React, { useState } from 'react';
import {
  useTagRules,
  useCreateTagRule,
  useUpdateTagRule,
  useDeleteTagRule,
  useToggleTagRuleEnabled,
} from '../hooks/useTagRules';
import {
  TagRule,
  ConditionType,
  Operator,
  LogicOperator,
  CONDITION_TYPE_INFO,
  OPERATOR_LABELS,
  LOGIC_OPERATOR_LABELS,
} from '../types/tagRules';

export const TagRuleManager: React.FC = () => {
  const rulesQuery = useTagRules();
  const createRuleMutation = useCreateTagRule();
  const updateRuleMutation = useUpdateTagRule();
  const deleteRuleMutation = useDeleteTagRule();
  const toggleEnabledMutation = useToggleTagRuleEnabled();

  const [editingRule, setEditingRule] = useState<TagRule | null>(null);
  const [showEditor, setShowEditor] = useState(false);

  const rules = rulesQuery.data || [];

  const handleCreateNew = () => {
    const newRule: Partial<TagRule> = {
      name: '新規則',
      tagName: '',
      enabled: true,
      conditions: [],
      logicOperator: LogicOperator.AND,
      priority: rules.length + 1,
    };
    setEditingRule(newRule as TagRule);
    setShowEditor(true);
  };

  const handleEdit = (rule: TagRule) => {
    setEditingRule(rule);
    setShowEditor(true);
  };

  const handleSave = async (rule: TagRule) => {
    try {
      if (rule.id && rule.id.startsWith('rule_')) {
        // 更新現有規則
        await updateRuleMutation.mutateAsync({
          id: rule.id,
          updates: {
            name: rule.name,
            tagName: rule.tagName,
            enabled: rule.enabled,
            conditions: rule.conditions,
            logicOperator: rule.logicOperator,
            priority: rule.priority,
          },
        });
      } else {
        // 建立新規則
        await createRuleMutation.mutateAsync({
          name: rule.name,
          tagName: rule.tagName,
          enabled: rule.enabled,
          conditions: rule.conditions,
          logicOperator: rule.logicOperator,
          priority: rule.priority,
        });
      }
      setShowEditor(false);
      setEditingRule(null);
    } catch (error) {
      console.error('[TagRuleManager] Save failed:', error);
      alert('儲存失敗：' + (error as Error).message);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('確定要刪除此規則嗎？')) return;

    try {
      await deleteRuleMutation.mutateAsync(id);
    } catch (error) {
      console.error('[TagRuleManager] Delete failed:', error);
      alert('刪除失敗');
    }
  };

  const handleToggleEnabled = async (id: string) => {
    try {
      await toggleEnabledMutation.mutateAsync(id);
    } catch (error) {
      console.error('[TagRuleManager] Toggle failed:', error);
    }
  };

  if (rulesQuery.isLoading) {
    return <div style={{ padding: '20px', textAlign: 'center' }}>載入中...</div>;
  }

  return (
    <div style={{ padding: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h3 style={{ margin: 0 }}>標籤規則管理</h3>
        <button
          onClick={handleCreateNew}
          style={{
            padding: '8px 16px',
            backgroundColor: '#28a745',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '14px',
          }}
        >
          ➕ 新增規則
        </button>
      </div>

      <div style={{ fontSize: '13px', color: '#666', marginBottom: '20px' }}>
        💡 自訂標籤規則，讓系統自動為照片套用標籤。規則按優先級依序評估。
      </div>

      {rules.length === 0 ? (
        <div style={{
          textAlign: 'center',
          padding: '40px 20px',
          backgroundColor: '#f9f9f9',
          borderRadius: '8px',
          border: '2px dashed #ddd',
        }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>📋</div>
          <p style={{ fontSize: '14px', color: '#666' }}>
            尚未建立任何規則，點擊「新增規則」開始設定
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {rules.map((rule) => (
            <div
              key={rule.id}
              style={{
                padding: '16px',
                backgroundColor: rule.enabled ? '#fff' : '#f5f5f5',
                border: `2px solid ${rule.enabled ? '#e0e0e0' : '#ccc'}`,
                borderRadius: '8px',
                opacity: rule.enabled ? 1 : 0.7,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                    <span style={{ fontSize: '11px', color: '#999' }}>#{rule.priority}</span>
                    <strong style={{ fontSize: '15px' }}>{rule.name}</strong>
                    <span style={{
                      padding: '2px 8px',
                      backgroundColor: '#007bff',
                      color: 'white',
                      borderRadius: '4px',
                      fontSize: '12px',
                    }}>
                      → {rule.tagName}
                    </span>
                  </div>

                  <div style={{ fontSize: '13px', color: '#666', marginBottom: '8px' }}>
                    <strong>條件：</strong>
                    {rule.conditions.length === 0 ? (
                      <span style={{ color: '#999' }}>（無條件）</span>
                    ) : (
                      <div style={{ marginTop: '4px' }}>
                        {rule.conditions.map((cond, idx) => (
                          <div key={cond.id} style={{ marginLeft: '12px', marginTop: '4px' }}>
                            {idx > 0 && (
                              <span style={{ color: '#999', fontSize: '12px' }}>
                                {rule.logicOperator === LogicOperator.AND ? '且 ' : '或 '}
                              </span>
                            )}
                            <span>
                              {CONDITION_TYPE_INFO[cond.type]?.label || cond.type}{' '}
                              {OPERATOR_LABELS[cond.operator]} {String(cond.value)}
                              {CONDITION_TYPE_INFO[cond.type]?.unit || ''}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    onClick={() => handleToggleEnabled(rule.id)}
                    style={{
                      padding: '6px 12px',
                      backgroundColor: rule.enabled ? '#ffc107' : '#28a745',
                      color: 'white',
                      border: 'none',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      fontSize: '12px',
                    }}
                    title={rule.enabled ? '停用' : '啟用'}
                  >
                    {rule.enabled ? '⏸️' : '▶️'}
                  </button>
                  <button
                    onClick={() => handleEdit(rule)}
                    style={{
                      padding: '6px 12px',
                      backgroundColor: '#007bff',
                      color: 'white',
                      border: 'none',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      fontSize: '12px',
                    }}
                  >
                    編輯
                  </button>
                  <button
                    onClick={() => handleDelete(rule.id)}
                    style={{
                      padding: '6px 12px',
                      backgroundColor: '#dc3545',
                      color: 'white',
                      border: 'none',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      fontSize: '12px',
                    }}
                  >
                    刪除
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showEditor && editingRule && (
        <RuleEditor
          rule={editingRule}
          onSave={handleSave}
          onCancel={() => {
            setShowEditor(false);
            setEditingRule(null);
          }}
        />
      )}
    </div>
  );
};

/**
 * Rule Editor Component (簡化版)
 */
interface RuleEditorProps {
  rule: TagRule;
  onSave: (rule: TagRule) => void;
  onCancel: () => void;
}

const RuleEditor: React.FC<RuleEditorProps> = ({ rule, onSave, onCancel }) => {
  const [editedRule, setEditedRule] = useState<TagRule>(JSON.parse(JSON.stringify(rule)));

  const handleAddCondition = () => {
    const newCondition = {
      id: `cond_${Date.now()}`,
      type: ConditionType.BRIGHTNESS,
      operator: Operator.GREATER_THAN,
      value: 128,
    };
    setEditedRule({
      ...editedRule,
      conditions: [...editedRule.conditions, newCondition],
    });
  };

  const handleRemoveCondition = (condId: string) => {
    setEditedRule({
      ...editedRule,
      conditions: editedRule.conditions.filter((c) => c.id !== condId),
    });
  };

  const handleUpdateCondition = (condId: string, updates: Partial<typeof editedRule.conditions[0]>) => {
    setEditedRule({
      ...editedRule,
      conditions: editedRule.conditions.map((c) =>
        c.id === condId ? { ...c, ...updates } : c
      ),
    });
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
    }}>
      <div style={{
        backgroundColor: 'white',
        borderRadius: '8px',
        padding: '24px',
        maxWidth: '600px',
        width: '90%',
        maxHeight: '80vh',
        overflow: 'auto',
      }}>
        <h3 style={{ marginTop: 0 }}>編輯規則</h3>

        <div style={{ marginBottom: '16px' }}>
          <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: 500 }}>
            規則名稱
          </label>
          <input
            type="text"
            value={editedRule.name}
            onChange={(e) => setEditedRule({ ...editedRule, name: e.target.value })}
            style={{
              width: '100%',
              padding: '8px',
              border: '1px solid #ccc',
              borderRadius: '4px',
              fontSize: '14px',
            }}
          />
        </div>

        <div style={{ marginBottom: '16px' }}>
          <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: 500 }}>
            套用標籤
          </label>
          <input
            type="text"
            value={editedRule.tagName}
            onChange={(e) => setEditedRule({ ...editedRule, tagName: e.target.value })}
            placeholder="例如：風景、家人"
            style={{
              width: '100%',
              padding: '8px',
              border: '1px solid #ccc',
              borderRadius: '4px',
              fontSize: '14px',
            }}
          />
        </div>

        <div style={{ marginBottom: '16px' }}>
          <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: 500 }}>
            條件邏輯
          </label>
          <select
            value={editedRule.logicOperator}
            onChange={(e) => setEditedRule({ ...editedRule, logicOperator: e.target.value as LogicOperator })}
            style={{
              width: '100%',
              padding: '8px',
              border: '1px solid #ccc',
              borderRadius: '4px',
              fontSize: '14px',
            }}
          >
            <option value={LogicOperator.AND}>{LOGIC_OPERATOR_LABELS[LogicOperator.AND]}</option>
            <option value={LogicOperator.OR}>{LOGIC_OPERATOR_LABELS[LogicOperator.OR]}</option>
          </select>
        </div>

        <div style={{ marginBottom: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <label style={{ fontSize: '14px', fontWeight: 500 }}>條件</label>
            <button
              onClick={handleAddCondition}
              style={{
                padding: '4px 8px',
                backgroundColor: '#28a745',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '12px',
              }}
            >
              ➕ 新增條件
            </button>
          </div>

          {editedRule.conditions.length === 0 ? (
            <div style={{ padding: '16px', backgroundColor: '#f9f9f9', borderRadius: '4px', textAlign: 'center', fontSize: '13px', color: '#666' }}>
              尚無條件，點擊「新增條件」開始設定
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {editedRule.conditions.map((cond) => (
                <div key={cond.id} style={{
                  padding: '12px',
                  backgroundColor: '#f9f9f9',
                  borderRadius: '4px',
                  border: '1px solid #e0e0e0',
                }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr auto', gap: '8px', alignItems: 'center' }}>
                    <select
                      value={cond.type}
                      onChange={(e) => {
                        const newType = e.target.value as ConditionType;
                        const info = CONDITION_TYPE_INFO[newType];
                        handleUpdateCondition(cond.id, {
                          type: newType,
                          operator: info.allowedOperators[0],
                          value: info.defaultValue,
                        });
                      }}
                      style={{ padding: '6px', fontSize: '12px', border: '1px solid #ccc', borderRadius: '4px' }}
                    >
                      {Object.values(ConditionType).map((type) => (
                        <option key={type} value={type}>
                          {CONDITION_TYPE_INFO[type].label}
                        </option>
                      ))}
                    </select>

                    <select
                      value={cond.operator}
                      onChange={(e) => handleUpdateCondition(cond.id, { operator: e.target.value as Operator })}
                      style={{ padding: '6px', fontSize: '12px', border: '1px solid #ccc', borderRadius: '4px' }}
                    >
                      {CONDITION_TYPE_INFO[cond.type].allowedOperators.map((op) => (
                        <option key={op} value={op}>
                          {OPERATOR_LABELS[op]}
                        </option>
                      ))}
                    </select>

                    {CONDITION_TYPE_INFO[cond.type].valueType === 'boolean' ? (
                      <select
                        value={String(cond.value)}
                        onChange={(e) => handleUpdateCondition(cond.id, { value: e.target.value === 'true' })}
                        style={{ padding: '6px', fontSize: '12px', border: '1px solid #ccc', borderRadius: '4px' }}
                      >
                        <option value="true">是</option>
                        <option value="false">否</option>
                      </select>
                    ) : CONDITION_TYPE_INFO[cond.type].valueType === 'string' ? (
                      <select
                        value={String(cond.value)}
                        onChange={(e) => handleUpdateCondition(cond.id, { value: e.target.value })}
                        style={{ padding: '6px', fontSize: '12px', border: '1px solid #ccc', borderRadius: '4px' }}
                      >
                        <option value="image">圖片</option>
                        <option value="video">影片</option>
                      </select>
                    ) : (
                      <input
                        type="number"
                        value={cond.value as number}
                        onChange={(e) => handleUpdateCondition(cond.id, { value: parseFloat(e.target.value) })}
                        min={CONDITION_TYPE_INFO[cond.type].min}
                        max={CONDITION_TYPE_INFO[cond.type].max}
                        step={cond.type === ConditionType.BRIGHTNESS ? 1 : 0.01}
                        style={{ padding: '6px', fontSize: '12px', border: '1px solid #ccc', borderRadius: '4px' }}
                      />
                    )}

                    <button
                      onClick={() => handleRemoveCondition(cond.id)}
                      style={{
                        padding: '6px 10px',
                        backgroundColor: '#dc3545',
                        color: 'white',
                        border: 'none',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        fontSize: '12px',
                      }}
                    >
                      ✕
                    </button>
                  </div>
                  <div style={{ fontSize: '11px', color: '#999', marginTop: '4px' }}>
                    {CONDITION_TYPE_INFO[cond.type].description}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '24px' }}>
          <button
            onClick={onCancel}
            style={{
              padding: '8px 16px',
              backgroundColor: '#6c757d',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '14px',
            }}
          >
            取消
          </button>
          <button
            onClick={() => onSave(editedRule)}
            disabled={!editedRule.name || !editedRule.tagName}
            style={{
              padding: '8px 16px',
              backgroundColor: editedRule.name && editedRule.tagName ? '#007bff' : '#ccc',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: editedRule.name && editedRule.tagName ? 'pointer' : 'not-allowed',
              fontSize: '14px',
            }}
          >
            儲存
          </button>
        </div>
      </div>
    </div>
  );
};
