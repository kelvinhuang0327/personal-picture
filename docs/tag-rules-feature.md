# 標籤規則管理功能

## 功能概述

新增標籤規則管理系統，允許使用者自訂照片自動標註的條件規則，取代原本硬編碼的標籤邏輯。

## 主要特性

### 1. **自訂規則系統**
- 📋 建立多個標籤規則
- ⚙️ 為每個規則設定多個條件
- 🔀 使用 AND/OR 邏輯組合條件
- 📊 設定規則優先順序
- ⏸️ 啟用/停用規則

### 2. **豐富的條件類型**

#### 檔案類型條件
- **檔案類型**：圖片或影片

#### EXIF 資訊條件
- **包含位置資訊**：是否有 GPS 位置
- **包含相機資訊**：是否有相機型號

#### 圖像分析條件
- **亮度**：圖片平均亮度 (0-255)
- **綠色比例**：綠色像素的比例 (0-1)
- **藍色比例**：藍色像素的比例 (0-1)
- **紅色比例**：紅色像素的比例 (0-1)
- **膚色比例**：膚色像素的比例 (0-1)
- **白色比例**：白色像素的比例 (0-1)
- **暗部比例**：暗色像素的比例 (0-1)
- **色彩變異度**：圖片色彩的變化程度 (0-10000)

#### 人臉偵測條件
- **人臉數量**：偵測到的人臉數量

### 3. **運算子**
- 等於
- 不等於
- 大於
- 小於
- 大於等於
- 小於等於
- 包含

### 4. **預設規則**

系統首次使用時會自動建立 7 個預設規則：

1. **影片自動標註** → 影片
   - 檔案類型 = 影片

2. **戶外照片（有位置資訊）** → 戶外
   - 包含位置資訊 = 是

3. **風景照片** → 風景
   - 亮度 > 90 且
   - 綠色比例 > 0.20 且
   - 藍色比例 > 0.20

4. **夜景照片** → 夜景
   - 亮度 < 50 且
   - 暗部比例 > 0.55

5. **文件照片** → 文件
   - 白色比例 > 0.55 且
   - 色彩變異度 < 1800

6. **人像照片（有人臉）** → 家人
   - 人臉數量 > 0 且
   - 亮度 > 40

7. **人像照片（膚色判斷）** → 家人
   - 膚色比例 > 0.06 且
   - 亮度 > 45

## 使用方式

### 開啟規則管理

1. 在主頁面點擊「管理標籤」按鈕
2. 在標籤管理區域頂部點擊「⚙️ 自動標籤規則設定」
3. 規則管理介面會以彈窗形式開啟

### 建立新規則

1. 點擊「➕ 新增規則」
2. 填寫規則資訊：
   - **規則名稱**：例如「海灘照片」
   - **套用標籤**：例如「海灘」
   - **條件邏輯**：選擇 AND 或 OR
3. 新增條件：
   - 點擊「➕ 新增條件」
   - 選擇條件類型（例如「藍色比例」）
   - 選擇運算子（例如「大於」）
   - 輸入數值（例如 0.3）
4. 點擊「儲存」

### 編輯規則

1. 在規則列表中找到要編輯的規則
2. 點擊「編輯」按鈕
3. 修改規則資訊或條件
4. 點擊「儲存」

### 管理規則

- **啟用/停用**：點擊 ⏸️ 或 ▶️ 按鈕
- **刪除規則**：點擊「刪除」按鈕
- **調整優先級**：規則按優先級編號 (#1, #2, ...) 顯示

## 技術架構

### 核心檔案

#### 類型定義
- **[tagRules.ts](src/modules/tags/types/tagRules.ts)**
  - `ConditionType`：條件類型枚舉
  - `Operator`：運算子枚舉
  - `LogicOperator`：邏輯運算子枚舉
  - `RuleCondition`：單一條件介面
  - `TagRule`：標籤規則介面
  - `CONDITION_TYPE_INFO`：條件類型的顯示資訊

#### 儲存服務
- **[tagRuleStorage.ts](src/modules/tags/services/tagRuleStorage.ts)**
  - `TagRuleStorage` 類別：管理規則的 CRUD 操作
  - 使用 IndexedDB 儲存規則
  - 自動初始化預設規則

#### 規則評估
- **[ruleEvaluator.ts](src/modules/tags/services/ruleEvaluator.ts)**
  - `evaluateCondition()`：評估單一條件
  - `evaluateRule()`：評估規則是否匹配
  - `evaluateRules()`：評估所有規則，返回符合的標籤

#### 自動標籤服務
- **[autoTagService.ts](src/modules/tags/services/autoTagService.ts)**
  - 整合規則系統
  - 執行圖像分析
  - 調用規則評估器
  - 保留舊版硬編碼邏輯（向後兼容）

#### React Hooks
- **[useTagRules.ts](src/modules/tags/hooks/useTagRules.ts)**
  - `useTagRules()`：取得所有規則
  - `useEnabledTagRules()`：取得啟用的規則
  - `useCreateTagRule()`：建立規則
  - `useUpdateTagRule()`：更新規則
  - `useDeleteTagRule()`：刪除規則
  - `useToggleTagRuleEnabled()`：切換啟用狀態
  - `useReorderTagRules()`：重新排序規則

#### UI 元件
- **[TagRuleManager.tsx](src/modules/tags/components/TagRuleManager.tsx)**
  - 規則列表顯示
  - 規則編輯器（彈窗）
  - 條件編輯器
  - 完整的 CRUD 操作介面

### 資料流程

```
1. 照片上傳
   ↓
2. autoTagService.analyzePhotoForTags()
   ↓
3. tagRuleStorage.getEnabledRules()
   ↓
4. 執行圖像分析 (computeImageStats, 人臉偵測)
   ↓
5. evaluateRules() - 評估所有規則
   ↓
6. 返回符合的標籤名稱
   ↓
7. tagStorage.createTag() & addTagToPhoto()
   ↓
8. 標籤套用完成
```

### IndexedDB Schema

在 `PersonalPictureDB` 資料庫中新增 `tag_rules` object store：

```typescript
{
  keyPath: 'id',
  indexes: [
    { name: 'priority', keyPath: 'priority' },
    { name: 'enabled', keyPath: 'enabled' },
    { name: 'tagName', keyPath: 'tagName' }
  ]
}
```

## 規則範例

### 範例 1：海灘照片

```json
{
  "name": "海灘照片",
  "tagName": "海灘",
  "enabled": true,
  "logicOperator": "AND",
  "conditions": [
    { "type": "BLUE_RATIO", "operator": "GREATER_THAN", "value": 0.3 },
    { "type": "BRIGHTNESS", "operator": "GREATER_THAN", "value": 100 },
    { "type": "WHITE_RATIO", "operator": "GREATER_THAN", "value": 0.2 }
  ],
  "priority": 1
}
```

### 範例 2：室內照片

```json
{
  "name": "室內照片",
  "tagName": "室內",
  "enabled": true,
  "logicOperator": "AND",
  "conditions": [
    { "type": "BRIGHTNESS", "operator": "LESS_THAN", "value": 120 },
    { "type": "COLOR_VARIANCE", "operator": "GREATER_THAN", "value": 2000 },
    { "type": "HAS_LOCATION", "operator": "EQUALS", "value": false }
  ],
  "priority": 2
}
```

### 範例 3：合照

```json
{
  "name": "合照",
  "tagName": "合照",
  "enabled": true,
  "logicOperator": "OR",
  "conditions": [
    { "type": "FACE_COUNT", "operator": "GREATER_THAN_OR_EQUAL", "value": 3 }
  ],
  "priority": 3
}
```

## 向後兼容

- 如果沒有規則（或所有規則都停用），系統會使用舊的硬編碼邏輯
- 首次使用時自動建立 7 個預設規則，對應原有邏輯
- 使用者可以修改或停用預設規則

## 未來擴充

可能的功能改進：

1. **進階條件**
   - 日期/時間範圍
   - 檔案大小
   - 解析度
   - 相簿歸屬

2. **規則模板**
   - 匯入/匯出規則
   - 分享規則模板
   - 社群規則庫

3. **規則測試**
   - 預覽規則效果
   - 批次套用到現有照片
   - 規則效能分析

4. **智能建議**
   - AI 學習使用者習慣
   - 自動建議新規則
   - 優化現有規則

5. **條件組合**
   - 巢狀條件群組
   - 更複雜的邏輯表達式

## 相關文件

- [duplicate-detection.md](duplicate-detection.md) - 重複檔案偵測
- [folder-upload.md](folder-upload.md) - 資料夾批次上傳
- [autoTagService.ts](src/modules/tags/services/autoTagService.ts) - 自動標籤服務原始碼
