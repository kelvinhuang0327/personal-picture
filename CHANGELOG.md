# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.1.0] - 2025-11-06

### Added

#### Module Integration
- ✨ Tags 模組完整整合到 GalleryPage
  - 標籤篩選功能
  - 相片卡片標籤顯示（最多顯示 2 個 + 計數）
  - 標籤管理 UI（建立、刪除標籤）
  - PhotoTagEditor 對話框整合
  - 標籤編輯按鈕
- ✨ Batch 模組完整整合到 GalleryPage
  - 批次選擇模式按鈕
  - SelectableItem 包裝相片卡片
  - BatchToolbar 批次操作工具列
  - 批次刪除、收藏、匯出功能
  - ESC 鍵快速退出批次模式
- ✨ Export 模組完整整合到 GalleryPage
  - ExportDialog 匯出對話框
  - 批次匯出功能連接
  - 即時進度顯示
  - 檔案大小估算

### Changed
- 🔄 Bundle 大小：355KB (gzip: 111KB)
  - 增加 JSZip 模組約 100KB
  - 仍在合理範圍內
- 🔄 GalleryPage 重構
  - 整合所有獨立模組
  - 事件驅動通訊設計
  - 保持模組獨立性

### Fixed
- 🐛 修正 BatchToolbar isAllSelected 型別錯誤
- 🐛 修正 Export 模組 ExportProgress 缺少 currentFileName
- 🐛 修正 SelectableItem 包裝導致的 JSX 結構問題

### Testing
- ✅ 所有 39 個測試通過
- ✅ 整合後無測試失敗
- ✅ 編譯無錯誤

## [1.0.0] - 2025-11-05

### Added

#### Core Infrastructure
- ✨ 完整的 TypeScript 5.0+ 專案設定
- ✨ Vite 5.x 建置配置與優化
- ✨ ESLint + Prettier 程式碼規範
- ✨ Vitest 測試環境配置
- ✨ React 18 with TypeScript 整合

#### Storage Module
- ✨ IndexedDB 整合 (idb library)
- ✨ PhotoRecord schema (DB version 2)
- ✨ 完整的 CRUD 操作 API
- ✨ 圖片上傳服務 (uploadService.ts)
- ✨ 縮圖自動生成 (thumbnailGenerator.ts)
  - 圖片縮圖：Canvas API + createImageBitmap
  - 影片縮圖：HTMLVideoElement 擷取第 1 秒
  - 統一輸出 200x200 JPEG 格式
- ✨ 檔案驗證與大小限制 (50MB)
- ✨ 支援格式：image/* 和 video/*
- ✨ UploadButton 組件 (檔案選擇器)
- ✨ DropZone 組件 (拖放上傳)
- ✨ 即時上傳進度追蹤

#### Gallery Module
- ✨ GalleryPage 相簿展示頁面
- ✨ 響應式網格佈局
- ✨ 篩選功能（全部/相片/影片/我的最愛）
- ✨ React Query 資料管理
  - usePhotos hook
  - useDeletePhoto mutation
  - useToggleFavorite mutation with optimistic updates
- ✨ galleryService 資料存取層
- ✨ 儲存統計顯示
- ✨ 懸停效果與操作按鈕

#### Viewer Module
- ✨ PhotoViewer 全螢幕檢視器組件
- ✨ 鍵盤導航支援
  - ← 上一張
  - → 下一張
  - ESC 關閉
  - ↑ 放大
  - ↓ 縮小
- ✨ 圖片縮放功能 (useZoom hook)
- ✨ Metadata 顯示（檔名、尺寸、日期）
- ✨ 影片播放支援
- ✨ ViewerItem 型別定義（資料解耦）
- ✨ toViewerItem 轉換函式

#### Tags Module
- ✨ 標籤 CRUD 完整實作
  - 建立、讀取、更新、刪除標籤
  - 標籤顏色管理（8 種預設顏色）
  - 隨機顏色生成
- ✨ 相片-標籤多對多關聯
  - 獨立 IndexedDB store (tags, photo_tags)
  - 批次添加/移除標籤
  - 自動更新 photoCount
  - 級聯刪除支援
- ✨ TagStorage 服務層
- ✨ React Query hooks
  - useTags
  - usePhotoTags
  - useCreateTag
  - useUpdateTag
  - useDeleteTag
  - useAddTagToPhoto
  - useRemoveTagFromPhoto
- ✨ TagList 組件（標籤列表顯示）
- ✨ TagInput 組件（新增標籤輸入）
- ✨ PhotoTagEditor 組件（編輯相片標籤）

#### Batch Module
- ✨ useBatchSelection hook
  - 批次選擇模式管理
  - 多項選擇支援
  - 全選/取消全選
  - 最大選擇數量限制
  - ESC 鍵退出支援
- ✨ BatchToolbar 組件
  - 選擇計數顯示
  - 批次操作按鈕（收藏、匯出、刪除）
  - 全選/取消全選按鈕
- ✨ SelectableItem 高階組件
  - 選擇狀態視覺化
  - 選擇指示器
  - 選中遮罩效果
- ✨ 事件驅動設計（BatchEvents）

#### Export Module
- ✨ exportAsZip 服務
  - JSZip 整合
  - 多種匯出選項支援
  - 進度追蹤機制
- ✨ 匯出選項
  - 品質選擇（原始/壓縮）
  - 資料夾結構（扁平/依日期/依標籤）
  - Metadata JSON 匯出
- ✨ ExportDialog 組件
  - 匯出設定介面
  - 即時進度顯示
  - 檔案大小估算
- ✨ 工具函式
  - toExportItem 轉換
  - estimateExportSize 大小估算
  - formatFileSize 格式化顯示

#### Testing
- ✨ 39 個單元測試全部通過
- ✨ Viewer Module 測試 (2 tests)
- ✨ Tags Module 測試 (16 tests)
- ✨ Batch Module 測試 (10 tests)
- ✨ Export Module 測試 (8 tests)
- ✨ Shared Components 測試 (3 tests)
- ✨ fake-indexeddb 測試環境
- ✨ React Testing Library 整合
- ✨ 測試覆蓋率：核心模組 100%

#### Documentation
- 📚 完整的 README.md
- 📚 MODULE_ARCHITECTURE.md（模組化架構設計）
- 📚 TEST_REPORT.md（詳細測試報告）
- 📚 CHANGELOG.md（版本記錄）
- 📚 內聯程式碼文件

### Changed

#### Architecture Refactoring
- 🔄 從 Google Photos 整合轉為本地上傳架構
- 🔄 移除 Auth 模組與 Google OAuth 依賴
- 🔄 IndexedDB schema 升級至 v3
- 🔄 模組化設計，確保低耦合高內聚

#### Performance
- ⚡ Bundle 大小：232KB (gzip: 74KB) < 250KB 目標 ✅
- ⚡ 測試執行時間：< 1 秒
- ⚡ 建置時間：< 1 秒
- ⚡ 縮圖生成優化

### Removed
- 🗑️ 完整移除 Auth 模組
- 🗑️ 移除 @react-oauth/google 依賴
- 🗑️ 移除 Google Photos API 整合
- 🗑️ 移除相關測試檔案（4 個）
- 🗑️ 移除 LoginPage 和 AuthCallbackPage

### Security
- 🔒 100% 本地資料儲存
- 🔒 零隱私追蹤
- 🔒 不上傳任何使用者資料
- 🔒 檔案大小限制防護 (50MB)

### Dependencies
- ➕ uuid ^11.0.4 (相片 ID 生成)
- ➕ @types/uuid (TypeScript 支援)
- ➕ jszip (ZIP 檔案生成)
- ➕ @types/jszip (TypeScript 支援)
- ➕ fake-indexeddb (測試環境)
- ➖ @react-oauth/google (已移除)

### Fixed
- 🐛 TypeScript 嚴格模式所有錯誤
- 🐛 測試環境 IndexedDB 支援
- 🐛 模組間依賴解耦
- 🐛 檔案上傳重複問題
- 🐛 Blob URL 記憶體洩漏

## [0.1.0] - 2025-11-03

### Added
- 🎉 專案初始化
- 📁 基礎目錄結構
- ⚙️ 開發環境配置

---

## Version Legend

- ✨ New feature
- 🔄 Changed
- 🐛 Bug fix
- 🗑️ Removed
- 🔒 Security
- 📚 Documentation
- ⚡ Performance
- 🎨 UI/UX
- ♻️ Refactoring
- 🧪 Testing
- ➕ Dependency added
- ➖ Dependency removed

[Unreleased]: https://github.com/yourusername/personal-picture/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/yourusername/personal-picture/releases/tag/v1.0.0
[0.1.0]: https://github.com/yourusername/personal-picture/releases/tag/v0.1.0
