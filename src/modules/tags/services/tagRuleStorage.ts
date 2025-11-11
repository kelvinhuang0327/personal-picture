/**
 * Tag Rule Storage Service
 * 管理標籤規則的 CRUD 操作
 */

import { openDB, IDBPDatabase } from 'idb';
import { TagRule, LogicOperator, ConditionType, Operator } from '../types/tagRules';

const DB_NAME = 'PersonalPictureDB';
const TAG_RULE_STORE = 'tag_rules';

class TagRuleStorage {
  private db: IDBPDatabase | null = null;
  private initPromise: Promise<void> | null = null;

  isInitialized(): boolean {
    return this.db !== null;
  }

  /**
   * 初始化資料庫
   */
  async initialize(): Promise<void> {
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        console.log('[TagRuleStorage] Starting initialization...');

        // 直接打開現有資料庫（PhotoStorage 已經處理版本升級和 store 建立）
        this.db = await openDB(DB_NAME);

        console.log('[TagRuleStorage] Database opened successfully');
        console.log('[TagRuleStorage] DB version:', this.db.version);
        console.log('[TagRuleStorage] Has tag_rules store:', this.db.objectStoreNames.contains(TAG_RULE_STORE));

        // 如果沒有規則，初始化預設規則
        await this.seedDefaultRules();

        console.log('[TagRuleStorage] Initialized successfully');
      } catch (err) {
        console.error('[TagRuleStorage] 初始化失敗:', err);
        throw new Error('[TagRuleStorage] Failed to initialize database');
      }
    })();

    return this.initPromise;
  }

  private ensureInitialized() {
    if (!this.db) {
      throw new Error('[TagRuleStorage] Database not initialized. Call initialize() first.');
    }
  }

  /**
   * 初始化預設規則（對應原有的 autoTagService 邏輯）
   */
  private async seedDefaultRules(): Promise<void> {
    try {
      const existing = await this.getAllRules();
      if (existing.length > 0) return; // 已有規則，不覆蓋

      const defaultRules: Omit<TagRule, 'id' | 'createdAt' | 'updatedAt'>[] = [
        {
          name: '影片自動標註',
          tagName: '影片',
          enabled: true,
          conditions: [
            {
              id: 'cond_video_1',
              type: ConditionType.FILE_TYPE,
              operator: Operator.EQUALS,
              value: 'video',
            },
          ],
          logicOperator: LogicOperator.AND,
          priority: 1,
        },
        {
          name: '戶外照片（有位置資訊）',
          tagName: '戶外',
          enabled: true,
          conditions: [
            {
              id: 'cond_outdoor_1',
              type: ConditionType.HAS_LOCATION,
              operator: Operator.EQUALS,
              value: true,
            },
          ],
          logicOperator: LogicOperator.AND,
          priority: 2,
        },
        {
          name: '風景照片',
          tagName: '風景',
          enabled: true,
          conditions: [
            {
              id: 'cond_landscape_1',
              type: ConditionType.BRIGHTNESS,
              operator: Operator.GREATER_THAN,
              value: 90,
            },
            {
              id: 'cond_landscape_2',
              type: ConditionType.GREEN_RATIO,
              operator: Operator.GREATER_THAN,
              value: 0.20,
            },
            {
              id: 'cond_landscape_3',
              type: ConditionType.BLUE_RATIO,
              operator: Operator.GREATER_THAN,
              value: 0.20,
            },
          ],
          logicOperator: LogicOperator.AND,
          priority: 3,
        },
        {
          name: '夜景照片',
          tagName: '夜景',
          enabled: true,
          conditions: [
            {
              id: 'cond_night_1',
              type: ConditionType.BRIGHTNESS,
              operator: Operator.LESS_THAN,
              value: 50,
            },
            {
              id: 'cond_night_2',
              type: ConditionType.DARK_RATIO,
              operator: Operator.GREATER_THAN,
              value: 0.55,
            },
          ],
          logicOperator: LogicOperator.AND,
          priority: 4,
        },
        {
          name: '文件照片',
          tagName: '文件',
          enabled: true,
          conditions: [
            {
              id: 'cond_doc_1',
              type: ConditionType.WHITE_RATIO,
              operator: Operator.GREATER_THAN,
              value: 0.55,
            },
            {
              id: 'cond_doc_2',
              type: ConditionType.COLOR_VARIANCE,
              operator: Operator.LESS_THAN,
              value: 1800,
            },
          ],
          logicOperator: LogicOperator.AND,
          priority: 5,
        },
        {
          name: '人像照片（有人臉）',
          tagName: '家人',
          enabled: true,
          conditions: [
            {
              id: 'cond_portrait_1',
              type: ConditionType.FACE_COUNT,
              operator: Operator.GREATER_THAN,
              value: 0,
            },
            {
              id: 'cond_portrait_2',
              type: ConditionType.BRIGHTNESS,
              operator: Operator.GREATER_THAN,
              value: 40,
            },
          ],
          logicOperator: LogicOperator.AND,
          priority: 6,
        },
        {
          name: '人像照片（膚色判斷）',
          tagName: '家人',
          enabled: true,
          conditions: [
            {
              id: 'cond_skin_1',
              type: ConditionType.SKIN_RATIO,
              operator: Operator.GREATER_THAN,
              value: 0.06,
            },
            {
              id: 'cond_skin_2',
              type: ConditionType.BRIGHTNESS,
              operator: Operator.GREATER_THAN,
              value: 45,
            },
          ],
          logicOperator: LogicOperator.AND,
          priority: 7,
        },
      ];

      for (const rule of defaultRules) {
        await this.createRule(rule);
      }

      console.log('[TagRuleStorage] Seeded default rules');
    } catch (err) {
      console.warn('[TagRuleStorage] Failed to seed default rules:', err);
    }
  }

  /**
   * 建立新規則
   */
  async createRule(
    rule: Omit<TagRule, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<TagRule> {
    if (!this.db) {
      await this.initialize();
    }
    this.ensureInitialized();

    const now = Date.now();
    const newRule: TagRule = {
      ...rule,
      id: `rule_${now}_${Math.random().toString(36).substr(2, 9)}`,
      createdAt: now,
      updatedAt: now,
    };

    await this.db!.add(TAG_RULE_STORE, newRule);
    console.log('[TagRuleStorage] Created rule:', newRule.name);
    return newRule;
  }

  /**
   * 取得所有規則（依優先級排序）
   */
  async getAllRules(): Promise<TagRule[]> {
    if (!this.db) {
      await this.initialize();
    }
    this.ensureInitialized();

    const rules = await this.db!.getAll(TAG_RULE_STORE);
    return rules.sort((a, b) => a.priority - b.priority);
  }

  /**
   * 取得啟用的規則（依優先級排序）
   */
  async getEnabledRules(): Promise<TagRule[]> {
    const allRules = await this.getAllRules();
    return allRules.filter((r) => r.enabled);
  }

  /**
   * 根據 ID 取得規則
   */
  async getRuleById(id: string): Promise<TagRule | undefined> {
    if (!this.db) {
      await this.initialize();
    }
    this.ensureInitialized();

    return this.db!.get(TAG_RULE_STORE, id);
  }

  /**
   * 更新規則
   */
  async updateRule(
    id: string,
    updates: Partial<Omit<TagRule, 'id' | 'createdAt'>>
  ): Promise<void> {
    if (!this.db) {
      await this.initialize();
    }
    this.ensureInitialized();

    const rule = await this.getRuleById(id);
    if (!rule) {
      throw new Error(`Rule not found: ${id}`);
    }

    const updated: TagRule = {
      ...rule,
      ...updates,
      updatedAt: Date.now(),
    };

    await this.db!.put(TAG_RULE_STORE, updated);
    console.log('[TagRuleStorage] Updated rule:', id);
  }

  /**
   * 刪除規則
   */
  async deleteRule(id: string): Promise<void> {
    if (!this.db) {
      await this.initialize();
    }
    this.ensureInitialized();

    await this.db!.delete(TAG_RULE_STORE, id);
    console.log('[TagRuleStorage] Deleted rule:', id);
  }

  /**
   * 切換規則啟用狀態
   */
  async toggleRuleEnabled(id: string): Promise<boolean> {
    const rule = await this.getRuleById(id);
    if (!rule) throw new Error(`Rule not found: ${id}`);

    const newEnabledState = !rule.enabled;
    await this.updateRule(id, { enabled: newEnabledState });

    return newEnabledState;
  }

  /**
   * 更新規則優先級
   */
  async updateRulePriority(id: string, newPriority: number): Promise<void> {
    await this.updateRule(id, { priority: newPriority });
  }

  /**
   * 批次更新規則優先級
   */
  async reorderRules(ruleIds: string[]): Promise<void> {
    for (let i = 0; i < ruleIds.length; i++) {
      await this.updateRulePriority(ruleIds[i], i + 1);
    }
  }

  /**
   * 清空所有規則
   */
  async clearAll(): Promise<void> {
    if (!this.db) {
      await this.initialize();
    }
    this.ensureInitialized();

    await this.db!.clear(TAG_RULE_STORE);
    console.log('[TagRuleStorage] Cleared all rules');
  }
}

export const tagRuleStorage = new TagRuleStorage();
