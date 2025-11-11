# 重複文件檢測功能

## 功能概述

防止重複上傳相同的照片和影片，基於文件內容的 SHA-256 哈希值進行檢測。

## 主要特性

### 1. **自動檢測重複文件**
- 使用 Web Crypto API 計算文件的 SHA-256 哈希值
- 在上傳前檢查是否已存在相同哈希的文件
- 自動跳過重複文件，不會重複儲存

### 2. **詳細的上傳報告**
- ✅ 成功上傳的文件數量
- ⚠️ 重複跳過的文件數量
- ❌ 失敗的文件數量（如有）

### 3. **高效的檢測機制**
- IndexedDB 索引優化，快速查詢
- 並行處理哈希計算，不影響上傳速度
- 透明處理，用戶體驗流暢

## 技術實現

### 文件哈希計算
```typescript
// src/modules/storage/utils/fileHash.ts
export async function calculateFileHash(blob: Blob): Promise<string> {
  const arrayBuffer = await blob.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', arrayBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}
```

### 數據結構
```typescript
interface PhotoRecord {
  id: string;
  file: Blob;
  fileHash?: string;  // SHA-256 哈希值
  // ... 其他字段
}
```

### 上傳結果
```typescript
interface UploadResult {
  uploaded: PhotoRecord[];        // 成功上傳的照片
  duplicates: number;              // 重複的文件數量
  failed: number;                  // 失敗的文件數量
  duplicateFiles: Array<{          // 重複文件的詳細信息
    fileName: string;
    existingId: string;
  }>;
}
```

## 使用方式

### 1. 上傳文件時自動檢測
```typescript
const result = await uploadPhotos(files);

if (result.duplicates > 0) {
  console.log(`跳過 ${result.duplicates} 個重複文件`);
}
```

### 2. 手動查詢重複文件
```typescript
// 根據哈希查找現有文件
const existingPhoto = await photoStorage.findPhotoByHash(fileHash);

// 獲取所有重複文件組
const duplicates = await photoStorage.getDuplicatePhotos();
```

## 用戶界面

### 上傳成功（無重複）
```
✅ 上傳成功！
已上傳 5 個檔案
```

### 上傳成功（有重複）
```
上傳完成！
✅ 成功: 3 個檔案
⚠️ 重複跳過: 2 個檔案
```

### 上傳失敗（部分）
```
上傳完成！
✅ 成功: 3 個檔案
⚠️ 重複跳過: 2 個檔案
❌ 失敗: 1 個檔案
```

## 數據庫遷移

### DB_VERSION 升級
從 v2 升級到 v4，添加 `fileHash` 索引：

```typescript
// 舊數據庫會自動添加索引
if (!photoStore.indexNames.contains('fileHash')) {
  photoStore.createIndex('fileHash', 'fileHash');
}
```

### 向後兼容
- 舊照片的 `fileHash` 為 `undefined`
- 新上傳的照片會自動計算並儲存哈希值
- 重複檢測只對有哈希值的文件生效

## 性能考量

### 哈希計算性能
- SHA-256 計算速度：約 100-200 MB/s（取決於設備）
- 10MB 文件計算時間：約 50-100ms
- 與縮圖生成並行執行，不增加總體上傳時間

### 數據庫查詢性能
- 使用 IndexedDB 索引，O(log n) 查詢時間
- 批次檢測優化，減少數據庫訪問

### 儲存開銷
- 每個哈希值：64 字節（十六進制字符串）
- 10,000 張照片：約 640 KB 額外儲存

## 未來改進

### 可能的優化
1. **漸進式哈希計算**：大文件分塊計算，避免阻塞
2. **視覺相似度檢測**：使用感知哈希（pHash）檢測相似但不完全相同的圖片
3. **重複文件管理界面**：顯示和管理所有重複文件
4. **批次清理工具**：一鍵刪除重複文件

### 進階功能
- 文件內容變化檢測（修改時間 vs. 哈希值）
- 跨設備重複檢測（雲端同步）
- 智能合並重複文件的元數據

## 相關文件

- `src/modules/storage/utils/fileHash.ts` - 哈希計算工具
- `src/modules/storage/indexeddb/photoStorage.ts` - 儲存服務
- `src/modules/storage/services/uploadService.ts` - 上傳服務
- `src/modules/storage/indexeddb/schema.ts` - 數據結構定義
