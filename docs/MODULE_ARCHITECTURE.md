# 模組化架構設計文件

## 概述

本專案採用獨立模組設計，確保各模組間低耦合、高內聚。每個模組都可以獨立開發、測試、維護和重用。

## 核心設計原則

### 1. **單一職責原則 (Single Responsibility)**
每個模組只負責一個核心功能領域

### 2. **依賴反轉 (Dependency Inversion)**
- 模組不直接依賴其他模組的實作細節
- 通過介面和事件進行通訊
- 使用轉換函式（converter）解耦資料結構

### 3. **開放封閉原則 (Open-Closed)**
- 模組對擴展開放，對修改封閉
- 通過 `index.ts` 明確定義 Public API
- 內部實作細節不暴露

### 4. **事件驅動通訊 (Event-Driven)**
- 使用 callback 和 event handlers 而非直接方法調用
- 父組件協調模組間的互動
- 模組不需要知道事件如何被處理

---

## 已實作模組

### 📸 1. Viewer Module (相片檢視器)

**位置:** `src/modules/viewer/`

**職責:**
- 全螢幕相片/影片檢視
- 鍵盤導航 (←/→/ESC)
- 圖片縮放功能
- Metadata 顯示

**獨立性設計:**
```typescript
// 不直接依賴 PhotoRecord，使用自己的 ViewerItem
export interface ViewerItem {
  id: string;
  fileName: string;
  mimeType: string;
  width: number;
  height: number;
  file: Blob;
  isFavorite: boolean;
  uploadedAt: number;
}

// 提供轉換函式解耦
export function toViewerItem(photo: PhotoRecord): ViewerItem {
  // ...
}
```

**使用範例:**
```typescript
import { PhotoViewer, toViewerItem } from '@/modules/viewer';

<PhotoViewer
  items={photos.map(toViewerItem)}
  initialIndex={0}
  events={{
    onClose: () => setViewerOpen(false),
    onToggleFavorite: (id) => handleFavorite(id),
    onDelete: (id) => handleDelete(id),
  }}
/>
```

**檔案結構:**
```
viewer/
├── types.ts                    # 型別定義與轉換函式
├── hooks/
│   ├── useKeyboardNav.ts      # 鍵盤導航邏輯
│   └── useZoom.ts             # 縮放邏輯
├── components/
│   └── PhotoViewer.tsx        # 主元件
└── index.ts                   # Public API
```

---

### 🏷️ 2. Tags Module (標籤管理)

**位置:** `src/modules/tags/`

**職責:**
- 標籤 CRUD 操作
- 相片-標籤關聯管理
- 標籤篩選與搜尋
- 標籤 UI 組件

**獨立性設計:**
```typescript
// 獨立的 IndexedDB stores
const TAG_STORE = 'tags';
const PHOTO_TAG_STORE = 'photo_tags'; // 多對多關聯表

// 不直接操作相片資料，只管理關聯
class TagStorage {
  async addTagToPhoto(photoId: string, tagId: string): Promise<void>
  async getTagsForPhoto(photoId: string): Promise<Tag[]>
  async getPhotosForTag(tagId: string): Promise<string[]>
}
```

**使用範例:**
```typescript
import { useTags, TagList, TagInput, PhotoTagEditor } from '@/modules/tags';

// 顯示標籤列表
const { data: tags } = useTags();
<TagList
  tags={tags ?? []}
  events={{
    onTagClick: (tagId) => filterByTag(tagId),
  }}
/>

// 為相片添加標籤
const addTag = useAddTagToPhoto();
addTag.mutate({ photoId: 'photo-123', tagId: 'tag-456' });
```

**檔案結構:**
```
tags/
├── types.ts                   # 型別定義
├── services/
│   └── tagStorage.ts          # IndexedDB 操作
├── hooks/
│   └── useTags.ts             # React Query hooks
├── components/
│   ├── TagList.tsx            # 標籤列表
│   ├── TagInput.tsx           # 標籤輸入
│   └── PhotoTagEditor.tsx     # 標籤編輯器
└── index.ts                   # Public API
```

---

### ✅ 3. Batch Module (批次操作)

**位置:** `src/modules/batch/`

**職責:**
- 批次選擇模式管理
- 選擇狀態追蹤
- 批次操作 UI (工具列)
- 可選擇項目包裝器

**獨立性設計:**
```typescript
// 只管理選擇狀態，不執行實際操作
export function useBatchSelection(maxSelection?: number) {
  const [mode, setMode] = useState<BatchMode>('idle');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  return {
    mode,
    selectedIds,
    toggleSelect,
    selectAll,
    // ...
  };
}

// 通過事件回傳操作指令
export interface BatchEvents {
  onBatchDelete?: (ids: string[]) => void | Promise<void>;
  onBatchAddTags?: (ids: string[], tagIds: string[]) => void | Promise<void>;
  onBatchExport?: (ids: string[]) => void | Promise<void>;
}
```

**使用範例:**
```typescript
import { useBatchSelection, BatchToolbar, SelectableItem } from '@/modules/batch';

const batch = useBatchSelection();

<BatchToolbar
  selectedCount={batch.selectedCount}
  selectedIds={Array.from(batch.selectedIds)}
  events={{
    onBatchDelete: async (ids) => {
      await Promise.all(ids.map(deletePhoto));
    },
  }}
/>

<SelectableItem
  id={photo.id}
  isSelected={batch.isSelected(photo.id)}
  isSelectable={batch.mode === 'select'}
  onToggleSelect={batch.toggleSelect}
>
  {/* 相片內容 */}
</SelectableItem>
```

**檔案結構:**
```
batch/
├── types.ts                   # 型別定義
├── hooks/
│   └── useBatchSelection.ts   # 選擇邏輯
├── components/
│   ├── BatchToolbar.tsx       # 工具列
│   └── SelectableItem.tsx     # 可選擇包裝器
└── index.ts                   # Public API
```

---

### 📦 4. Export Module (匯出功能)

**位置:** `src/modules/export/`

**職責:**
- ZIP 檔案生成
- 匯出選項配置
- 進度追蹤
- 匯出 UI

**獨立性設計:**
```typescript
// 不依賴 PhotoRecord，使用自己的 ExportItem
export interface ExportItem {
  id: string;
  fileName: string;
  file: Blob;
  mimeType: string;
  uploadedAt: number;
  tags?: string[];
}

// 提供轉換函式
export function toExportItem(photo: PhotoRecord, tags?: string[]): ExportItem {
  // ...
}

// 純函式，不依賴全域狀態
export async function exportAsZip(
  items: ExportItem[],
  options: ExportOptions,
  onProgress?: (progress: ExportProgress) => void
): Promise<ExportResult>
```

**使用範例:**
```typescript
import { exportAsZip, toExportItem, ExportDialog } from '@/modules/export';

const [exportProgress, setExportProgress] = useState(null);

const handleExport = async (options: ExportOptions) => {
  const items = selectedPhotos.map((photo) =>
    toExportItem(photo, getTagsForPhoto(photo.id))
  );

  const result = await exportAsZip(items, options, setExportProgress);

  if (result.success) {
    console.log('匯出完成:', result.fileName);
  }
};

<ExportDialog
  itemCount={selectedPhotos.length}
  estimatedSize={estimateSize(selectedPhotos)}
  progress={exportProgress}
  onExport={handleExport}
  onClose={() => setDialogOpen(false)}
/>
```

**檔案結構:**
```
export/
├── types.ts                   # 型別定義
├── services/
│   └── exportService.ts       # ZIP 生成邏輯
├── components/
│   └── ExportDialog.tsx       # 匯出對話框
└── index.ts                   # Public API
```

---

## 模組互動範例

### 場景：批次匯出相片

```typescript
// GalleryPage.tsx - 協調者
import { useBatchSelection, BatchToolbar } from '@/modules/batch';
import { exportAsZip, toExportItem, ExportDialog } from '@/modules/export';
import { usePhotoTags } from '@/modules/tags';

function GalleryPage() {
  const batch = useBatchSelection();
  const photos = usePhotos();
  const [exportDialogOpen, setExportDialogOpen] = useState(false);

  // 批次匯出處理器
  const handleBatchExport = async (ids: string[]) => {
    setExportDialogOpen(true);
  };

  const handleExport = async (options: ExportOptions) => {
    const selectedPhotos = photos.data?.filter(p =>
      batch.selectedIds.has(p.id)
    ) ?? [];

    // 獲取每個相片的標籤（Tags 模組）
    const itemsWithTags = await Promise.all(
      selectedPhotos.map(async (photo) => {
        const tags = await tagStorage.getTagsForPhoto(photo.id);
        return toExportItem(photo, tags.map(t => t.name));
      })
    );

    // 執行匯出（Export 模組）
    await exportAsZip(itemsWithTags, options);
  };

  return (
    <>
      {batch.mode === 'select' && (
        <BatchToolbar
          selectedIds={Array.from(batch.selectedIds)}
          events={{
            onBatchExport: handleBatchExport,
          }}
        />
      )}

      {exportDialogOpen && (
        <ExportDialog
          itemCount={batch.selectedCount}
          onExport={handleExport}
          onClose={() => setExportDialogOpen(false)}
        />
      )}
    </>
  );
}
```

**重點：**
1. GalleryPage 作為協調者，連接各模組
2. 各模組不直接通訊，通過 GalleryPage 中轉
3. 使用轉換函式 (`toExportItem`) 解耦資料結構
4. 每個模組保持獨立，可單獨測試

---

## 模組獨立性檢查清單

### ✅ Viewer Module
- [x] 不依賴 PhotoRecord，使用 ViewerItem
- [x] 提供 toViewerItem 轉換函式
- [x] 所有操作通過 events 回調
- [x] 內部狀態完全自治
- [x] 可在任何場景單獨使用

### ✅ Tags Module
- [x] 獨立的 IndexedDB stores
- [x] 不直接操作相片資料
- [x] React Query hooks 封裝
- [x] 三個獨立 UI 組件
- [x] 可在其他功能重用

### ✅ Batch Module
- [x] 只管理選擇狀態
- [x] 不執行實際操作
- [x] 通過 events 回傳指令
- [x] 高階組件包裝設計
- [x] 鍵盤快捷鍵支援

### ✅ Export Module
- [x] 不依賴其他模組
- [x] 純函式設計
- [x] 進度追蹤機制
- [x] 提供轉換函式
- [x] JSZip 封裝良好

---

## 新增模組指南

### 1. 建立模組結構

```bash
mkdir -p src/modules/new-feature/{components,hooks,services}
```

### 2. 定義型別 (types.ts)

```typescript
// 定義模組專屬的資料結構
export interface FeatureItem {
  id: string;
  // ... 只包含必要欄位
}

// 定義事件介面
export interface FeatureEvents {
  onAction?: (data: any) => void;
}

// 提供轉換函式（如需要）
export function toFeatureItem(source: any): FeatureItem {
  return {
    id: source.id,
    // ...
  };
}
```

### 3. 實作核心邏輯

```typescript
// services/featureService.ts
export async function doSomething(item: FeatureItem): Promise<Result> {
  // 純函式，不依賴全域狀態
}

// hooks/useFeature.ts
export function useFeature() {
  // React Query 或其他 hooks
}
```

### 4. 建立 UI 組件

```typescript
// components/FeatureComponent.tsx
export interface FeatureComponentProps {
  data: FeatureItem[];
  events?: FeatureEvents;
}

export const FeatureComponent: React.FC<FeatureComponentProps> = ({
  data,
  events,
}) => {
  // 只負責 UI，通過 events 通知外部
};
```

### 5. 定義 Public API (index.ts)

```typescript
// index.ts
export type { FeatureItem, FeatureEvents } from './types';
export { toFeatureItem } from './types';
export { doSomething } from './services/featureService';
export { useFeature } from './hooks/useFeature';
export { FeatureComponent } from './components/FeatureComponent';
```

---

## 優勢總結

### 🔧 易於維護
- 修改一個模組不影響其他模組
- 明確的邊界和職責
- 降低認知負擔

### 🚀 易於擴展
- 新增功能無需修改現有模組
- 模組可獨立升級
- 支援漸進式重構

### ♻️ 易於重用
- 模組可在多個場景使用
- 可輕鬆移植到其他專案
- 減少程式碼重複

### 🧪 易於測試
- 每個模組可獨立測試
- Mock 依賴更簡單
- 測試更聚焦

### 👥 易於協作
- 多人可並行開發不同模組
- 減少程式碼衝突
- 明確的介面契約

---

## 反模式警示

### ❌ 避免的做法

**1. 模組間直接依賴**
```typescript
// ❌ 錯誤
import { photoStorage } from '@/modules/storage';
import { tagStorage } from '@/modules/tags';

function ViewerComponent() {
  const photo = photoStorage.getPhoto(id); // 直接依賴
  const tags = tagStorage.getTagsForPhoto(id); // 直接依賴
}
```

**2. 共享可變狀態**
```typescript
// ❌ 錯誤
export const globalSelectedIds = new Set<string>(); // 全域狀態

// 多個模組修改同一狀態
```

**3. 緊耦合的資料結構**
```typescript
// ❌ 錯誤
export interface ViewerItem extends PhotoRecord { // 繼承其他模組型別
  // ...
}
```

**4. 模組間直接通訊**
```typescript
// ❌ 錯誤
import { showViewer } from '@/modules/viewer';

function GalleryItem() {
  <div onClick={() => showViewer(photo)}> // 直接調用其他模組
}
```

### ✅ 正確的做法

**1. 通過父組件協調**
```typescript
// ✅ 正確
function GalleryPage() {
  const [viewerOpen, setViewerOpen] = useState(false);

  return (
    <>
      <GalleryItem onClick={() => setViewerOpen(true)} />
      {viewerOpen && <PhotoViewer onClose={() => setViewerOpen(false)} />}
    </>
  );
}
```

**2. 使用事件驅動**
```typescript
// ✅ 正確
<PhotoViewer
  events={{
    onClose: () => handleClose(),
    onDelete: (id) => handleDelete(id),
  }}
/>
```

**3. 定義專屬型別**
```typescript
// ✅ 正確
export interface ViewerItem { // 獨立定義
  id: string;
  // 只包含必要欄位
}

export function toViewerItem(photo: PhotoRecord): ViewerItem {
  return { /* 轉換 */ };
}
```

---

## 持續改進

### 未來可能的模組

1. **Search Module** - 全文搜尋、智能篩選
2. **Share Module** - 分享連結、權限管理
3. **Slideshow Module** - 自動播放、過場效果
4. **Settings Module** - 使用者偏好設定
5. **Analytics Module** - 使用統計、儲存分析

### 重構建議

- 定期檢視模組邊界
- 識別重複程式碼並抽取
- 監控模組大小和複雜度
- 保持 Public API 簡潔

---

**版本:** v1.0
**最後更新:** 2025-11-05
**維護者:** Development Team
