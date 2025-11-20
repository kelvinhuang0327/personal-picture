/**
 * GalleryPage - 本地相簿頁面
 * 支援上傳、瀏覽、篩選、收藏與刪除功能
 */

import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePhotos, useDeletePhoto, useToggleFavorite } from '@/modules/gallery/hooks/usePhotos';
import { UploadButton } from '@/modules/storage/components/UploadButton';
import { DropZone } from '@/modules/storage/components/DropZone';
import { photoStorage } from '@/modules/storage/indexeddb/photoStorage';
import { PhotoRecord } from '@/modules/storage/indexeddb/schema';
import { PhotoThumbnail } from '@/modules/gallery/components/PhotoThumbnail';
import { UploadResult } from '@/modules/storage/services/uploadService';
import { ErrorMessage } from '@/shared/components/ErrorMessage';
import { PhotoViewer, toViewerItem } from '@/modules/viewer';
import {
  useTags,
  useCreateTag,
  useDeleteTag,
  useAddTagToPhoto,
  useRemoveTagFromPhoto,
  TagList,
  PhotoTagEditor,
} from '@/modules/tags';
import { TagRuleManager } from '@/modules/tags/components/TagRuleManager';
import {
  useBatchSelection,
  BatchToolbar,
  SelectableItem,
} from '@/modules/batch';
import {
  ExportDialog,
  exportAsZip,
  toExportItem,
  estimateExportSize,
  type ExportOptions,
  type ExportProgress,
} from '@/modules/export';
import {
  useAlbums,
  useCreateAlbum,
  useUpdateAlbum,
  useDeleteAlbum,
  useAddPhotoToAlbum,
  useRemovePhotoFromAlbum,
  AlbumList,
  AlbumEditor,
  PhotoAlbumSelector,
  albumStorage,
  type AlbumRecord,
} from '@/modules/albums';
import { tagStorage } from '@/modules/tags/services/tagStorage';
import { AlbumTestPanel } from '@/modules/albums/components/AlbumTestPanel';
import { SlideshowPlayer } from '@/modules/slideshow';
import {
  MemoryWall,
  MemorySelector,
  generateOnThisDayMemories,
  generateYearReview,
  getAvailableYears,
  type OnThisDayMemory,
  type YearReviewMemory,
} from '@/modules/memories';
import {
  SmartAlbumSuggestions,
  generateAlbumSuggestions,
  type AlbumSuggestion,
} from '@/modules/smart-classification';
import {
  detectDuplicates,
  getDuplicateStats,
  type DuplicateGroup,
} from '@/modules/gallery/services/duplicateDetection';

type FilterTab = 'all' | 'photos' | 'videos' | 'favorites';
type SortOption = 'date-asc' | 'date-desc' | 'name-asc' | 'name-desc' | 'size-asc' | 'size-desc';

export function GalleryPage() {
  const navigate = useNavigate();
  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');
  const [sortBy, setSortBy] = useState<SortOption>('date-asc'); // 預設日期從小到大
  const [storageStats, setStorageStats] = useState<{
    totalCount: number;
    totalSize: number;
    photoCount: number;
    videoCount: number;
    favoriteCount: number;
  } | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState(false);

  // PhotoViewer 狀態 - 獨立管理
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);

  // Tags 狀態 - 獨立管理
  const [selectedTagId, setSelectedTagId] = useState<string | null>(null);
  const [tagEditorOpen, setTagEditorOpen] = useState(false);
  const [currentEditPhotoId, setCurrentEditPhotoId] = useState<string | null>(null);
  const [newTagName, setNewTagName] = useState('');
  const [showTagManagement, setShowTagManagement] = useState(false);
  const [showTagRuleManager, setShowTagRuleManager] = useState(false);
  const [autoTaggingBusy, setAutoTaggingBusy] = useState(false);
  const [autoTaggingSummary, setAutoTaggingSummary] = useState<string | null>(null);

  // Albums 狀態 - 獨立管理
  const [selectedAlbumId, setSelectedAlbumId] = useState<string | null>(null);
  const [albumEditorOpen, setAlbumEditorOpen] = useState(false);
  const [currentEditAlbum, setCurrentEditAlbum] = useState<AlbumRecord | null>(null);
  const [showAlbumManagement, setShowAlbumManagement] = useState(false);
  const [slideshowOpen, setSlideshowOpen] = useState(false);
  const [albumSelectorOpen, setAlbumSelectorOpen] = useState(false);
  const [currentAlbumPhotoId, setCurrentAlbumPhotoId] = useState<string | null>(null);

  // Memories 狀態 - 獨立管理
  const [memorySelectorOpen, setMemorySelectorOpen] = useState(false);
  const [memoryWallOpen, setMemoryWallOpen] = useState(false);
  const [currentMemory, setCurrentMemory] = useState<OnThisDayMemory | YearReviewMemory | null>(null);

  // Smart Classification 狀態 - 獨立管理
  const [smartSuggestionsOpen, setSmartSuggestionsOpen] = useState(false);
  const [albumSuggestions, setAlbumSuggestions] = useState<AlbumSuggestion[]>([]);

  // Duplicate Detection 狀態 - 獨立管理
  const [showDuplicates, setShowDuplicates] = useState(false);
  const [duplicateGroups, setDuplicateGroups] = useState<DuplicateGroup[]>([]);
  const [detectingDuplicates, setDetectingDuplicates] = useState(false);
  const [duplicateProgress, setDuplicateProgress] = useState({ current: 0, total: 0 });
  const [selectedDuplicates, setSelectedDuplicates] = useState<Set<string>>(new Set());

  // Batch 狀態 - 使用 hook 管理
  const batchSelection = useBatchSelection();

  // Export 狀態 - 獨立管理
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [exportPhotoIds, setExportPhotoIds] = useState<string[]>([]);
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(null);

  const photosQuery = usePhotos();
  const deletePhotoMutation = useDeletePhoto();
  const toggleFavoriteMutation = useToggleFavorite();

  // Tags hooks
  const tagsQuery = useTags();
  const createTagMutation = useCreateTag();
  const deleteTagMutation = useDeleteTag();
  const addTagToPhotoMutation = useAddTagToPhoto();
  const removeTagFromPhotoMutation = useRemoveTagFromPhoto();

  // Albums hooks
  const albumsQuery = useAlbums();
  const createAlbumMutation = useCreateAlbum();
  const updateAlbumMutation = useUpdateAlbum();
  const deleteAlbumMutation = useDeleteAlbum();
  const addPhotoToAlbumMutation = useAddPhotoToAlbum();
  const removePhotoFromAlbumMutation = useRemovePhotoFromAlbum();

  const allTags = tagsQuery.data ?? [];
  const allAlbums = albumsQuery.data ?? [];

  const photos = photosQuery.data ?? [];
  const isLoading = photosQuery.isLoading;
  const error = photosQuery.error as Error | undefined;

  // 載入儲存統計
  const loadStorageStats = async () => {
    try {
      const stats = await photoStorage.getStats();
      setStorageStats(stats);
    } catch (err) {
      console.error('[GalleryPage] Failed to load storage stats:', err);
    }
  };

  // 初始化 IndexedDB
  useEffect(() => {
    const initializeStorage = async () => {
      try {
        await photoStorage.initialize();
        await albumStorage.initialize();
        await tagStorage.initialize();
        await loadStorageStats();
      } catch (err) {
        console.error('[GalleryPage] Failed to initialize storage:', err);
      }
    };
    initializeStorage();
  }, []);

  // 上傳完成處理
  const handleUploadComplete = (uploadedPhotos: PhotoRecord[], result: UploadResult) => {
    console.log(`[GalleryPage] Upload complete: ${result.uploaded.length} uploaded, ${result.duplicates} duplicates, ${result.failed} failed`);

    // 顯示上傳結果
    if (result.duplicates > 0) {
      const message = `上傳完成！\n✅ 成功: ${result.uploaded.length} 個檔案\n⚠️ 重複跳過: ${result.duplicates} 個檔案${result.failed > 0 ? `\n❌ 失敗: ${result.failed} 個檔案` : ''}`;
      alert(message);
    } else if (result.uploaded.length > 0) {
      setUploadSuccess(true);
      setTimeout(() => setUploadSuccess(false), 3000);
    }

    photosQuery.refetch();
    loadStorageStats();

    // 自動貼標（非阻塞）
    import('@/modules/tags/services/autoTagService').then(async (mod) => {
      try {
        const results = await mod.batchAutoTag(uploadedPhotos);
        if (results.length) {
          console.log('[GalleryPage] Auto tagging results:', results);
          // 重新取得標籤 & 相片
          tagsQuery.refetch();
          photosQuery.refetch();
        }
      } catch (err) {
        console.warn('[GalleryPage] Auto tagging failed:', err);
      }
    });
  };

  // 上傳錯誤處理
  const handleUploadError = (error: Error) => {
    console.error('[GalleryPage] Upload error:', error);
    alert(`上傳失敗: ${error.message}`);
  };

  // 清空所有相片（雙重確認避免誤操作）
  const handleClearAllPhotos = async () => {
    if (!photos.length) return;
    if (!confirm(`確定要清空全部 ${photos.length} 個檔案？此操作無法復原。`)) return;
    if (!confirm('再次確認：真的要刪除所有相片？')) return;
    try {
      await photoStorage.clearAll();
      await loadStorageStats();

      // 刷新照片查詢
      photosQuery.refetch();

      // 重新載入頁面以清除所有 React Query 緩存
      // 這確保人臉識別相關的緩存也被清除
      alert('已清空所有相片，頁面即將重新載入');
      window.location.reload();
    } catch (err) {
      console.error('[GalleryPage] Clear all photos failed:', err);
      alert('清空失敗，請稍後再試');
    }
  };

  // 刪除相片
  const handleDelete = async (photoId: string) => {
    if (!confirm('確定要刪除這張相片嗎？')) return;

    try {
      await deletePhotoMutation.mutateAsync(photoId);
      loadStorageStats();
    } catch (err) {
      console.error('[GalleryPage] Delete failed:', err);
      alert('刪除失敗，請稍後再試');
    }
  };

  // 切換收藏
  const handleToggleFavorite = async (photoId: string) => {
    try {
      await toggleFavoriteMutation.mutateAsync(photoId);
    } catch (err) {
      console.error('[GalleryPage] Toggle favorite failed:', err);
    }
  };

  // Tags 處理函數
  const handleCreateTag = async () => {
    if (!newTagName.trim()) return;
    try {
      const before = allTags.map(t => t.name.toLowerCase());
      const name = newTagName.trim();
      console.debug('[GalleryPage][handleCreateTag] start', { name, existingNames: before });
      const result = await createTagMutation.mutateAsync({ name });
      const existed = before.includes(name.toLowerCase());
      setNewTagName('');
      // 自動套用篩選 (需求 D)
      setSelectedTagId(result.id);
      console.log('[GalleryPage] Tag created:', result.name, existed ? '(existing)' : '(new)');
      if (existed) {
        alert(`標籤已存在：${result.name}`); // 需求 A
      }
      console.debug('[GalleryPage][handleCreateTag] done', { id: result.id, name: result.name, existed });
    } catch (err) {
      console.error('[GalleryPage] Create tag failed:', err);
      const msg = (err as any)?.name === 'ConstraintError'
        ? '標籤已存在'
        : (err as Error).message || '建立標籤失敗';
      alert(msg);
      console.debug('[GalleryPage][handleCreateTag] error', { error: (err as any)?.message || String(err) });
    }
  };

  const handleDeleteTag = async (tagId: string) => {
    if (!confirm('確定要刪除這個標籤嗎？相片不會被刪除。')) return;
    try {
      await deleteTagMutation.mutateAsync(tagId);
      if (selectedTagId === tagId) {
        setSelectedTagId(null);
      }
    } catch (err) {
      console.error('[GalleryPage] Delete tag failed:', err);
      alert('刪除標籤失敗');
    }
  };

  const handleAddTagToPhoto = async (photoId: string, tagId: string) => {
    try {
      await addTagToPhotoMutation.mutateAsync({ photoId, tagId });
      photosQuery.refetch();
    } catch (err) {
      console.error('[GalleryPage] Add tag to photo failed:', err);
    }
  };

  const handleRemoveTagFromPhoto = async (photoId: string, tagId: string) => {
    try {
      await removeTagFromPhotoMutation.mutateAsync({ photoId, tagId });
      photosQuery.refetch();
    } catch (err) {
      console.error('[GalleryPage] Remove tag from photo failed:', err);
    }
  };

  const openTagEditor = (photoId: string) => {
    setCurrentEditPhotoId(photoId);
    setTagEditorOpen(true);
  };

  const closeTagEditor = () => {
    setTagEditorOpen(false);
    setCurrentEditPhotoId(null);
  };

  // Albums 處理函數
  const handleCreateAlbum = async (data: { name: string; description?: string }) => {
    try {
      await createAlbumMutation.mutateAsync(data);
      setAlbumEditorOpen(false);
    } catch (err) {
      console.error('[GalleryPage] Create album failed:', err);
      alert('建立相簿失敗');
    }
  };

  const handleUpdateAlbum = async (data: { name: string; description?: string }) => {
    if (!currentEditAlbum) return;
    try {
      await updateAlbumMutation.mutateAsync({
        id: currentEditAlbum.id,
        updates: data,
      });
      setAlbumEditorOpen(false);
      setCurrentEditAlbum(null);
    } catch (err) {
      console.error('[GalleryPage] Update album failed:', err);
      alert('更新相簿失敗');
    }
  };

  const handleDeleteAlbum = async (albumId: string) => {
    try {
      await deleteAlbumMutation.mutateAsync(albumId);
      if (selectedAlbumId === albumId) {
        setSelectedAlbumId(null);
      }
    } catch (err) {
      console.error('[GalleryPage] Delete album failed:', err);
      alert('刪除相簿失敗');
    }
  };

  const openAlbumEditor = (album?: AlbumRecord) => {
    setCurrentEditAlbum(album || null);
    setAlbumEditorOpen(true);
  };

  const closeAlbumEditor = () => {
    setAlbumEditorOpen(false);
    setCurrentEditAlbum(null);
  };

  const handleAddPhotoToAlbum = async (photoId: string, albumId: string) => {
    try {
      await addPhotoToAlbumMutation.mutateAsync({ albumId, photoId });
      albumsQuery.refetch();
    } catch (err) {
      console.error('[GalleryPage] Add photo to album failed:', err);
      alert('加入相簿失敗');
    }
  };

  const handleRemovePhotoFromAlbum = async (photoId: string, albumId: string) => {
    try {
      await removePhotoFromAlbumMutation.mutateAsync({ albumId, photoId });
      albumsQuery.refetch();
    } catch (err) {
      console.error('[GalleryPage] Remove photo from album failed:', err);
      alert('移除相簿失敗');
    }
  };

  const openAlbumSelector = (photoId: string) => {
    setCurrentAlbumPhotoId(photoId);
    setAlbumSelectorOpen(true);
  };

  const closeAlbumSelector = () => {
    setAlbumSelectorOpen(false);
    setCurrentAlbumPhotoId(null);
  };

  // Memories 處理函數
  const handleOpenMemorySelector = () => {
    setMemorySelectorOpen(true);
  };

  const handleCloseMemorySelector = () => {
    setMemorySelectorOpen(false);
  };

  const handleSelectOnThisDay = (memory: OnThisDayMemory) => {
    setCurrentMemory(memory);
    setMemorySelectorOpen(false);
    setMemoryWallOpen(true);
  };

  const handleSelectYearReview = (year: number) => {
    const yearReview = generateYearReview(photos, year);
    if (yearReview) {
      setCurrentMemory(yearReview);
      setMemorySelectorOpen(false);
      setMemoryWallOpen(true);
    } else {
      alert(`${year} 年沒有相片`);
    }
  };

  const handleCloseMemoryWall = () => {
    setMemoryWallOpen(false);
    setCurrentMemory(null);
  };

  const handleMemoryPhotoClick = (photoIndex: number) => {
    if (!currentMemory) return;
    const photoId = currentMemory.photos[photoIndex]?.id;
    if (!photoId) return;

    // 在 sortedPhotos 中找到這張相片的索引
    const globalIndex = sortedPhotos.findIndex((p) => p.id === photoId);
    if (globalIndex !== -1) {
      setViewerIndex(globalIndex);
      setViewerOpen(true);
      setMemoryWallOpen(false);
    }
  };

  // Smart Classification 處理函數
  const handleOpenSmartSuggestions = () => {
    const result = generateAlbumSuggestions(photos, allTags);
    setAlbumSuggestions(result.suggestions);
    setSmartSuggestionsOpen(true);
  };

  const handleCloseSmartSuggestions = () => {
    setSmartSuggestionsOpen(false);
  };

  const handleCreateSmartAlbum = async (suggestion: AlbumSuggestion) => {
    try {
      await createAlbumMutation.mutateAsync({
        name: suggestion.albumName,
        description: suggestion.description,
        photoIds: suggestion.photoIds,
      });
      // 重新整理相簿列表
      albumsQuery.refetch();
    } catch (err) {
      console.error('[GalleryPage] Create smart album failed:', err);
      throw err;
    }
  };

  // Duplicate Detection 處理函數
  const handleDetectDuplicates = async () => {
    if (photos.length < 2) {
      alert('至少需要 2 張照片才能偵測重複');
      return;
    }

    const imageCount = photos.filter(p => p.mimeType && p.mimeType.startsWith('image/')).length;
    if (imageCount > 100) {
      if (!confirm(`您有 ${imageCount} 張圖片，為避免瀏覽器卡住，視覺相似度偵測只會處理前 100 張。\n\n要繼續嗎？`)) {
        return;
      }
    }

    setDetectingDuplicates(true);
    setDuplicateProgress({ current: 0, total: 0 });

    try {
      console.log('[GalleryPage] Starting duplicate detection with', photos.length, 'photos');

      const groups = await detectDuplicates(photos, {
        checkExact: true,
        checkSimilar: true,
        similarityThreshold: 0.9,
        onProgress: (current, total) => {
          setDuplicateProgress({ current, total });
        },
      });

      setDuplicateGroups(groups);

      const stats = getDuplicateStats(groups);
      console.log('[GalleryPage] Duplicate detection complete:', stats);

      if (groups.length === 0) {
        alert('未發現重複照片！');
      } else {
        setShowDuplicates(true);
        const savingsMB = (stats.potentialSavings / (1024 * 1024)).toFixed(2);
        alert(`發現 ${stats.totalGroups} 組重複照片，共 ${stats.totalDuplicates} 張重複。\n可節省約 ${savingsMB} MB 儲存空間。`);
      }
    } catch (err) {
      console.error('[GalleryPage] Duplicate detection failed:', err);
      alert(`偵測失敗：${err instanceof Error ? err.message : '未知錯誤'}\n請檢查控制台以獲取更多資訊。`);
    } finally {
      setDetectingDuplicates(false);
      setDuplicateProgress({ current: 0, total: 0 });
    }
  };

  const handleCloseDuplicates = () => {
    setShowDuplicates(false);
    setDuplicateGroups([]);
    setSelectedDuplicates(new Set());
  };

  const handleToggleDuplicate = (photoId: string) => {
    const newSelected = new Set(selectedDuplicates);
    if (newSelected.has(photoId)) {
      newSelected.delete(photoId);
    } else {
      newSelected.add(photoId);
    }
    setSelectedDuplicates(newSelected);
  };

  const handleSelectAllInGroup = (group: DuplicateGroup) => {
    const newSelected = new Set(selectedDuplicates);
    // 保留第一張，選擇其他所有
    group.photos.slice(1).forEach(photo => {
      newSelected.add(photo.id);
    });
    setSelectedDuplicates(newSelected);
  };

  const handleDeleteSelectedDuplicates = async () => {
    if (selectedDuplicates.size === 0) {
      alert('請先選擇要刪除的照片');
      return;
    }

    if (!confirm(`確定要刪除選定的 ${selectedDuplicates.size} 張重複照片嗎？`)) {
      return;
    }

    try {
      for (const photoId of selectedDuplicates) {
        await deletePhotoMutation.mutateAsync(photoId);
      }

      alert(`成功刪除 ${selectedDuplicates.size} 張照片`);

      // 重新偵測
      setSelectedDuplicates(new Set());
      await handleDetectDuplicates();
      loadStorageStats();
    } catch (err) {
      console.error('[GalleryPage] Delete duplicates failed:', err);
      alert('刪除失敗');
    }
  };

  // Batch 處理函數
  const handleBatchDelete = async (photoIds: string[]) => {
    if (!confirm(`確定要刪除選定的 ${photoIds.length} 個項目嗎？`)) return;

    try {
      // 逐一刪除（也可以改成批次 API）
      for (const photoId of photoIds) {
        await deletePhotoMutation.mutateAsync(photoId);
      }
      batchSelection.exitBatchMode();
      loadStorageStats();
    } catch (err) {
      console.error('[GalleryPage] Batch delete failed:', err);
      alert('批次刪除失敗');
    }
  };

  const handleBatchToggleFavorite = async (photoIds: string[]) => {
    try {
      // 逐一切換收藏狀態
      for (const photoId of photoIds) {
        await toggleFavoriteMutation.mutateAsync(photoId);
      }
      batchSelection.exitBatchMode();
    } catch (err) {
      console.error('[GalleryPage] Batch toggle favorite failed:', err);
      alert('批次切換收藏失敗');
    }
  };

  const handleBatchExport = (photoIds: string[]) => {
    setExportPhotoIds(photoIds);
    setExportDialogOpen(true);
  };

  const handleExport = async (options: ExportOptions) => {
    try {
      setExportProgress({
        current: 0,
        total: exportPhotoIds.length,
        currentFileName: '',
        status: 'preparing',
      });

      // 取得要匯出的相片
      const photosToExport = photos.filter((p) => exportPhotoIds.includes(p.id));
      const exportItems = photosToExport.map((photo) => toExportItem(photo, photo.tags));

      // 執行匯出
      await exportAsZip(exportItems, options, (progress) => {
        setExportProgress(progress);
      });

      setExportProgress({
        current: exportPhotoIds.length,
        total: exportPhotoIds.length,
        currentFileName: '',
        status: 'complete',
      });
    } catch (err) {
      console.error('[GalleryPage] Export failed:', err);
      setExportProgress({
        current: 0,
        total: exportPhotoIds.length,
        currentFileName: '',
        status: 'error',
      });
    }
  };

  const closeExportDialog = () => {
    setExportDialogOpen(false);
    setExportProgress(null);
    setExportPhotoIds([]);
  };

  // 篩選相片
  const filteredPhotos = photos.filter((photo) => {
    // 先根據類型篩選
    if (activeFilter === 'photos' && !photo.mimeType.startsWith('image/')) return false;
    if (activeFilter === 'videos' && !photo.mimeType.startsWith('video/')) return false;
    if (activeFilter === 'favorites' && !photo.isFavorite) return false;

    // 再根據標籤篩選
    if (selectedTagId && !photo.tags.includes(selectedTagId)) return false;

    // 最後根據相簿篩選
    if (selectedAlbumId) {
      const album = allAlbums.find((a) => a.id === selectedAlbumId);
      if (album && !album.photoIds.includes(photo.id)) return false;
    }

    return true;
  });

  // 排序相片
  const sortedPhotos = [...filteredPhotos].sort((a, b) => {
    switch (sortBy) {
      case 'date-asc':
        // 日期從小到大（舊到新）- 使用 EXIF 拍攝時間或上傳時間
        return a.uploadedAt - b.uploadedAt;
      case 'date-desc':
        // 日期從大到小（新到舊）
        return b.uploadedAt - a.uploadedAt;
      case 'name-asc':
        // 檔名 A-Z
        return a.fileName.localeCompare(b.fileName);
      case 'name-desc':
        // 檔名 Z-A
        return b.fileName.localeCompare(a.fileName);
      case 'size-asc':
        // 檔案大小從小到大
        return a.fileSize - b.fileSize;
      case 'size-desc':
        // 檔案大小從大到小
        return b.fileSize - a.fileSize;
      default:
        return 0;
    }
  });

  // 格式化檔案大小
  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div style={{ padding: '20px', maxWidth: '1400px', margin: '0 auto' }}>
      <header style={{ marginBottom: '30px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button
              onClick={() => navigate('/menu')}
              style={{
                padding: '8px 16px',
                backgroundColor: '#6b7280',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: '500',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              🏠 主選單
            </button>
            <h1 style={{ fontSize: '28px', margin: 0 }}>📸 我的相簿</h1>
          </div>
          <button
            onClick={() => navigate('/settings')}
            style={{
              padding: '10px 20px',
              backgroundColor: '#06b6d4',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: 'bold',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              transition: 'background-color 0.2s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#0891b2';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#06b6d4';
            }}
          >
            👥 人物設定
          </button>
        </div>
        {storageStats && (
          <p style={{ fontSize: '14px', color: '#666' }}>
            共 {storageStats.totalCount} 個檔案 ({storageStats.photoCount} 張相片, {storageStats.videoCount} 個影片),
            總大小 {formatSize(storageStats.totalSize)}
          </p>
        )}
      </header>

      {/* 上傳區域 */}
      <section style={{ marginBottom: '30px' }}>
        <DropZone onUploadComplete={handleUploadComplete} onUploadError={handleUploadError}>
          <div style={{ textAlign: 'center', padding: '40px 20px' }}>
            <p style={{ fontSize: '16px', color: '#666', marginBottom: '20px' }}>
              拖曳圖片、影片或資料夾至此處上傳
            </p>
            <UploadButton
              onUploadComplete={handleUploadComplete}
              onUploadError={handleUploadError}
              allowFolders={true}
            />
            {photos.length > 0 && (
              <div style={{ marginTop: '15px' }}>
                <button
                  onClick={handleClearAllPhotos}
                  disabled={photos.length === 0}
                  style={{
                    padding: '10px 18px',
                    backgroundColor: '#dc3545',
                    color: 'white',
                    border: 'none',
                    borderRadius: '4px',
                    fontSize: '14px',
                    cursor: photos.length === 0 ? 'not-allowed' : 'pointer',
                    fontWeight: 600,
                    boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                  }}
                  title="清空所有已儲存的相片（不可復原）"
                >🧨 清空所有相片</button>
              </div>
            )}
          </div>
        </DropZone>

        {uploadSuccess && (
          <div
            style={{
              marginTop: '15px',
              padding: '12px 20px',
              backgroundColor: '#d4edda',
              color: '#155724',
              borderRadius: '4px',
              fontSize: '14px',
            }}
          >
            上傳成功！
          </div>
        )}
      </section>

      {/* 篩選標籤 */}
      <section style={{ marginBottom: '20px' }}>
        <div style={{ display: 'flex', gap: '10px', borderBottom: '1px solid #ddd' }}>
          {[
            { key: 'all', label: '全部' },
            { key: 'photos', label: '相片' },
            { key: 'videos', label: '影片' },
            { key: 'favorites', label: '我的最愛' },
          ].map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setActiveFilter(key as FilterTab)}
              style={{
                padding: '10px 20px',
                border: 'none',
                background: 'none',
                borderBottom: activeFilter === key ? '3px solid #007bff' : '3px solid transparent',
                color: activeFilter === key ? '#007bff' : '#666',
                fontWeight: activeFilter === key ? 600 : 400,
                cursor: 'pointer',
                fontSize: '14px',
              }}
            >
              {label}
            </button>
          ))}
          <button
            onClick={handleOpenMemorySelector}
            disabled={photos.length === 0}
            style={{
              marginLeft: 'auto',
              padding: '8px 16px',
              backgroundColor: photos.length === 0 ? '#6c757d' : '#9c27b0',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              fontSize: '13px',
              cursor: photos.length === 0 ? 'not-allowed' : 'pointer',
              height: '38px'
            }}
            title="查看今天多年前的回憶或年度回顧"
          >✨ 回憶牆</button>
          <button
            onClick={() => setSlideshowOpen(true)}
            disabled={sortedPhotos.length === 0}
            style={{
              padding: '8px 16px',
              backgroundColor: sortedPhotos.length === 0 ? '#6c757d' : '#ff5722',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              fontSize: '13px',
              cursor: sortedPhotos.length === 0 ? 'not-allowed' : 'pointer',
              height: '38px'
            }}
            title="播放目前篩選結果的幻燈片"
          >▶ 幻燈片</button>
        </div>
      </section>

      {/* 標籤管理區與排序 */}
      <section style={{ marginBottom: '20px', padding: '15px', backgroundColor: '#f8f9fa', borderRadius: '8px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
          <h3 style={{ margin: 0, fontSize: '16px' }}>標籤篩選與排序</h3>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            {/* 排序選擇器 */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              style={{
                padding: '6px 12px',
                backgroundColor: 'white',
                border: '1px solid #ced4da',
                borderRadius: '4px',
                fontSize: '13px',
                cursor: 'pointer',
                color: '#495057',
              }}
            >
              <option value="date-asc">日期 ↑ (舊→新)</option>
              <option value="date-desc">日期 ↓ (新→舊)</option>
              <option value="name-asc">檔名 ↑ (A→Z)</option>
              <option value="name-desc">檔名 ↓ (Z→A)</option>
              <option value="size-asc">大小 ↑ (小→大)</option>
              <option value="size-desc">大小 ↓ (大→小)</option>
            </select>

            {import.meta.env.DEV && (
              <button
                onClick={async () => {
                  setAutoTaggingBusy(true);
                  setAutoTaggingSummary(null);
                  try {
                    const mod = await import('@/modules/tags/services/autoTagService');
                    const allPhotos = photos; // 使用當前快取
                    const results = await mod.batchAutoTag(allPhotos);
                    const addedTotal = results.reduce((sum, r) => sum + r.addedTagNames.length, 0);
                    setAutoTaggingSummary(`重新套用完成：處理 ${results.length} 張，新增標籤 ${addedTotal} 個`);
                    tagsQuery.refetch();
                    photosQuery.refetch();
                  } catch (err: any) {
                    setAutoTaggingSummary(`自動貼標失敗：${err.message || String(err)}`);
                  } finally {
                    setAutoTaggingBusy(false);
                  }
                }}
                disabled={autoTaggingBusy || photos.length === 0}
                style={{
                  padding: '6px 12px',
                  backgroundColor: autoTaggingBusy ? '#6c757d' : '#ff9800',
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  fontSize: '13px',
                  cursor: autoTaggingBusy || photos.length === 0 ? 'not-allowed' : 'pointer',
                }}
                title="重新分析全部縮圖並套用建議標籤"
              >{autoTaggingBusy ? '貼標中…' : '重新套用自動貼標'}</button>
            )}

            {/* 批次模式按鈕 */}
            {!batchSelection.mode || batchSelection.mode === 'idle' ? (
              <button
                onClick={() => batchSelection.enterBatchMode()}
                disabled={sortedPhotos.length === 0}
                style={{
                  padding: '6px 12px',
                  backgroundColor: sortedPhotos.length === 0 ? '#6c757d' : '#28a745',
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  fontSize: '13px',
                  cursor: sortedPhotos.length === 0 ? 'not-allowed' : 'pointer',
                }}
              >
                ☑️ 批次選擇
              </button>
            ) : null}
            <button
              onClick={() => setShowTagManagement(!showTagManagement)}
              style={{
                padding: '6px 12px',
                backgroundColor: showTagManagement ? '#6c757d' : '#007bff',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              {showTagManagement ? '隱藏管理' : '管理標籤'}
            </button>
          </div>
        </div>

        {/* 標籤列表 */}
        <div style={{ marginBottom: showTagManagement ? '15px' : '0' }}>
          {selectedTagId && (
            <button
              onClick={() => setSelectedTagId(null)}
              style={{
                padding: '6px 12px',
                backgroundColor: '#6c757d',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                fontSize: '12px',
                cursor: 'pointer',
                marginBottom: '10px',
              }}
            >
              清除標籤篩選 ✕
            </button>
          )}
          <TagList
            tags={allTags}
            selectedTagId={selectedTagId}
            events={{
              onTagClick: (tagId) => {
                setSelectedTagId(selectedTagId === tagId ? null : tagId);
              },
            }}
            compact={!showTagManagement}
          />
        </div>

        {/* 標籤管理 */}
        {showTagManagement && (
          <div style={{ paddingTop: '15px', borderTop: '1px solid #dee2e6' }}>
            {/* 標籤規則管理按鈕 */}
            <div style={{ marginBottom: '15px' }}>
              <button
                onClick={() => setShowTagRuleManager(true)}
                style={{
                  width: '100%',
                  padding: '10px 16px',
                  backgroundColor: '#9b59b6',
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  fontSize: '14px',
                  cursor: 'pointer',
                  fontWeight: 500,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                }}
              >
                ⚙️ 自動標籤規則設定
              </button>
              <div style={{ fontSize: '12px', color: '#666', marginTop: '6px', textAlign: 'center' }}>
                自訂照片自動標註的條件規則
              </div>
            </div>

            <div style={{ marginBottom: '15px' }}>
              <label style={{ display: 'block', fontSize: '13px', marginBottom: '5px', fontWeight: 600 }}>
                建立新標籤
              </label>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  type="text"
                  value={newTagName}
                  onChange={(e) => setNewTagName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      handleCreateTag();
                    }
                  }}
                  placeholder="輸入標籤名稱..."
                  style={{
                    flex: 1,
                    padding: '8px 12px',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                    fontSize: '14px',
                  }}
                />
                <button
                  onClick={handleCreateTag}
                  disabled={!newTagName.trim()}
                  style={{
                    padding: '8px 16px',
                    backgroundColor: newTagName.trim() ? '#28a745' : '#6c757d',
                    color: 'white',
                    border: 'none',
                    borderRadius: '4px',
                    fontSize: '14px',
                    cursor: newTagName.trim() ? 'pointer' : 'not-allowed',
                  }}
                >
                  建立
                </button>
              </div>
            </div>

            {allTags.length > 0 && (
              <div>
                <label style={{ display: 'block', fontSize: '13px', marginBottom: '10px', fontWeight: 600 }}>
                  管理現有標籤
                </label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {allTags.map((tag) => (
                    <div
                      key={tag.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '8px 12px',
                        backgroundColor: 'white',
                        borderRadius: '4px',
                        border: '1px solid #dee2e6',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span
                          style={{
                            display: 'inline-block',
                            width: '12px',
                            height: '12px',
                            borderRadius: '50%',
                            backgroundColor: tag.color || '#007bff',
                          }}
                        />
                        <span style={{ fontSize: '14px', fontWeight: 500 }}>{tag.name}</span>
                        <span style={{ fontSize: '12px', color: '#6c757d' }}>({tag.photoCount})</span>
                      </div>
                      <button
                        onClick={() => handleDeleteTag(tag.id)}
                        style={{
                          padding: '4px 10px',
                          backgroundColor: '#dc3545',
                          color: 'white',
                          border: 'none',
                          borderRadius: '4px',
                          fontSize: '12px',
                          cursor: 'pointer',
                        }}
                      >
                        刪除
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {autoTaggingSummary && (
              <div style={{
                marginTop: '12px',
                padding: '8px 12px',
                backgroundColor: '#fff3cd',
                color: '#856404',
                borderRadius: '4px',
                fontSize: '12px'
              }}>{autoTaggingSummary}</div>
            )}
          </div>
        )}
      </section>

      {/* 相簿管理區 */}
      <section style={{ marginBottom: '20px', padding: '15px', backgroundColor: '#f0f8ff', borderRadius: '8px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
          <h3 style={{ margin: 0, fontSize: '16px' }}>相簿篩選</h3>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={handleDetectDuplicates}
              disabled={photos.length < 2 || detectingDuplicates}
              style={{
                padding: '6px 12px',
                backgroundColor: detectingDuplicates ? '#6c757d' : (photos.length < 2 ? '#6c757d' : '#ff6b6b'),
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                fontSize: '13px',
                cursor: (photos.length < 2 || detectingDuplicates) ? 'not-allowed' : 'pointer',
                fontWeight: 500,
              }}
              title="偵測重複的照片"
            >
              {detectingDuplicates ? `⏳ 偵測中 ${duplicateProgress.current}/${duplicateProgress.total}` : '🔍 重複照片'}
            </button>
            <button
              onClick={handleOpenSmartSuggestions}
              disabled={photos.length < 5}
              style={{
                padding: '6px 12px',
                backgroundColor: photos.length < 5 ? '#6c757d' : '#9c27b0',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                fontSize: '13px',
                cursor: photos.length < 5 ? 'not-allowed' : 'pointer',
                fontWeight: 500,
              }}
              title="AI 分析你的相片並建議相簿分類"
            >
              🤖 智慧分類
            </button>
            <button
              onClick={() => openAlbumEditor()}
              style={{
                padding: '6px 12px',
                backgroundColor: '#28a745',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              ➕ 建立相簿
            </button>
            <button
              onClick={() => setShowAlbumManagement(!showAlbumManagement)}
              style={{
                padding: '6px 12px',
                backgroundColor: showAlbumManagement ? '#6c757d' : '#007bff',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              {showAlbumManagement ? '隱藏管理' : '管理相簿'}
            </button>
          </div>
        </div>

        {/* 相簿列表 */}
        <div>
          {selectedAlbumId && (
            <button
              onClick={() => setSelectedAlbumId(null)}
              style={{
                padding: '6px 12px',
                backgroundColor: '#6c757d',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                fontSize: '12px',
                cursor: 'pointer',
                marginBottom: '10px',
              }}
            >
              清除相簿篩選 ✕
            </button>
          )}
          <AlbumList
            albums={allAlbums}
            selectedAlbumId={selectedAlbumId}
            onAlbumClick={(albumId) => setSelectedAlbumId(albumId)}
            onAlbumDelete={showAlbumManagement ? handleDeleteAlbum : undefined}
            onAlbumEdit={showAlbumManagement ? (albumId) => {
              const album = allAlbums.find(a => a.id === albumId);
              if (album) openAlbumEditor(album);
            } : undefined}
            compact={!showAlbumManagement}
          />
          {import.meta.env.DEV && (
            <AlbumTestPanel />
          )}
        </div>
      </section>

      {/* 批次操作工具列 */}
      {batchSelection.mode === 'select' && (
        <BatchToolbar
          selectedCount={batchSelection.selectedCount}
          totalCount={sortedPhotos.length}
          selectedIds={Array.from(batchSelection.selectedIds)}
          isAllSelected={batchSelection.isAllSelected(sortedPhotos.map((p) => p.id))}
          onSelectAll={() => batchSelection.selectAll(sortedPhotos.map((p) => p.id))}
          onDeselectAll={() => batchSelection.deselectAll()}
          onExitBatchMode={() => batchSelection.exitBatchMode()}
          events={{
            onBatchDelete: handleBatchDelete,
            onBatchToggleFavorite: handleBatchToggleFavorite,
            onBatchExport: handleBatchExport,
          }}
        />
      )}

      {/* 錯誤訊息 */}
      {error && <ErrorMessage message={error.message} />}

      {/* 載入中 */}
      {isLoading && (
        <div style={{ textAlign: 'center', padding: '40px', color: '#666' }}>
          <p>載入中...</p>
        </div>
      )}

      {/* 相片網格 */}
      {!isLoading && sortedPhotos.length === 0 && (
        <div style={{ textAlign: 'center', padding: '60px 20px', color: '#999' }}>
          <p style={{ fontSize: '16px' }}>
            {activeFilter === 'all' ? '還沒有任何相片，快上傳一些吧！' : '沒有符合條件的相片'}
          </p>
        </div>
      )}

      {!isLoading && sortedPhotos.length > 0 && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
            gap: '15px',
          }}
        >
          {sortedPhotos.map((photo) => {
            const isVideo = photo.mimeType.startsWith('video/');
            const isInBatchMode = batchSelection.mode === 'select';
            const isSelected = batchSelection.isSelected(photo.id);

            return (
              <SelectableItem
                key={photo.id}
                id={photo.id}
                isSelected={isSelected}
                isSelectable={isInBatchMode}
                onToggleSelect={batchSelection.toggleSelect}
              >
                <div
                  style={{
                    position: 'relative',
                    border: '1px solid #e0e0e0',
                    borderRadius: '8px',
                    overflow: 'hidden',
                    backgroundColor: '#f9f9f9',
                    transition: 'transform 0.2s, box-shadow 0.2s',
                    cursor: isInBatchMode ? 'pointer' : 'default',
                  }}
                  onMouseEnter={(e) => {
                    if (!isInBatchMode) {
                      e.currentTarget.style.transform = 'translateY(-4px)';
                      e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.15)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isInBatchMode) {
                      e.currentTarget.style.transform = 'translateY(0)';
                      e.currentTarget.style.boxShadow = 'none';
                    }
                  }}
                >
                {/* 安全縮圖（避免 Safari WebKitBlobResource 錯誤） */}
                <PhotoThumbnail
                  photo={photo}
                  onClick={() => {
                    const photoIndex = sortedPhotos.findIndex((p) => p.id === photo.id);
                    setViewerIndex(photoIndex);
                    setViewerOpen(true);
                  }}
                />

                {/* 影片標記 */}
                {isVideo && (
                  <span
                    style={{
                      position: 'absolute',
                      top: '8px',
                      left: '8px',
                      backgroundColor: 'rgba(0, 0, 0, 0.7)',
                      color: 'white',
                      padding: '4px 8px',
                      fontSize: '11px',
                      borderRadius: '4px',
                      fontWeight: 500,
                    }}
                  >
                    影片
                  </span>
                )}

                {/* 收藏按鈕 */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggleFavorite(photo.id);
                  }}
                  style={{
                    position: 'absolute',
                    top: '8px',
                    right: '8px',
                    backgroundColor: 'rgba(255, 255, 255, 0.9)',
                    border: 'none',
                    borderRadius: '50%',
                    width: '32px',
                    height: '32px',
                    cursor: 'pointer',
                    fontSize: '16px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                  title={photo.isFavorite ? '取消收藏' : '加入收藏'}
                >
                  {photo.isFavorite ? '★' : '☆'}
                </button>

                {/* 資訊與操作區 */}
                <div style={{ padding: '10px' }}>
                  <p
                    style={{
                      fontSize: '12px',
                      color: '#333',
                      marginBottom: '8px',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                    title={photo.fileName}
                  >
                    {photo.fileName}
                  </p>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontSize: '11px',
                      color: '#666',
                      marginBottom: '8px',
                    }}
                  >
                    <span>
                      {photo.width} × {photo.height}
                    </span>
                    <span>{formatSize(photo.fileSize)}</span>
                  </div>

                  {/* 拍攝/上傳時間 */}
                  <div
                    style={{
                      fontSize: '11px',
                      color: '#666',
                      marginBottom: '8px',
                    }}
                  >
                    {photo.exif?.dateTaken ? (
                      <>
                        <span style={{ opacity: 0.7, fontSize: '10px' }}>拍攝於 </span>
                        {new Date(photo.exif.dateTaken).toLocaleString('zh-TW', {
                          year: 'numeric',
                          month: '2-digit',
                          day: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </>
                    ) : (
                      <>
                        <span style={{ opacity: 0.7, fontSize: '10px' }}>上傳於 </span>
                        {new Date(photo.uploadedAt).toLocaleString('zh-TW', {
                          year: 'numeric',
                          month: '2-digit',
                          day: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </>
                    )}
                  </div>

                  {/* 標籤顯示 */}
                  {photo.tags.length > 0 && (
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '4px',
                        marginBottom: '8px',
                      }}
                    >
                      {photo.tags.slice(0, 2).map((tagId) => {
                        const tag = allTags.find((t) => t.id === tagId);
                        if (!tag) return null;
                        return (
                          <span
                            key={tagId}
                            style={{
                              display: 'inline-block',
                              padding: '2px 6px',
                              backgroundColor: tag.color || '#007bff',
                              color: 'white',
                              fontSize: '10px',
                              borderRadius: '8px',
                            }}
                            title={tag.name}
                          >
                            {tag.name}
                          </span>
                        );
                      })}
                      {photo.tags.length > 2 && (
                        <span
                          style={{
                            display: 'inline-block',
                            padding: '2px 6px',
                            backgroundColor: '#6c757d',
                            color: 'white',
                            fontSize: '10px',
                            borderRadius: '8px',
                          }}
                        >
                          +{photo.tags.length - 2}
                        </span>
                      )}
                    </div>
                  )}

                  {/* 按鈕組 */}
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        openTagEditor(photo.id);
                      }}
                      style={{
                        flex: '1 1 45%',
                        padding: '6px',
                        backgroundColor: '#6c757d',
                        color: 'white',
                        border: 'none',
                        borderRadius: '4px',
                        fontSize: '12px',
                        cursor: 'pointer',
                        fontWeight: 500,
                      }}
                    >
                      🏷️ 標籤
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        openAlbumSelector(photo.id);
                      }}
                      style={{
                        flex: '1 1 45%',
                        padding: '6px',
                        backgroundColor: '#1890ff',
                        color: 'white',
                        border: 'none',
                        borderRadius: '4px',
                        fontSize: '12px',
                        cursor: 'pointer',
                        fontWeight: 500,
                      }}
                    >
                      📁 相簿
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(photo.id);
                      }}
                      style={{
                        flex: '1 1 100%',
                        padding: '6px',
                        backgroundColor: '#dc3545',
                        color: 'white',
                        border: 'none',
                        borderRadius: '4px',
                        fontSize: '12px',
                        cursor: 'pointer',
                        fontWeight: 500,
                      }}
                    >
                      刪除
                    </button>
                  </div>
                </div>
              </div>
              </SelectableItem>
            );
          })}
        </div>
      )}

      {/* PhotoViewer - 獨立模組，通過 props 與 callbacks 通訊 */}
      {viewerOpen && sortedPhotos.length > 0 && (
        <PhotoViewer
          items={sortedPhotos.map(toViewerItem)}
          initialIndex={viewerIndex}
          config={{
            enableKeyboardNav: true,
            enableZoom: true,
            showMetadata: true,
            autoPlayVideo: true,
          }}
          events={{
            onClose: () => setViewerOpen(false),
            onToggleFavorite: (id) => {
              handleToggleFavorite(id);
            },
            onDelete: async (id) => {
              await handleDelete(id);
              // 刪除後關閉檢視器
              setViewerOpen(false);
            },
          }}
        />
      )}

      {/* PhotoTagEditor - 獨立模組，通過 props 與 callbacks 通訊 */}
      {tagEditorOpen && currentEditPhotoId && (
        <PhotoTagEditor
          photoId={currentEditPhotoId}
          photoTags={
            allTags.filter((tag) => {
              const photo = photos.find((p) => p.id === currentEditPhotoId);
              return photo?.tags.includes(tag.id);
            })
          }
          allTags={allTags}
          onAddTag={handleAddTagToPhoto}
          onRemoveTag={handleRemoveTagFromPhoto}
          onClose={closeTagEditor}
        />
      )}

      {/* ExportDialog - 獨立模組，通過 props 與 callbacks 通訊 */}
      {exportDialogOpen && (
        <ExportDialog
          itemCount={exportPhotoIds.length}
          estimatedSize={estimateExportSize(
            photos.filter((p) => exportPhotoIds.includes(p.id)).map((photo) => toExportItem(photo, photo.tags))
          )}
          progress={exportProgress}
          onExport={handleExport}
          onClose={closeExportDialog}
        />
      )}

      {/* AlbumEditor - 獨立模組，通過 props 與 callbacks 通訊 */}
      {albumEditorOpen && (
        <AlbumEditor
          album={currentEditAlbum}
          onSave={currentEditAlbum ? handleUpdateAlbum : handleCreateAlbum}
          onCancel={closeAlbumEditor}
        />
      )}

      {/* PhotoAlbumSelector - 獨立模組，通過 props 與 callbacks 通訊 */}
      {albumSelectorOpen && currentAlbumPhotoId && (
        <PhotoAlbumSelector
          photoId={currentAlbumPhotoId}
          photoAlbums={
            allAlbums.filter((album) => album.photoIds.includes(currentAlbumPhotoId))
          }
          allAlbums={allAlbums}
          onAddToAlbum={handleAddPhotoToAlbum}
          onRemoveFromAlbum={handleRemovePhotoFromAlbum}
          onClose={closeAlbumSelector}
        />
      )}
      {/* MemorySelector - 獨立模組，通過 props 與 callbacks 通訊 */}
      {memorySelectorOpen && (
        <MemorySelector
          onThisDayMemories={generateOnThisDayMemories(photos)}
          availableYears={getAvailableYears(photos)}
          onSelectOnThisDay={handleSelectOnThisDay}
          onSelectYearReview={handleSelectYearReview}
          onClose={handleCloseMemorySelector}
        />
      )}

      {/* MemoryWall - 獨立模組，通過 props 與 callbacks 通訊 */}
      {memoryWallOpen && currentMemory && (
        <MemoryWall
          memory={currentMemory}
          onClose={handleCloseMemoryWall}
          onPhotoClick={handleMemoryPhotoClick}
        />
      )}

      {/* SlideshowPlayer - 獨立模組，通過 props 與 callbacks 通訊 */}
      {slideshowOpen && (
        <SlideshowPlayer
          photos={sortedPhotos}
          onClose={() => setSlideshowOpen(false)}
        />
      )}

      {/* SmartAlbumSuggestions - 獨立模組，通過 props 與 callbacks 通訊 */}
      {smartSuggestionsOpen && (
        <SmartAlbumSuggestions
          suggestions={albumSuggestions}
          onCreateAlbum={handleCreateSmartAlbum}
          onClose={handleCloseSmartSuggestions}
        />
      )}

      {/* Duplicate Detection - 重複照片檢視 */}
      {showDuplicates && duplicateGroups.length > 0 && (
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
            borderRadius: '12px',
            maxWidth: '1200px',
            width: '95%',
            maxHeight: '90vh',
            overflow: 'auto',
            position: 'relative',
          }}>
            <div style={{
              position: 'sticky',
              top: 0,
              backgroundColor: 'white',
              borderBottom: '1px solid #e0e0e0',
              padding: '16px 20px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              zIndex: 1,
            }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '18px', marginBottom: '4px' }}>重複照片 ({duplicateGroups.length} 組)</h2>
                <p style={{ margin: 0, fontSize: '13px', color: '#6c757d' }}>
                  已選擇 {selectedDuplicates.size} 張照片待刪除
                </p>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  onClick={handleDeleteSelectedDuplicates}
                  disabled={selectedDuplicates.size === 0}
                  style={{
                    padding: '8px 16px',
                    backgroundColor: selectedDuplicates.size > 0 ? '#dc3545' : '#6c757d',
                    color: 'white',
                    border: 'none',
                    borderRadius: '4px',
                    cursor: selectedDuplicates.size > 0 ? 'pointer' : 'not-allowed',
                    fontSize: '14px',
                    fontWeight: 500,
                  }}
                >
                  刪除選定 ({selectedDuplicates.size})
                </button>
                <button
                  onClick={handleCloseDuplicates}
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
                  關閉
                </button>
              </div>
            </div>

            <div style={{ padding: '20px' }}>
              {duplicateGroups.map((group, groupIndex) => (
                <div
                  key={group.id}
                  style={{
                    marginBottom: '24px',
                    padding: '16px',
                    backgroundColor: '#f8f9fa',
                    borderRadius: '8px',
                    border: '1px solid #dee2e6',
                  }}
                >
                  <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '12px',
                  }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: '15px', marginBottom: '4px' }}>
                        群組 {groupIndex + 1} - {group.photos.length} 張照片
                      </h3>
                      <p style={{ margin: 0, fontSize: '12px', color: '#6c757d' }}>
                        {group.reason === 'exact' && '完全相同'}
                        {group.reason === 'similar' && `視覺相似 (${Math.round(group.similarity * 100)}%)`}
                        {group.reason === 'size' && '檔案大小相同'}
                      </p>
                    </div>
                    <button
                      onClick={() => handleSelectAllInGroup(group)}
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
                      選擇重複項 (保留第一張)
                    </button>
                  </div>

                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
                    gap: '12px',
                  }}>
                    {group.photos.map((photo, photoIndex) => (
                      <div
                        key={photo.id}
                        style={{
                          position: 'relative',
                          border: selectedDuplicates.has(photo.id) ? '3px solid #dc3545' : '2px solid #dee2e6',
                          borderRadius: '8px',
                          overflow: 'hidden',
                          backgroundColor: 'white',
                        }}
                      >
                        <img
                          src={URL.createObjectURL(photo.file)}
                          alt={photo.fileName}
                          style={{
                            width: '100%',
                            height: '150px',
                            objectFit: 'cover',
                            display: 'block',
                          }}
                        />
                        <div style={{
                          padding: '8px',
                          fontSize: '11px',
                          backgroundColor: photoIndex === 0 ? '#d4edda' : 'white',
                        }}>
                          <div style={{ fontWeight: 600, marginBottom: '2px', color: photoIndex === 0 ? '#155724' : '#000' }}>
                            {photoIndex === 0 ? '✓ 保留' : `重複 #${photoIndex}`}
                          </div>
                          <div style={{ color: '#6c757d', fontSize: '10px' }}>
                            {(photo.fileSize / 1024).toFixed(1)} KB
                          </div>
                        </div>
                        {photoIndex > 0 && (
                          <div
                            style={{
                              position: 'absolute',
                              top: '8px',
                              right: '8px',
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={selectedDuplicates.has(photo.id)}
                              onChange={() => handleToggleDuplicate(photo.id)}
                              style={{
                                width: '20px',
                                height: '20px',
                                cursor: 'pointer',
                              }}
                            />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TagRuleManager - 標籤規則管理 */}
      {showTagRuleManager && (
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
            borderRadius: '12px',
            maxWidth: '900px',
            width: '90%',
            maxHeight: '90vh',
            overflow: 'auto',
            position: 'relative',
          }}>
            <div style={{
              position: 'sticky',
              top: 0,
              backgroundColor: 'white',
              borderBottom: '1px solid #e0e0e0',
              padding: '16px 20px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              zIndex: 1,
            }}>
              <h2 style={{ margin: 0, fontSize: '18px' }}>自動標籤規則設定</h2>
              <button
                onClick={() => setShowTagRuleManager(false)}
                style={{
                  padding: '8px 12px',
                  backgroundColor: '#6c757d',
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontSize: '14px',
                }}
              >
                關閉
              </button>
            </div>
            <TagRuleManager />
          </div>
        </div>
      )}
    </div>
  );
}
