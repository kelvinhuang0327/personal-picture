# 資料夾批次上傳功能

## 功能概述

支持一次性上傳整個資料夾（包括子資料夾）中的所有照片和影片，無需逐一選擇文件。

## 主要特性

### 1. **資料夾選擇上傳**
- 📂 點擊「上傳資料夾」按鈕選擇整個資料夾
- 🔄 自動遞迴讀取所有子資料夾
- ✅ 只上傳支持的圖片和影片格式
- 🚫 自動過濾不支持的文件類型

### 2. **拖放資料夾上傳**
- 🖱️ 直接拖放資料夾到上傳區域
- 📁 支持同時拖放多個資料夾
- 🔄 自動遞迴處理所有子資料夾
- 💨 與文件拖放無縫整合

### 3. **智能處理**
- ⏳ 顯示「正在讀取資料夾...」進度提示
- 📊 顯示找到的總文件數量
- ⚡ 高效的遞迴算法
- 🔍 自動檢測重複文件

## 使用方式

### 方法一：點擊上傳資料夾按鈕

1. 點擊 **📂 上傳資料夾** 按鈕
2. 在文件選擇對話框中選擇資料夾
3. 系統自動讀取資料夾內所有文件
4. 開始批次上傳

### 方法二：拖放資料夾

1. 在檔案管理器中選擇一個或多個資料夾
2. 拖放到上傳區域
3. 釋放滑鼠
4. 系統自動處理並上傳

## 支持的文件類型

### 圖片格式
- JPEG (.jpg, .jpeg)
- PNG (.png)
- WebP (.webp)
- GIF (.gif)
- BMP (.bmp)

### 影片格式
- MP4 (.mp4)
- MOV (.mov)
- WebM (.webm)
- AVI (.avi)

## 用戶界面

### 上傳按鈕
```
📁 上傳檔案    📂 上傳資料夾
```

### 處理狀態
```
📂 正在讀取資料夾...
[旋轉動畫]
```

### 上傳進度
```
上傳中... 25/100
[進度條]
```

## 技術實現

### 資料夾遞迴讀取
```typescript
async function readDirectoryRecursively(
  entry: FileSystemDirectoryEntry
): Promise<File[]> {
  const files: File[] = [];
  const reader = entry.createReader();

  const readEntries = () => {
    reader.readEntries(async (entries) => {
      if (entries.length === 0) {
        resolve(files);
        return;
      }

      for (const entry of entries) {
        if (entry.isFile) {
          const file = await getFileFromEntry(entry);
          if (SUPPORTED_TYPES.includes(file.type)) {
            files.push(file);
          }
        } else if (entry.isDirectory) {
          const subFiles = await readDirectoryRecursively(entry);
          files.push(...subFiles);
        }
      }

      readEntries(); // 繼續讀取下一批
    });
  };

  readEntries();
}
```

### 拖放處理
```typescript
export async function extractFilesFromDataTransfer(
  dataTransfer: DataTransfer
): Promise<File[]> {
  const files: File[] = [];

  if (dataTransfer.items) {
    for (const item of dataTransfer.items) {
      const entry = item.webkitGetAsEntry();

      if (entry.isFile) {
        files.push(await getFileFromEntry(entry));
      } else if (entry.isDirectory) {
        const dirFiles = await readDirectoryRecursively(entry);
        files.push(...dirFiles);
      }
    }
  }

  return files;
}
```

### input 屬性
```html
<!-- 資料夾選擇 -->
<input
  type="file"
  webkitdirectory
  directory
  multiple
/>
```

## 瀏覽器兼容性

### 完全支持
- ✅ Chrome / Edge (Chromium)
- ✅ Safari 11.1+
- ✅ Firefox 50+
- ✅ Opera

### 部分支持
- ⚠️ Safari (iOS) - 支持文件上傳，但資料夾選擇功能受限
- ⚠️ 舊版瀏覽器 - 降級到單文件上傳

### API 支持
- `webkitdirectory` - 資料夾選擇（廣泛支持）
- `DataTransferItem.webkitGetAsEntry()` - 拖放資料夾（廣泛支持）
- `FileSystemDirectoryEntry` - 資料夾遞迴讀取（廣泛支持）

## 性能考量

### 大型資料夾處理
- ✅ 遞迴算法高效處理深層目錄結構
- ✅ FileReader API 分批讀取，避免內存溢出
- ✅ 進度提示讓用戶了解處理狀態

### 文件數量限制
- 建議單次上傳 < 1000 個文件
- 超大資料夾建議分批上傳
- 瀏覽器限制：約 2GB 總大小

### 優化建議
1. **顯示文件數量**：讀取完成後顯示「找到 X 個文件」
2. **估算時間**：根據文件大小估算上傳時間
3. **取消功能**：提供取消按鈕中斷上傳
4. **斷點續傳**：未來可添加續傳功能

## 使用場景

### 場景一：整理舊照片
```
相簿/
├── 2023/
│   ├── 01-一月/
│   │   ├── IMG_001.jpg
│   │   └── IMG_002.jpg
│   └── 02-二月/
│       └── IMG_003.jpg
└── 2024/
    └── ...

一次性上傳整個「相簿」資料夾！
```

### 場景二：活動照片
```
婚禮-2024/
├── 儀式/
│   └── 100 張照片
├── 宴會/
│   └── 150 張照片
└── 花絮/
    └── 50 張照片

拖放「婚禮-2024」資料夾，自動上傳所有 300 張照片！
```

### 場景三：多設備備份
```
手機備份/
├── DCIM/
│   ├── Camera/
│   └── Screenshots/
├── WhatsApp/
└── Downloads/

選擇整個「手機備份」資料夾一次搞定！
```

## 錯誤處理

### 找不到支持的文件
```
未找到支援的圖片或影片檔案
```

### 上傳失敗
```
上傳完成！
✅ 成功: 95 個檔案
⚠️ 重複跳過: 3 個檔案
❌ 失敗: 2 個檔案
```

## 相關文件

- `src/modules/storage/services/uploadService.ts` - 資料夾遞迴讀取邏輯
- `src/modules/storage/components/UploadButton.tsx` - 上傳按鈕組件
- `src/modules/storage/components/DropZone.tsx` - 拖放區域組件
- `src/app/routes/GalleryPage.tsx` - 主頁面整合

## 未來改進

### 可能的功能
1. **資料夾結構保留**：自動根據資料夾結構創建相簿
2. **選擇性上傳**：預覽資料夾內容，選擇要上傳的文件
3. **進度詳情**：顯示當前正在上傳的文件名
4. **批次編輯**：上傳前批次設定標籤、相簿
5. **壓縮選項**：大文件自動壓縮

### 進階功能
- 拖放多個資料夾同時上傳
- 資料夾同步功能
- 監視資料夾自動上傳
- 雲端資料夾整合
