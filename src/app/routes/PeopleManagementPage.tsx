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
  useExistingPersonMatches,
  useAddFacesToPerson,
  useDeletePerson,
  useRemoveFaceFromPerson,
  useUpdatePersonAvatar,
} from '@/modules/face-recognition/hooks/usePeople';
import type { FaceGroupSuggestion, PhotoFace, DetectedFace } from '@/modules/face-recognition/types';
import { usePhotos } from '@/modules/gallery/hooks/usePhotos';
import { PhotoRecord } from '@/modules/storage/indexeddb/schema';
import { faceRecognitionService } from '@/modules/face-recognition/services/faceRecognitionService';
import { faceStorage } from '@/modules/face-recognition/indexeddb/faceStorage';
import { uploadPhotos } from '@/modules/storage/services/uploadService';
import { useCreateTag, useBatchAddTagToPhotos } from '@/modules/tags/hooks/useTags';
import { tagStorage } from '@/modules/tags/services/tagStorage';
import {
  findSimilarPhotoGroups,
  type SimilarPhotoGroup
} from '@/modules/face-recognition/services/photoSimilarityService';

type TabType = 'people' | 'create' | 'suggestions' | 'unidentified' | 'similar';

export const PeopleManagementPage: React.FC = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<TabType>('create');
  const [selectedSuggestion, setSelectedSuggestion] = useState<FaceGroupSuggestion | null>(null);
  const [personName, setPersonName] = useState('');

  // 從照片建立人物的狀態
  const [selectedPhoto, setSelectedPhoto] = useState<PhotoRecord | null>(null);
  const [detectedFaces, setDetectedFaces] = useState<DetectedFace[]>([]);
  const [savedFaces, setSavedFaces] = useState<PhotoFace[]>([]); // 儲存已保存的臉部（含 thumbnail）
  const [selectedFaceIndex, setSelectedFaceIndex] = useState<number | null>(null);
  const [isDetecting, setIsDetecting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [actionType, setActionType] = useState<'new' | 'existing'>('new'); // 新人物或加入現有人物
  const [selectedPersonId, setSelectedPersonId] = useState<string>(''); // 選擇的現有人物 ID

  // 人物詳情/編輯狀態
  const [viewingPerson, setViewingPerson] = useState<any | null>(null);

  // 現有人物匹配建議的展開狀態
  const [expandedMatchId, setExpandedMatchId] = useState<string | null>(null);
  const [matchPhotos, setMatchPhotos] = useState<Map<string, PhotoRecord[]>>(new Map());
  const [selectedMatchPhotos, setSelectedMatchPhotos] = useState<Map<string, Set<string>>>(new Map());

  // 相似照片分析狀態
  const [similarPhotoGroups, setSimilarPhotoGroups] = useState<SimilarPhotoGroup[]>([]);
  const [isAnalyzingSimilarity, setIsAnalyzingSimilarity] = useState(false);
  const [similarityProgress, setSimilarityProgress] = useState({ current: 0, total: 0 });
  const [selectedSimilarPhotos, setSelectedSimilarPhotos] = useState<Set<string>>(new Set());
  const [similarityThreshold, setSimilarityThreshold] = useState(80); // 相似度閾值 (預設 80%)

  const peopleQuery = usePeople();
  const unidentifiedFacesQuery = useUnidentifiedFaces();
  const suggestionsQuery = useGroupSuggestions(3, 0.6);
  const existingMatchesQuery = useExistingPersonMatches(0.65);
  const createPersonMutation = useCreatePerson();
  const autoGroupMutation = useAutoGroupFaces();
  const addFacesToPersonMutation = useAddFacesToPerson();
  const photosQuery = usePhotos();
  const createTagMutation = useCreateTag();
  const batchAddTagMutation = useBatchAddTagToPhotos();

  const people = peopleQuery.data || [];
  const unidentifiedFaces = unidentifiedFacesQuery.data || [];
  const suggestions = suggestionsQuery.data || [];
  const existingMatches = existingMatchesQuery.data || [];
  const photos = photosQuery.data || [];

  // Debug: 打印未識別臉部的詳細資訊
  React.useEffect(() => {
    if (unidentifiedFaces.length > 0) {
      console.log('[PeopleManagementPage] Unidentified faces:', unidentifiedFaces);
      unidentifiedFaces.forEach(face => {
        console.log(`[PeopleManagementPage] Face ${face.id}: photoId=${face.photoId}, personId=${face.personId}`);
      });
    }
  }, [unidentifiedFaces]);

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

  // 相似照片分析處理函數
  const handleAnalyzeSimilarPhotos = async () => {
    setIsAnalyzingSimilarity(true);
    setSimilarityProgress({ current: 0, total: 0 });
    setActiveTab('similar');

    try {
      console.log('[PeopleManagement] Starting similarity analysis...');

      // 載入所有臉部資料
      await faceStorage.initialize();
      const allFaces = await faceStorage.getAllFaces();

      // 建立 photoId -> faces 的映射
      const photoFaces = new Map<string, PhotoFace[]>();
      for (const face of allFaces) {
        if (!photoFaces.has(face.photoId)) {
          photoFaces.set(face.photoId, []);
        }
        photoFaces.get(face.photoId)!.push(face);
      }

      // 檢查有臉部資料的照片數量
      const photosWithFaces = photos.filter(p => {
        const faces = photoFaces.get(p.id);
        return faces && faces.length > 0;
      });

      if (photosWithFaces.length < 2) {
        alert(`需要至少 2 張已檢測到人臉的照片才能分析相似度\n\n目前狀態：\n- 總照片數：${photos.length} 張\n- 已檢測到人臉：${photosWithFaces.length} 張\n\n請先上傳更多照片或在相簿頁面進行人臉檢測`);
        setIsAnalyzingSimilarity(false);
        return;
      }

      console.log(`[PeopleManagement] Analyzing ${photosWithFaces.length} photos with faces`);


      // 執行相似度分析
      const groups = await findSimilarPhotoGroups(photos, photoFaces, {
        minSimilarity: similarityThreshold,
        maxGroupSize: 10, // 每組最多 10 張照片
        onProgress: (current, total) => {
          setSimilarityProgress({ current, total });
        },
      });

      setSimilarPhotoGroups(groups);

      if (groups.length === 0) {
        alert('未發現相似的照片群組');
      } else {
        const totalSimilar = groups.reduce((sum, g) => sum + g.photos.length, 0);
        alert(`發現 ${groups.length} 組相似照片，共 ${totalSimilar} 張照片`);
      }
    } catch (err) {
      console.error('[PeopleManagement] Similarity analysis failed:', err);
      alert(`分析失敗：${err instanceof Error ? err.message : '未知錯誤'}`);
    } finally {
      setIsAnalyzingSimilarity(false);
      setSimilarityProgress({ current: 0, total: 0 });
    }
  };

  const handleToggleSimilarPhoto = (photoId: string) => {
    const newSelected = new Set(selectedSimilarPhotos);
    if (newSelected.has(photoId)) {
      newSelected.delete(photoId);
    } else {
      newSelected.add(photoId);
    }
    setSelectedSimilarPhotos(newSelected);
  };

  const handleSelectRecommendedDeletions = (group: SimilarPhotoGroup) => {
    const newSelected = new Set(selectedSimilarPhotos);
    for (const photo of group.recommendDelete) {
      newSelected.add(photo.id);
    }
    setSelectedSimilarPhotos(newSelected);
  };

  const handleDeleteSimilarPhotos = async () => {
    if (selectedSimilarPhotos.size === 0) {
      alert('請先選擇要刪除的照片');
      return;
    }

    if (!confirm(`確定要刪除選定的 ${selectedSimilarPhotos.size} 張相似照片嗎？`)) {
      return;
    }

    try {
      const { photoStorage } = await import('@/modules/storage/indexeddb/photoStorage');
      await photoStorage.initialize();

      for (const photoId of selectedSimilarPhotos) {
        await photoStorage.deletePhoto(photoId);
      }

      alert(`成功刪除 ${selectedSimilarPhotos.size} 張照片`);
      setSelectedSimilarPhotos(new Set());

      // 重新分析
      await handleAnalyzeSimilarPhotos();

      // 刷新照片列表
      photosQuery.refetch();
    } catch (err) {
      console.error('[PeopleManagement] Delete similar photos failed:', err);
      alert('刪除失敗');
    }
  };

  const handleExpandMatch = async (matchPersonId: string, faceIds: string[]) => {
    if (expandedMatchId === matchPersonId) {
      // 收起
      setExpandedMatchId(null);
      return;
    }

    // 展開並載入照片
    setExpandedMatchId(matchPersonId);

    try {
      await faceStorage.initialize();
      const { photoStorage } = await import('@/modules/storage/indexeddb/photoStorage');
      await photoStorage.initialize();

      // 取得所有臉部一次（優化效能）
      const allFaces = await faceStorage.getAllFaces();

      // 取得每個臉部對應的照片
      const photoRecords: PhotoRecord[] = [];
      const photoIdSet = new Set<string>();
      const orphanedFaceIds: string[] = []; // 追蹤孤立的臉部記錄

      console.log(`[PeopleManagement] Loading photos for ${faceIds.length} faces...`);

      for (const faceId of faceIds) {
        const face = allFaces.find(f => f.id === faceId);
        if (!face) {
          console.warn(`[PeopleManagement] Face not found in storage: ${faceId}`);
          orphanedFaceIds.push(faceId);
          continue;
        }

        if (photoIdSet.has(face.photoId)) {
          // 已處理過這張照片（去重）
          continue;
        }

        const photo = await photoStorage.getPhoto(face.photoId);
        if (photo) {
          photoRecords.push(photo);
          photoIdSet.add(face.photoId);
        } else {
          console.warn(`[PeopleManagement] Photo not found for face ${faceId}: ${face.photoId}`);
          orphanedFaceIds.push(faceId);
        }
      }

      console.log(`[PeopleManagement] Loaded ${photoRecords.length} photos out of ${faceIds.length} faces`);
      if (orphanedFaceIds.length > 0) {
        console.warn(`[PeopleManagement] Found ${orphanedFaceIds.length} orphaned faces (photos not found):`, orphanedFaceIds);
      }

      // 更新狀態
      const newMatchPhotos = new Map(matchPhotos);
      newMatchPhotos.set(matchPersonId, photoRecords);
      setMatchPhotos(newMatchPhotos);

      // 預設全選
      const newSelectedMatchPhotos = new Map(selectedMatchPhotos);
      newSelectedMatchPhotos.set(matchPersonId, new Set(photoRecords.map(p => p.id)));
      setSelectedMatchPhotos(newSelectedMatchPhotos);

      // 如果有孤立的臉部記錄，提示使用者
      if (orphanedFaceIds.length > 0) {
        console.info(`[PeopleManagement] 提示：有 ${orphanedFaceIds.length} 個臉部記錄的照片已被刪除`);
      }
    } catch (error) {
      console.error('Failed to load match photos:', error);
      alert('載入照片失敗');
    }
  };

  const toggleMatchPhoto = (matchPersonId: string, photoId: string) => {
    const newSelectedMatchPhotos = new Map(selectedMatchPhotos);
    const selected = newSelectedMatchPhotos.get(matchPersonId) || new Set();
    const newSelected = new Set(selected);

    if (newSelected.has(photoId)) {
      newSelected.delete(photoId);
    } else {
      newSelected.add(photoId);
    }

    newSelectedMatchPhotos.set(matchPersonId, newSelected);
    setSelectedMatchPhotos(newSelectedMatchPhotos);
  };

  const toggleSelectAllMatchPhotos = (matchPersonId: string) => {
    const photos = matchPhotos.get(matchPersonId) || [];
    const selected = selectedMatchPhotos.get(matchPersonId) || new Set();
    const newSelectedMatchPhotos = new Map(selectedMatchPhotos);

    if (selected.size === photos.length) {
      newSelectedMatchPhotos.set(matchPersonId, new Set());
    } else {
      newSelectedMatchPhotos.set(matchPersonId, new Set(photos.map(p => p.id)));
    }

    setSelectedMatchPhotos(newSelectedMatchPhotos);
  };

  const handleAddToExistingPerson = async (personId: string, personName: string, faceIds: string[]) => {
    if (!confirm(`確定要將 ${faceIds.length} 個臉部加入到「${personName}」？`)) return;

    try {
      await addFacesToPersonMutation.mutateAsync({ personId, faceIds });
      alert(`成功將 ${faceIds.length} 個臉部加入到「${personName}」`);
    } catch (error) {
      console.error('Failed to add faces to person:', error);
      alert('加入臉部失敗');
    }
  };

  const handleAddMatchWithTags = async (personId: string, personName: string, faceIds: string[]) => {
    const selectedPhotoIds = selectedMatchPhotos.get(personId);
    if (!selectedPhotoIds || selectedPhotoIds.size === 0) {
      alert('請至少選擇一張照片');
      return;
    }

    if (!confirm(`確定要將 ${selectedPhotoIds.size} 張照片加入到「${personName}」並添加標籤？`)) {
      return;
    }

    try {
      // 1. 將臉部加入到人物
      await faceStorage.initialize();

      // 找出選中照片對應的臉部
      const allFaces = await faceStorage.getAllFaces();
      const selectedFaceIds = faceIds.filter(faceId => {
        const face = allFaces.find(f => f.id === faceId);
        return face && selectedPhotoIds.has(face.photoId);
      });

      if (selectedFaceIds.length > 0) {
        await addFacesToPersonMutation.mutateAsync({ personId, faceIds: selectedFaceIds });
      }

      // 2. 初始化 tagStorage
      await tagStorage.initialize();

      // 3. 檢查是否已經存在同名標籤
      const allTags = await tagStorage.getAllTags();
      let tag = allTags.find(t => t.name.toLowerCase() === personName.toLowerCase());

      // 4. 如果不存在，創建新標籤
      if (!tag) {
        tag = await createTagMutation.mutateAsync({ name: personName });
      }

      // 5. 批次添加標籤
      await batchAddTagMutation.mutateAsync({
        photoIds: Array.from(selectedPhotoIds),
        tagId: tag.id
      });

      alert(`成功！已將 ${selectedPhotoIds.size} 張照片加入到「${personName}」並添加標籤`);

      // 重置狀態
      setExpandedMatchId(null);
      window.location.reload();
    } catch (error) {
      console.error('Failed to add match with tags:', error);
      alert(`操作失敗：${error instanceof Error ? error.message : '未知錯誤'}`);
    }
  };

  // 從照片建立人物的處理函數
  const handleSelectPhoto = async (photo: PhotoRecord) => {
    console.log('[PeopleManagement] handleSelectPhoto called with photo:', photo.id);
    setSelectedPhoto(photo);
    setDetectedFaces([]);
    setSavedFaces([]); // 重置已保存的臉部
    setSelectedFaceIndex(null);
    setPersonName('');
    setActionType('new');
    setSelectedPersonId('');
    setIsDetecting(true);

    try {
      console.log('[PeopleManagement] Initializing face recognition service...');
      await faceRecognitionService.initialize();
      console.log('[PeopleManagement] Detecting faces for photo:', photo.id);
      // 使用 faceRecognitionService，會自動提取特徵向量
      const result = await faceRecognitionService.detectFacesFromBlob(photo.file, photo.id);
      console.log('[PeopleManagement] Detection result:', result);
      setDetectedFaces(result.faces);

      if (result.faces.length === 0) {
        console.warn('[PeopleManagement] No faces detected');
        alert('未在此照片中偵測到人臉');
      } else {
        console.log(`[PeopleManagement] Detected ${result.faces.length} face(s)`);
        
        // 立即儲存所有檢測到的臉（含 descriptor 和 thumbnail）
        console.log('[PeopleManagement] Saving detected faces with descriptors and thumbnails...');
        const saved: PhotoFace[] = [];
        
        for (let i = 0; i < result.faces.length; i++) {
          const face = result.faces[i];
          const descriptor = result.descriptors?.[i];
          
          // 裁切臉部縮圖
          const thumbnail = await faceStorage.extractFaceThumbnail(photo.file, face.box);
          
          // 儲存到資料庫
          const savedFace = await faceStorage.saveFace({
            photoId: photo.id,
            detectedFace: face,
            descriptor: descriptor,
            thumbnail: thumbnail,
            confidence: face.probability,
          });
          
          saved.push(savedFace);
          
          console.log(`[PeopleManagement] Saved face ${i + 1}/${result.faces.length}:`, {
            faceId: savedFace.id,
            hasDescriptor: !!savedFace.descriptor,
            descriptorLength: savedFace.descriptor?.length,
            hasThumbnail: !!savedFace.thumbnail,
            thumbnailSize: savedFace.thumbnail?.size,
          });
        }
        
        // 儲存到 state 供 UI 使用
        setSavedFaces(saved);
      }
    } catch (error) {
      console.error('[PeopleManagement] Face detection failed:', error);
      alert('人臉偵測失敗');
    } finally {
      setIsDetecting(false);
    }
  };

  const handleUploadPhoto = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    console.log('[PeopleManagement] handleUploadPhoto called, files:', files?.length);
    if (!files || files.length === 0) return;

    const file = files[0];
    console.log('[PeopleManagement] Selected file:', file.name, file.type);

    // 只接受圖片
    if (!file.type.startsWith('image/')) {
      alert('請選擇圖片檔案');
      return;
    }

    setIsUploading(true);

    try {
      console.log('[PeopleManagement] Uploading photo...');
      const result = await uploadPhotos([file]);
      console.log('[PeopleManagement] Upload result:', result);

      if (result.uploaded.length > 0) {
        // 新上傳的照片
        const uploadedPhoto = result.uploaded[0];
        console.log('[PeopleManagement] Photo uploaded successfully:', uploadedPhoto.id);
        await handleSelectPhoto(uploadedPhoto);
      } else if (result.duplicates > 0 && result.duplicateFiles && result.duplicateFiles.length > 0) {
        // 重複的照片，使用已存在的照片
        const duplicateInfo = result.duplicateFiles[0];
        console.log('[PeopleManagement] Photo already exists, using existing photo:', duplicateInfo.existingId);

        // 從 photoStorage 取得已存在的照片
        const { photoStorage } = await import('@/modules/storage/indexeddb/photoStorage');
        await photoStorage.initialize();
        const existingPhoto = await photoStorage.getPhoto(duplicateInfo.existingId);

        if (existingPhoto) {
          console.log('[PeopleManagement] Found existing photo, proceeding with face detection');
          await handleSelectPhoto(existingPhoto);
        } else {
          console.error('[PeopleManagement] Existing photo not found:', duplicateInfo.existingId);
          alert('找不到已存在的照片');
        }
      } else if (result.failed > 0) {
        console.error('[PeopleManagement] Upload failed');
        alert('上傳失敗');
      }
    } catch (error) {
      console.error('[PeopleManagement] Upload error:', error);
      alert('上傳失敗');
    } finally {
      setIsUploading(false);
      // 清除 input 的值，允許重複選擇同一個檔案
      event.target.value = '';
    }
  };

  const handleCreatePersonFromPhoto = async () => {
    if (!personName.trim()) {
      alert('請輸入人物名稱');
      return;
    }

    if (selectedFaceIndex === null || !selectedPhoto || !detectedFaces[selectedFaceIndex]) {
      alert('請先選擇一張人臉');
      return;
    }

    try {
      await faceStorage.initialize();

      console.log('[CreatePerson] Starting person creation from photo:', selectedPhoto.id);
      console.log('[CreatePerson] Selected face index:', selectedFaceIndex);

      // 取得已經儲存的人臉（在 handleSelectPhoto 時已儲存）
      const allFaces = await faceStorage.getFacesByPhotoId(selectedPhoto.id);
      console.log('[CreatePerson] Found saved faces for photo:', allFaces.length);
      
      // 找到對應索引的臉部
      const selectedFace = allFaces[selectedFaceIndex];
      
      if (!selectedFace) {
        console.error('[CreatePerson] Selected face not found in saved faces');
        alert('找不到選中的人臉，請重新選擇');
        return;
      }

      console.log('[CreatePerson] Using saved face:', {
        faceId: selectedFace.id,
        hasDescriptor: !!selectedFace.descriptor,
        hasThumbnail: !!selectedFace.thumbnail,
      });

      // 建立人物
      console.log('[CreatePerson] Creating person with name:', personName.trim(), 'and faceIds:', [selectedFace.id]);
      const createdPerson = await createPersonMutation.mutateAsync({
        name: personName.trim(),
        faceIds: [selectedFace.id],
      });
      console.log('[CreatePerson] Person created:', createdPerson);

      // 重置狀態
      setSelectedPhoto(null);
      setDetectedFaces([]);
      setSavedFaces([]);
      setSelectedFaceIndex(null);
      setPersonName('');

      // 顯示人物詳情
      setViewingPerson(createdPerson);
      setActiveTab('people');
    } catch (error) {
      console.error('Failed to create person from photo:', error);
      alert('建立人物失敗');
    }
  };

  const handleAddFaceToExistingPerson = async () => {
    if (!selectedPersonId) {
      alert('請選擇一個人物');
      return;
    }

    if (selectedFaceIndex === null || !selectedPhoto || !detectedFaces[selectedFaceIndex]) {
      alert('請先選擇一張人臉');
      return;
    }

    try {
      await faceStorage.initialize();

      console.log('[AddFace] Adding face to existing person:', selectedPersonId);
      console.log('[AddFace] Selected face index:', selectedFaceIndex);

      // 取得已經儲存的人臉
      const allFaces = await faceStorage.getFacesByPhotoId(selectedPhoto.id);
      const selectedFace = allFaces[selectedFaceIndex];

      if (!selectedFace) {
        console.error('[AddFace] Selected face not found in saved faces');
        alert('找不到選中的人臉，請重新選擇');
        return;
      }

      // 將臉部加入人物
      await faceStorage.addFaceToPerson(selectedPersonId, selectedFace.id);
      console.log('[AddFace] Face added successfully');

      // 刷新 people query 以更新人物列表
      peopleQuery.refetch();

      alert('成功將人臉加入人物');

      // 重置狀態
      setSelectedPhoto(null);
      setDetectedFaces([]);
      setSavedFaces([]);
      setSelectedFaceIndex(null);
      setActionType('new');
      setSelectedPersonId('');
    } catch (error) {
      console.error('Failed to add face to person:', error);
      alert('加入人臉失敗');
    }
  };

  /**
   * 處理為現有人物上傳照片
   * 會自動進行臉部檢測並加入到該人物
   */
  const handleUploadForPerson = async (personId: string, files: File[]) => {
    if (files.length === 0) return;

    try {
      await faceStorage.initialize();
      const { photoStorage } = await import('@/modules/storage/indexeddb/photoStorage');
      await photoStorage.initialize();

      const person = await faceStorage.getPerson(personId);
      if (!person) {
        alert('找不到該人物');
        return;
      }

      let totalFacesAdded = 0;
      let processedCount = 0;

      for (const file of files) {
        try {
          // 生成唯一的照片 ID
          const photoId = `person-upload-${personId}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

          // 檢測照片中的人臉
          const result = await faceRecognitionService.detectFacesFromBlob(file, photoId);

          if (result.faces.length === 0) {
            console.warn(`照片 ${file.name} 未檢測到人臉`);
            processedCount++;
            continue;
          }

          // 保存完整照片到 photoStorage
          const thumbnailBlob = await createThumbnail(file);
          await photoStorage.addPhoto({
            id: photoId,
            file: file,
            thumbnail: thumbnailBlob,
            fileName: file.name,
            fileSize: file.size,
            mimeType: file.type,
            width: 0, // 會在 addPhoto 內部更新
            height: 0, // 會在 addPhoto 內部更新
            uploadedAt: Date.now(),
            tags: [],
            isFavorite: false,
          });
          console.log(`[Upload] Saved photo ${photoId} to photoStorage`);

          // 為每個檢測到的臉部生成縮圖並儲存
          for (let i = 0; i < result.faces.length; i++) {
            const detectedFace = result.faces[i];
            const descriptor = result.descriptors?.[i];

            if (!descriptor) {
              console.warn(`臉部 ${i} 沒有特徵向量`);
              continue;
            }

            // 裁切臉部縮圖
            let thumbnail: Blob | undefined;
            try {
              thumbnail = await faceStorage.extractFaceThumbnail(file, detectedFace.box);
            } catch (error) {
              console.warn(`Failed to extract thumbnail for face ${i}:`, error);
            }

            // 儲存臉部記錄，關聯到照片 ID
            const savedFaces = await faceStorage.saveFaces([{
              photoId: photoId,
              detectedFace: detectedFace,
              descriptor: descriptor,
              thumbnail: thumbnail,
              confidence: detectedFace.probability,
              personId: undefined,
            }]);

            // 將臉部加入到人物
            if (savedFaces.length > 0) {
              await faceStorage.addFaceToPerson(personId, savedFaces[0].id);
              totalFacesAdded++;
            }
          }

          processedCount++;
        } catch (error) {
          console.error(`處理照片 ${file.name} 失敗:`, error);
        }
      }

      // 重新整理資料
      peopleQuery.refetch();

      alert(`成功處理 ${processedCount}/${files.length} 張照片，新增 ${totalFacesAdded} 個臉部特徵到「${person.name}」`);
    } catch (error) {
      console.error('Failed to upload photos for person:', error);
      alert('上傳照片失敗');
    }
  };

  // 輔助函數：創建照片縮圖
  const createThumbnail = async (file: Blob): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);

      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxSize = 400;
        let width = img.width;
        let height = img.height;

        if (width > height && width > maxSize) {
          height = (height * maxSize) / width;
          width = maxSize;
        } else if (height > maxSize) {
          width = (width * maxSize) / height;
          height = maxSize;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          reject(new Error('Failed to get canvas context'));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(url);
            if (blob) {
              resolve(blob);
            } else {
              reject(new Error('Failed to create thumbnail'));
            }
          },
          'image/jpeg',
          0.8
        );
      };

      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Failed to load image'));
      };

      img.src = url;
    });
  };

  return (
    <div style={{ padding: '20px', maxWidth: '1400px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ marginBottom: '30px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '10px' }}>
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
          <button
            onClick={() => navigate('/gallery')}
            style={{
              padding: '8px 16px',
              backgroundColor: '#3b82f6',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: '500',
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

      {/* Emergency Cleanup Alert */}
      {unidentifiedFaces.length > 0 && (
        <div style={{
          padding: '15px 20px',
          backgroundColor: '#fef3c7',
          border: '2px solid #f59e0b',
          borderRadius: '8px',
          marginBottom: '20px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <div>
            <div style={{ fontWeight: 'bold', color: '#92400e', marginBottom: '5px' }}>
              ⚠️ 發現 {unidentifiedFaces.length} 個未識別的臉部
            </div>
            <div style={{ fontSize: '14px', color: '#78350f' }}>
              這些可能是已刪除照片殘留的孤立資料。如果您已清空所有照片，請點擊右側按鈕清理。
            </div>
          </div>
          <button
            onClick={async () => {
              console.log('[PeopleManagementPage] Cleanup button clicked');
              if (!confirm(`確定要刪除所有未識別的臉部記錄嗎？這會刪除 ${unidentifiedFaces.length} 個未識別的臉部資料。`)) {
                console.log('[PeopleManagementPage] Cleanup cancelled by user');
                return;
              }
              try {
                console.log('[PeopleManagementPage] Starting cleanup process...');
                await faceStorage.initialize();

                // 直接刪除所有未識別的臉部
                let deletedCount = 0;
                for (const face of unidentifiedFaces) {
                  await faceStorage.deleteFace(face.id);
                  deletedCount++;
                  console.log(`[PeopleManagementPage] Deleted unidentified face ${face.id}`);
                }

                console.log(`[PeopleManagementPage] Cleanup completed, deleted ${deletedCount} faces`);
                alert(`已刪除 ${deletedCount} 個未識別的臉部記錄`);
                window.location.reload();
              } catch (error) {
                console.error('[PeopleManagementPage] Failed to cleanup:', error);
                alert('清理失敗');
              }
            }}
            style={{
              padding: '10px 20px',
              backgroundColor: '#f59e0b',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              fontWeight: 'bold',
              whiteSpace: 'nowrap',
            }}
          >
            🧹 立即清理
          </button>
        </div>
      )}

      {/* Tabs */}
      <div style={{ borderBottom: '2px solid #e5e7eb', marginBottom: '20px' }}>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            onClick={() => setActiveTab('create')}
            style={{
              padding: '10px 20px',
              backgroundColor: activeTab === 'create' ? '#3b82f6' : 'transparent',
              color: activeTab === 'create' ? 'white' : '#64748b',
              border: 'none',
              borderRadius: '8px 8px 0 0',
              cursor: 'pointer',
              fontWeight: activeTab === 'create' ? 'bold' : 'normal',
            }}
          >
            📸 從照片建立
          </button>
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
          <button
            onClick={handleAnalyzeSimilarPhotos}
            style={{
              padding: '10px 20px',
              backgroundColor: activeTab === 'similar' ? '#10b981' : 'transparent',
              color: activeTab === 'similar' ? 'white' : '#64748b',
              border: 'none',
              borderRadius: '8px 8px 0 0',
              cursor: isAnalyzingSimilarity ? 'not-allowed' : 'pointer',
              fontWeight: activeTab === 'similar' ? 'bold' : 'normal',
              opacity: isAnalyzingSimilarity ? 0.6 : 1,
            }}
            disabled={isAnalyzingSimilarity}
          >
            {isAnalyzingSimilarity
              ? `🔍 分析中 ${similarityProgress.current}/${similarityProgress.total}`
              : `🔍 相似照片分析 ${similarPhotoGroups.length > 0 ? `(${similarPhotoGroups.length})` : ''}`
            }
          </button>
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === 'create' && (
        <div>
          {!selectedPhoto ? (
            <div>
              <div style={{ marginBottom: '30px', padding: '20px', backgroundColor: '#eff6ff', borderRadius: '8px', border: '1px solid #bfdbfe' }}>
                <h3 style={{ fontSize: '16px', fontWeight: 'bold', marginBottom: '10px', color: '#1e40af' }}>
                  步驟說明
                </h3>
                <ol style={{ marginLeft: '20px', color: '#64748b', fontSize: '14px', lineHeight: '1.8' }}>
                  <li>上傳一張包含人臉的照片</li>
                  <li>系統會自動偵測照片中的所有人臉</li>
                  <li>點選您想要建立的人臉</li>
                  <li>輸入人物名稱（例如：爸爸、媽媽、小明）</li>
                  <li>完成後，系統會記住這個人的臉部特徵，之後上傳的照片會自動識別</li>
                </ol>
              </div>

              <div style={{ textAlign: 'center', padding: '60px 20px' }}>
                <div style={{ fontSize: '64px', marginBottom: '20px' }}>📸</div>
                <h3 style={{ fontSize: '20px', fontWeight: 'bold', marginBottom: '10px', color: '#374151' }}>
                  上傳照片以建立人物
                </h3>
                <p style={{ color: '#64748b', fontSize: '14px', marginBottom: '30px' }}>
                  選擇一張包含清晰人臉的照片
                </p>

                <label
                  style={{
                    display: 'inline-block',
                    padding: '14px 32px',
                    backgroundColor: isUploading ? '#9ca3af' : '#3b82f6',
                    color: 'white',
                    borderRadius: '8px',
                    cursor: isUploading ? 'not-allowed' : 'pointer',
                    fontSize: '16px',
                    fontWeight: 'bold',
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={(e) => {
                    if (!isUploading) {
                      e.currentTarget.style.backgroundColor = '#2563eb';
                      e.currentTarget.style.transform = 'scale(1.05)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isUploading) {
                      e.currentTarget.style.backgroundColor = '#3b82f6';
                      e.currentTarget.style.transform = 'scale(1)';
                    }
                  }}
                >
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleUploadPhoto}
                    disabled={isUploading}
                    style={{ display: 'none' }}
                  />
                  {isUploading ? '上傳中...' : '📤 選擇照片'}
                </label>

                <p style={{ marginTop: '20px', color: '#9ca3af', fontSize: '13px' }}>
                  支援 JPG、PNG、WebP 等圖片格式
                </p>
              </div>
            </div>
          ) : (
            <div>
              <button
                onClick={() => {
                  setSelectedPhoto(null);
                  setDetectedFaces([]);
                  setSavedFaces([]);
                  setSelectedFaceIndex(null);
                  setPersonName('');
                  setActionType('new');
                  setSelectedPersonId('');
                }}
                style={{
                  marginBottom: '20px',
                  padding: '8px 16px',
                  backgroundColor: '#f3f4f6',
                  border: '1px solid #e5e7eb',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontSize: '14px',
                }}
              >
                ← 重新選擇照片
              </button>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                {/* 左側：照片預覽 */}
                <div>
                  <h3 style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '15px' }}>
                    選中的照片
                  </h3>
                  <div style={{ position: 'relative', border: '2px solid #e5e7eb', borderRadius: '8px', overflow: 'hidden' }}>
                    <img
                      src={URL.createObjectURL(selectedPhoto.thumbnail)}
                      alt={selectedPhoto.fileName}
                      style={{
                        width: '100%',
                        display: 'block',
                      }}
                    />
                    {isDetecting && (
                      <div style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        backgroundColor: 'rgba(0,0,0,0.7)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'white',
                        fontSize: '16px',
                      }}>
                        偵測人臉中...
                      </div>
                    )}
                  </div>
                </div>

                {/* 右側：偵測到的人臉 */}
                <div>
                  <h3 style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '15px' }}>
                    偵測到的人臉 ({detectedFaces.length})
                  </h3>

                  {detectedFaces.length === 0 && !isDetecting && (
                    <div style={{ textAlign: 'center', padding: '40px 20px', color: '#9ca3af' }}>
                      <div style={{ fontSize: '48px', marginBottom: '10px' }}>😕</div>
                      <p>未偵測到人臉</p>
                      <p style={{ fontSize: '14px', marginTop: '10px' }}>
                        請選擇另一張包含清晰人臉的照片
                      </p>
                    </div>
                  )}

                  {detectedFaces.length > 0 && (
                    <div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px', marginBottom: '20px' }}>
                        {detectedFaces.map((face, index) => {
                          const savedFace = savedFaces[index];
                          const thumbnailUrl = savedFace?.thumbnail ? URL.createObjectURL(savedFace.thumbnail) : null;
                          
                          return (
                            <div
                              key={index}
                              onClick={() => setSelectedFaceIndex(index)}
                              style={{
                                padding: '10px',
                                border: selectedFaceIndex === index ? '3px solid #3b82f6' : '2px solid #e5e7eb',
                                borderRadius: '8px',
                                cursor: 'pointer',
                                backgroundColor: selectedFaceIndex === index ? '#eff6ff' : 'white',
                                textAlign: 'center',
                              }}
                            >
                              <div style={{
                                width: '80px',
                                height: '80px',
                                backgroundColor: '#f3f4f6',
                                borderRadius: '50%',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                margin: '0 auto 8px',
                                fontSize: '36px',
                                overflow: 'hidden',
                              }}>
                                {thumbnailUrl ? (
                                  <img 
                                    src={thumbnailUrl} 
                                    alt={`Face ${index + 1}`}
                                    style={{
                                      width: '100%',
                                      height: '100%',
                                      objectFit: 'cover',
                                    }}
                                  />
                                ) : (
                                  '👤'
                                )}
                              </div>
                              <div style={{ fontSize: '12px', color: '#64748b' }}>
                                人臉 {index + 1}
                              </div>
                              <div style={{ fontSize: '11px', color: '#9ca3af', marginTop: '4px' }}>
                                信心度: {(face.probability * 100).toFixed(0)}%
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {selectedFaceIndex !== null && (
                        <div style={{ padding: '15px', backgroundColor: '#f9fafb', borderRadius: '8px' }}>
                          {/* 選擇操作類型 */}
                          <div style={{ marginBottom: '15px' }}>
                            <label style={{ display: 'block', fontSize: '14px', fontWeight: 'bold', marginBottom: '8px', color: '#374151' }}>
                              選擇操作
                            </label>
                            <div style={{ display: 'flex', gap: '10px' }}>
                              <button
                                onClick={() => {
                                  setActionType('new');
                                  setSelectedPersonId('');
                                }}
                                style={{
                                  flex: 1,
                                  padding: '10px',
                                  backgroundColor: actionType === 'new' ? '#3b82f6' : '#f3f4f6',
                                  color: actionType === 'new' ? 'white' : '#6b7280',
                                  border: actionType === 'new' ? '2px solid #3b82f6' : '2px solid #e5e7eb',
                                  borderRadius: '6px',
                                  cursor: 'pointer',
                                  fontSize: '14px',
                                  fontWeight: '600',
                                }}
                              >
                                建立新人物
                              </button>
                              <button
                                onClick={() => {
                                  setActionType('existing');
                                  setPersonName('');
                                }}
                                style={{
                                  flex: 1,
                                  padding: '10px',
                                  backgroundColor: actionType === 'existing' ? '#3b82f6' : '#f3f4f6',
                                  color: actionType === 'existing' ? 'white' : '#6b7280',
                                  border: actionType === 'existing' ? '2px solid #3b82f6' : '2px solid #e5e7eb',
                                  borderRadius: '6px',
                                  cursor: 'pointer',
                                  fontSize: '14px',
                                  fontWeight: '600',
                                }}
                              >
                                加入現有人物
                              </button>
                            </div>
                          </div>

                          {/* 建立新人物 */}
                          {actionType === 'new' && (
                            <>
                              <label style={{ display: 'block', fontSize: '14px', fontWeight: 'bold', marginBottom: '8px', color: '#374151' }}>
                                人物名稱
                              </label>
                              <input
                                type="text"
                                value={personName}
                                onChange={(e) => setPersonName(e.target.value)}
                                placeholder="例如：爸爸、媽媽、小明"
                                style={{
                                  width: '100%',
                                  padding: '10px',
                                  border: '1px solid #d1d5db',
                                  borderRadius: '6px',
                                  marginBottom: '10px',
                                  fontSize: '14px',
                                }}
                              />
                              <button
                                onClick={handleCreatePersonFromPhoto}
                                disabled={!personName.trim() || createPersonMutation.isPending}
                                style={{
                                  width: '100%',
                                  padding: '12px',
                                  backgroundColor: personName.trim() ? '#10b981' : '#d1d5db',
                                  color: 'white',
                                  border: 'none',
                                  borderRadius: '6px',
                                  cursor: personName.trim() && !createPersonMutation.isPending ? 'pointer' : 'not-allowed',
                                  fontSize: '14px',
                                  fontWeight: 'bold',
                                }}
                              >
                                {createPersonMutation.isPending ? '建立中...' : '✓ 建立人物'}
                              </button>
                            </>
                          )}

                          {/* 加入現有人物 */}
                          {actionType === 'existing' && (
                            <>
                              <label style={{ display: 'block', fontSize: '14px', fontWeight: 'bold', marginBottom: '8px', color: '#374151' }}>
                                選擇人物
                              </label>
                              <select
                                value={selectedPersonId}
                                onChange={(e) => setSelectedPersonId(e.target.value)}
                                style={{
                                  width: '100%',
                                  padding: '10px',
                                  border: '1px solid #d1d5db',
                                  borderRadius: '6px',
                                  marginBottom: '10px',
                                  fontSize: '14px',
                                  backgroundColor: 'white',
                                }}
                              >
                                <option value="">請選擇...</option>
                                {people.map(person => (
                                  <option key={person.id} value={person.id}>
                                    {person.name} ({person.faceIds.length} 張臉)
                                  </option>
                                ))}
                              </select>
                              <button
                                onClick={handleAddFaceToExistingPerson}
                                disabled={!selectedPersonId}
                                style={{
                                  width: '100%',
                                  padding: '12px',
                                  backgroundColor: selectedPersonId ? '#10b981' : '#d1d5db',
                                  color: 'white',
                                  border: 'none',
                                  borderRadius: '6px',
                                  cursor: selectedPersonId ? 'pointer' : 'not-allowed',
                                  fontSize: '14px',
                                  fontWeight: 'bold',
                                }}
                              >
                                ✓ 加入人物
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'people' && (
        <div>
          {viewingPerson ? (
            <PersonDetailView
              person={viewingPerson}
              onBack={() => setViewingPerson(null)}
              onUploadPhotos={handleUploadForPerson}
            />
          ) : people.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '60px 20px', color: '#9ca3af' }}>
              <div style={{ fontSize: '48px', marginBottom: '10px' }}>👤</div>
              <p>尚未建立任何人物</p>
              <p style={{ fontSize: '14px', marginTop: '10px' }}>
                請到「從照片建立」頁面建立人物
              </p>
            </div>
          ) : (
            <div>
              {/* Cleanup button */}
              <div style={{ marginBottom: '20px', display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  onClick={async () => {
                    if (!confirm('確定要清理所有孤立的臉部記錄嗎？這會移除指向已刪除照片的臉部記錄。')) {
                      return;
                    }
                    try {
                      await faceStorage.initialize();
                      const cleanedCount = await faceStorage.cleanupOrphanedFaces();
                      if (cleanedCount > 0) {
                        alert(`已清理 ${cleanedCount} 個孤立的臉部記錄`);
                        window.location.reload();
                      } else {
                        alert('沒有找到需要清理的孤立臉部記錄');
                      }
                    } catch (error) {
                      console.error('Failed to cleanup:', error);
                      alert('清理失敗');
                    }
                  }}
                  style={{
                    padding: '10px 20px',
                    backgroundColor: '#f59e0b',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    fontWeight: 'bold',
                  }}
                  title="清理所有指向已刪除照片的孤立臉部記錄"
                >
                  🧹 清理所有孤立數據
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '20px' }}>
                {people.map((person) => (
                  <PersonCard
                    key={person.id}
                    person={person}
                    onClick={() => setViewingPerson(person)}
                    onEdit={(person) => handleEditPersonName(person)}
                    onDelete={(person) => handleDeletePerson(person)}
                  />
                ))}
              </div>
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

          {/* Existing Person Matches Section */}
          {existingMatches.length > 0 && (
            <div style={{ marginBottom: '30px' }}>
              <h2 style={{ fontSize: '20px', fontWeight: 'bold', marginBottom: '15px', color: '#1f2937' }}>
                🔗 可加入現有人物的建議
              </h2>
              <p style={{ fontSize: '14px', color: '#64748b', marginBottom: '15px' }}>
                這些未識別的臉部與現有人物相似，建議加入到對應的人物中
              </p>
              <div style={{ display: 'grid', gap: '15px' }}>
                {existingMatches.map((match, index) => (
                  <div
                    key={index}
                    style={{
                      padding: '20px',
                      border: '2px solid #bfdbfe',
                      borderRadius: '12px',
                      backgroundColor: '#eff6ff',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '15px' }}>
                      <div>
                        <h3 style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '5px', color: '#1e40af' }}>
                          👤 {match.personName}
                        </h3>
                        <p style={{ fontSize: '14px', color: '#64748b' }}>
                          找到 {match.faceIds.length} 個相似的臉部，出現在 {match.photoCount} 張照片中
                        </p>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div
                          style={{
                            display: 'inline-block',
                            padding: '4px 12px',
                            backgroundColor: '#dcfce7',
                            color: '#166534',
                            borderRadius: '6px',
                            fontSize: '12px',
                            fontWeight: 'bold',
                          }}
                        >
                          相似度: {(match.avgSimilarity * 100).toFixed(0)}%
                        </div>
                      </div>
                    </div>

                    {/* Face Thumbnails Grid */}
                    <FaceGroup faceIds={match.faceIds} maxDisplay={6} />

                    {/* Expanded Photos Selection */}
                    {expandedMatchId === match.personId && matchPhotos.has(match.personId) && (
                      <div style={{ marginTop: '15px', padding: '15px', backgroundColor: '#f0f9ff', borderRadius: '8px' }}>
                        <h4 style={{ fontSize: '16px', fontWeight: 'bold', marginBottom: '10px', color: '#1e40af' }}>
                          選擇要添加標籤的照片
                        </h4>

                        {/* Info Message - Show if not all faces have photos */}
                        {matchPhotos.get(match.personId)?.length !== match.faceIds.length && (
                          <div style={{ marginBottom: '15px', padding: '10px', backgroundColor: '#fef3c7', borderLeft: '3px solid #f59e0b', borderRadius: '6px' }}>
                            <p style={{ fontSize: '13px', color: '#92400e', margin: 0 }}>
                              ℹ️ 找到 {matchPhotos.get(match.personId)?.length} 張照片（共 {match.faceIds.length} 個臉部記錄）
                              {match.faceIds.length - (matchPhotos.get(match.personId)?.length || 0) > 0 &&
                                `，${match.faceIds.length - (matchPhotos.get(match.personId)?.length || 0)} 張照片已被刪除`
                              }
                            </p>
                          </div>
                        )}

                        {/* Select All Checkbox */}
                        <div style={{ marginBottom: '15px', padding: '10px', backgroundColor: 'white', borderRadius: '6px' }}>
                          <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', fontSize: '14px', fontWeight: 'bold' }}>
                            <input
                              type="checkbox"
                              checked={selectedMatchPhotos.get(match.personId)?.size === matchPhotos.get(match.personId)?.length}
                              onChange={() => toggleSelectAllMatchPhotos(match.personId)}
                              style={{ width: '18px', height: '18px', marginRight: '8px', cursor: 'pointer' }}
                            />
                            {selectedMatchPhotos.get(match.personId)?.size === matchPhotos.get(match.personId)?.length ? '取消全選' : '全選'}
                            ({selectedMatchPhotos.get(match.personId)?.size || 0} / {matchPhotos.get(match.personId)?.length || 0})
                          </label>
                        </div>

                        {/* Photos Grid */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '10px', marginBottom: '15px' }}>
                          {matchPhotos.get(match.personId)?.map((photo) => {
                            const isSelected = selectedMatchPhotos.get(match.personId)?.has(photo.id) || false;
                            return (
                              <div
                                key={photo.id}
                                onClick={() => toggleMatchPhoto(match.personId, photo.id)}
                                style={{
                                  position: 'relative',
                                  paddingBottom: '100%',
                                  backgroundColor: '#f3f4f6',
                                  borderRadius: '6px',
                                  overflow: 'hidden',
                                  border: isSelected ? '3px solid #3b82f6' : '2px solid #e5e7eb',
                                  cursor: 'pointer',
                                  transition: 'all 0.2s',
                                }}
                              >
                                <img
                                  src={URL.createObjectURL(photo.thumbnail)}
                                  alt=""
                                  style={{
                                    position: 'absolute',
                                    top: 0,
                                    left: 0,
                                    width: '100%',
                                    height: '100%',
                                    objectFit: 'cover',
                                  }}
                                />
                                {/* Checkbox */}
                                <div style={{
                                  position: 'absolute',
                                  top: '6px',
                                  left: '6px',
                                  width: '20px',
                                  height: '20px',
                                  backgroundColor: isSelected ? '#3b82f6' : 'white',
                                  border: isSelected ? 'none' : '2px solid #9ca3af',
                                  borderRadius: '3px',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  color: 'white',
                                  fontWeight: 'bold',
                                  fontSize: '14px',
                                }}>
                                  {isSelected && '✓'}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Action Buttons */}
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <button
                            onClick={() => setExpandedMatchId(null)}
                            style={{
                              flex: 1,
                              padding: '8px',
                              backgroundColor: '#e5e7eb',
                              color: '#374151',
                              border: 'none',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              fontWeight: 'bold',
                              fontSize: '14px',
                            }}
                          >
                            取消
                          </button>
                          <button
                            onClick={() => handleAddMatchWithTags(match.personId, match.personName, match.faceIds)}
                            disabled={!selectedMatchPhotos.get(match.personId)?.size || addFacesToPersonMutation.isPending || batchAddTagMutation.isPending}
                            style={{
                              flex: 2,
                              padding: '8px',
                              backgroundColor: selectedMatchPhotos.get(match.personId)?.size ? '#10b981' : '#9ca3af',
                              color: 'white',
                              border: 'none',
                              borderRadius: '6px',
                              cursor: selectedMatchPhotos.get(match.personId)?.size && !addFacesToPersonMutation.isPending && !batchAddTagMutation.isPending ? 'pointer' : 'not-allowed',
                              fontWeight: 'bold',
                              fontSize: '14px',
                            }}
                          >
                            {addFacesToPersonMutation.isPending || batchAddTagMutation.isPending
                              ? '處理中...'
                              : `✓ 確認加入並添加標籤 (${selectedMatchPhotos.get(match.personId)?.size || 0})`}
                          </button>
                        </div>
                      </div>
                    )}

                    <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
                      <button
                        onClick={() => handleExpandMatch(match.personId, match.faceIds)}
                        style={{
                          flex: 1,
                          padding: '10px',
                          backgroundColor: expandedMatchId === match.personId ? '#e5e7eb' : '#f3f4f6',
                          color: '#374151',
                          border: '1px solid #d1d5db',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          fontWeight: 'bold',
                          fontSize: '14px',
                        }}
                      >
                        {expandedMatchId === match.personId ? '▲ 收起' : '▼ 展開照片選擇'}
                      </button>
                      <button
                        onClick={() => handleAddToExistingPerson(match.personId, match.personName, match.faceIds)}
                        disabled={addFacesToPersonMutation.isPending}
                        style={{
                          flex: 1,
                          padding: '10px',
                          backgroundColor: '#3b82f6',
                          color: 'white',
                          border: 'none',
                          borderRadius: '6px',
                          cursor: addFacesToPersonMutation.isPending ? 'not-allowed' : 'pointer',
                          opacity: addFacesToPersonMutation.isPending ? 0.6 : 1,
                          fontWeight: 'bold',
                          fontSize: '14px',
                        }}
                      >
                        {addFacesToPersonMutation.isPending ? '加入中...' : `快速加入`}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* New Person Suggestions Section */}
          {suggestionsQuery.isLoading || existingMatchesQuery.isLoading ? (
            <div style={{ textAlign: 'center', padding: '40px', color: '#9ca3af' }}>
              載入分組建議中...
            </div>
          ) : suggestions.length === 0 && existingMatches.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '60px 20px', color: '#9ca3af' }}>
              <div style={{ fontSize: '48px', marginBottom: '10px' }}>✨</div>
              <p>沒有分組建議</p>
              <p style={{ fontSize: '14px', marginTop: '10px' }}>
                需要至少 3 張相似的未識別人臉才能產生分組建議
              </p>
            </div>
          ) : suggestions.length > 0 ? (
            <div>
              <h2 style={{ fontSize: '20px', fontWeight: 'bold', marginBottom: '15px', color: '#1f2937' }}>
                ✨ 建立新人物的建議
              </h2>
              <p style={{ fontSize: '14px', color: '#64748b', marginBottom: '15px' }}>
                這些臉部與現有人物不相似，建議建立新的人物
              </p>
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

                    {/* Face Thumbnails Grid */}
                    <FaceGroup faceIds={suggestion.faceIds} maxDisplay={6} />

                    <div style={{ marginTop: '15px', fontSize: '14px', color: '#64748b' }}>
                      包含 {suggestion.faceIds.length} 個人臉，出現在 {suggestion.photoCount} 張照片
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
            </div>
          ) : null}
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
                這些人臉尚未分配到任何人物。點擊臉部可以將它加入到現有人物。
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '15px' }}>
                {unidentifiedFaces.map((face) => (
                  <UnidentifiedFaceCard key={face.id} face={face} people={people} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Similar Photos Tab */}
      {activeTab === 'similar' && (
        <div>
          {/* Similarity Threshold Control */}
          <div style={{
            marginBottom: '20px',
            padding: '15px',
            backgroundColor: '#f8fafc',
            borderRadius: '8px',
            border: '1px solid #e2e8f0'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
              <label style={{ fontSize: '14px', fontWeight: '500', color: '#475569', minWidth: '120px' }}>
                相似度閾值：
              </label>
              <input
                type="range"
                min="60"
                max="95"
                step="5"
                value={similarityThreshold}
                onChange={(e) => setSimilarityThreshold(Number(e.target.value))}
                style={{ flex: 1, cursor: 'pointer' }}
              />
              <span style={{
                fontSize: '16px',
                fontWeight: 'bold',
                color: '#10b981',
                minWidth: '60px',
                textAlign: 'center'
              }}>
                {similarityThreshold}%
              </span>
            </div>
            <p style={{ margin: '8px 0 0 0', fontSize: '12px', color: '#64748b' }}>
              設定越高，只會顯示非常相似的照片。建議：80-85%
            </p>
          </div>

          {similarPhotoGroups.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '60px 20px', color: '#9ca3af' }}>
              <div style={{ fontSize: '48px', marginBottom: '10px' }}>🔍</div>
              <p>點擊上方按鈕開始分析相似照片</p>
              <p style={{ fontSize: '14px', marginTop: '10px' }}>系統會分析照片的人物數量、臉部相似度和顏色相似度</p>
              <p style={{ fontSize: '12px', marginTop: '5px', color: '#cbd5e1' }}>
                每組最多顯示 10 張相似照片，使用嚴格聚類避免誤判
              </p>
            </div>
          ) : (
            <div>
              {/* Header with actions */}
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '20px',
                padding: '15px',
                backgroundColor: '#f0fdf4',
                borderRadius: '8px',
                border: '1px solid #bbf7d0'
              }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 'bold', color: '#15803d' }}>
                    發現 {similarPhotoGroups.length} 組相似照片
                  </h3>
                  <p style={{ margin: '5px 0 0 0', fontSize: '14px', color: '#16a34a' }}>
                    已選擇 {selectedSimilarPhotos.size} 張照片待刪除
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '10px' }}>
                  <button
                    onClick={handleDeleteSimilarPhotos}
                    disabled={selectedSimilarPhotos.size === 0}
                    style={{
                      padding: '8px 16px',
                      backgroundColor: selectedSimilarPhotos.size > 0 ? '#dc2626' : '#9ca3af',
                      color: 'white',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: selectedSimilarPhotos.size > 0 ? 'pointer' : 'not-allowed',
                      fontSize: '14px',
                      fontWeight: '500',
                    }}
                  >
                    刪除選定 ({selectedSimilarPhotos.size})
                  </button>
                  <button
                    onClick={handleAnalyzeSimilarPhotos}
                    style={{
                      padding: '8px 16px',
                      backgroundColor: '#10b981',
                      color: 'white',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      fontSize: '14px',
                      fontWeight: '500',
                    }}
                  >
                    重新分析
                  </button>
                </div>
              </div>

              {/* Similar photo groups */}
              {similarPhotoGroups.map((group, index) => (
                <div
                  key={group.id}
                  style={{
                    marginBottom: '20px',
                    padding: '20px',
                    backgroundColor: '#ffffff',
                    border: '1px solid #e5e7eb',
                    borderRadius: '12px',
                  }}
                >
                  {/* Group header */}
                  <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '15px',
                  }}>
                    <div>
                      <h4 style={{ margin: 0, fontSize: '15px', fontWeight: '600', color: '#111827' }}>
                        群組 {index + 1} - {group.photos.length} 張照片
                      </h4>
                      <p style={{ margin: '5px 0 0 0', fontSize: '13px', color: '#6b7280' }}>
                        相似度: {group.similarity.toFixed(0)}% | {group.reason}
                      </p>
                    </div>
                    <button
                      onClick={() => handleSelectRecommendedDeletions(group)}
                      style={{
                        padding: '6px 12px',
                        backgroundColor: '#3b82f6',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontSize: '12px',
                        fontWeight: '500',
                      }}
                    >
                      選擇建議刪除項 ({group.recommendDelete.length})
                    </button>
                  </div>

                  {/* Photos grid */}
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
                    gap: '15px',
                  }}>
                    {group.photos.map((photo) => {
                      const isRecommendKeep = photo.id === group.recommendKeep.id;
                      const isSelected = selectedSimilarPhotos.has(photo.id);

                      return (
                        <div
                          key={photo.id}
                          style={{
                            position: 'relative',
                            border: isRecommendKeep
                              ? '3px solid #10b981'
                              : isSelected
                              ? '3px solid #dc2626'
                              : '2px solid #e5e7eb',
                            borderRadius: '8px',
                            overflow: 'hidden',
                            backgroundColor: '#ffffff',
                          }}
                        >
                          <img
                            src={URL.createObjectURL(photo.file)}
                            alt={photo.fileName}
                            style={{
                              width: '100%',
                              height: '180px',
                              objectFit: 'cover',
                              display: 'block',
                            }}
                          />
                          <div style={{
                            padding: '10px',
                            fontSize: '11px',
                            backgroundColor: isRecommendKeep ? '#d1fae5' : '#ffffff',
                          }}>
                            <div style={{
                              fontWeight: '600',
                              marginBottom: '4px',
                              color: isRecommendKeep ? '#065f46' : '#111827',
                            }}>
                              {isRecommendKeep ? '✓ 建議保留' : '可刪除'}
                            </div>
                            <div style={{ color: '#6b7280', fontSize: '10px' }}>
                              {(photo.fileSize / 1024).toFixed(1)} KB
                            </div>
                            <div style={{ color: '#6b7280', fontSize: '10px' }}>
                              {new Date(photo.uploadedAt).toLocaleDateString('zh-TW')}
                            </div>
                          </div>
                          {!isRecommendKeep && (
                            <div
                              style={{
                                position: 'absolute',
                                top: '8px',
                                right: '8px',
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => handleToggleSimilarPhoto(photo.id)}
                                style={{
                                  width: '20px',
                                  height: '20px',
                                  cursor: 'pointer',
                                }}
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// Blob Image Component - 將 Blob 轉換為 Data URL 顯示
const BlobImage: React.FC<{
  blob: Blob;
  alt: string;
  style?: React.CSSProperties;
  className?: string;
  onClick?: () => void;
}> = ({ blob, alt, style, className, onClick }) => {
  const [dataUrl, setDataUrl] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    console.log(`[BlobImage] Converting blob to data URL, size: ${blob.size}, type: ${blob.type}`);

    const reader = new FileReader();

    reader.onloadend = () => {
      const result = reader.result as string;
      console.log(`[BlobImage] Conversion complete, data URL length: ${result.length}`);
      setDataUrl(result);
    };

    reader.onerror = () => {
      console.error(`[BlobImage] Failed to read blob:`, reader.error);
      setError('讀取失敗');
    };

    reader.readAsDataURL(blob);
  }, [blob]);

  if (error) {
    return (
      <div style={{ ...style, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fee', color: '#c00' }}>
        {error}
      </div>
    );
  }

  if (!dataUrl) {
    return (
      <div style={{ ...style, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f3f4f6', fontSize: '12px', color: '#999' }}>
        載入中...
      </div>
    );
  }

  return <img src={dataUrl} alt={alt} style={style} className={className} onClick={onClick} />;
};

// Person Card Component
const PersonCard: React.FC<{
  person: any;
  onClick?: () => void;
  onEdit?: (person: any) => void;
  onDelete?: (person: any) => void;
}> = ({ person, onClick, onEdit, onDelete }) => {
  const [thumbnailDataUrl, setThumbnailDataUrl] = React.useState<string | null>(null);
  const [thumbnailCount, setThumbnailCount] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isHovering, setIsHovering] = React.useState(false);

  React.useEffect(() => {
    const loadAvatarThumbnail = async () => {
      setIsLoading(true);
      try {
        // 直接從 faceStorage 載入第一張臉部縮圖（128x128，速度更快）
        if (person.faceIds && person.faceIds.length > 0) {
          console.log(`[PersonCard] Loading thumbnails for person "${person.name}" (${person.id}), faceIds:`, person.faceIds.length);
          await faceStorage.initialize();
          const faces = await faceStorage.getPersonFaces(person.id);
          console.log(`[PersonCard] Got ${faces.length} faces for person "${person.name}"`);

          // 計算有縮圖的臉部數量
          const facesWithThumbnails = faces.filter(f => f.thumbnail);
          console.log(`[PersonCard] ${facesWithThumbnails.length} faces have thumbnails`);
          setThumbnailCount(facesWithThumbnails.length);

          // 找到第一張有縮圖的臉部
          const faceWithThumbnail = facesWithThumbnails[0];
          if (faceWithThumbnail && faceWithThumbnail.thumbnail) {
            console.log(`[PersonCard] Using thumbnail from face ${faceWithThumbnail.id}, blob size:`, faceWithThumbnail.thumbnail.size);

            // 將 Blob 轉換為 Data URL（不需要管理 URL 生命週期）
            const reader = new FileReader();
            reader.onloadend = () => {
              const dataUrl = reader.result as string;
              console.log(`[PersonCard] Converted to data URL for "${person.name}", length:`, dataUrl.length);
              setThumbnailDataUrl(dataUrl);
            };
            reader.readAsDataURL(faceWithThumbnail.thumbnail);
          } else {
            console.warn(`[PersonCard] No thumbnail found for person "${person.name}"`);
            setThumbnailDataUrl(null);
          }
        } else {
          console.log(`[PersonCard] Person "${person.name}" has no faceIds`);
          setThumbnailDataUrl(null);
          setThumbnailCount(0);
        }
      } catch (error) {
        console.error('[PersonCard] Failed to load avatar thumbnail:', error);
        setThumbnailDataUrl(null);
        setThumbnailCount(0);
      } finally {
        setIsLoading(false);
      }
    };

    loadAvatarThumbnail();
  }, [person.id, person.faceIds, person.name]);

  return (
    <div
      style={{
        border: '2px solid #e5e7eb',
        borderRadius: '12px',
        padding: '20px',
        backgroundColor: 'white',
        transition: 'all 0.2s',
        cursor: onClick ? 'pointer' : 'default',
        position: 'relative',
      }}
      onMouseEnter={(e) => {
        setIsHovering(true);
        e.currentTarget.style.borderColor = '#3b82f6';
        e.currentTarget.style.boxShadow = '0 4px 12px rgba(59, 130, 246, 0.15)';
      }}
      onMouseLeave={(e) => {
        setIsHovering(false);
        e.currentTarget.style.borderColor = '#e5e7eb';
        e.currentTarget.style.boxShadow = 'none';
      }}
    >
      <div
        onClick={onClick}
        style={{
          width: '100%',
          height: '200px',
          backgroundColor: '#f3f4f6',
          borderRadius: '8px',
          marginBottom: '15px',
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        {isLoading ? (
          <div style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#9ca3af',
          }}>
            載入中...
          </div>
        ) : !thumbnailDataUrl ? (
          <div style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <span style={{ fontSize: '72px' }}>👤</span>
          </div>
        ) : (
          <img
            src={thumbnailDataUrl}
            alt={person.name}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
            }}
          />
        )}
      </div>
      <h3 style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '8px' }}>
        {person.name}
      </h3>
      <div style={{ fontSize: '14px', color: '#64748b' }}>
        {thumbnailCount} 張臉部 · {person.photoCount} 張照片
      </div>

      {/* Operation buttons - appear on hover */}
      <div
        style={{
          position: 'absolute',
          top: '12px',
          right: '12px',
          display: 'flex',
          gap: '8px',
          opacity: isHovering ? 1 : 0,
          transition: 'opacity 0.2s',
          pointerEvents: isHovering ? 'auto' : 'none',
        }}
      >
        {/* Edit button */}
        {onEdit && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onEdit(person);
            }}
            style={{
              padding: '6px 12px',
              backgroundColor: '#3b82f6',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '13px',
              fontWeight: '500',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#2563eb';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#3b82f6';
            }}
            title="編輯名稱"
          >
            ✏️ 編輯
          </button>
        )}

        {/* Delete button */}
        {onDelete && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete(person);
            }}
            style={{
              padding: '6px 12px',
              backgroundColor: '#ef4444',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '13px',
              fontWeight: '500',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#dc2626';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#ef4444';
            }}
            title="刪除人物"
          >
            🗑️ 刪除
          </button>
        )}
      </div>
    </div>
  );
};

// Face Thumbnail Card Component
const FaceThumbnailCard: React.FC<{
  face: { faceId: string; photoId: string; thumbnail: Blob; createdAt: number };
  photo: PhotoRecord | undefined;
  personId: string;
  onViewPhoto: (photo: PhotoRecord, face: any) => void;
  removeFaceMutation: any;
  onRemoveSuccess?: () => void;
}> = ({ face, photo, personId, onViewPhoto, removeFaceMutation, onRemoveSuccess }) => {
  const [isHovering, setIsHovering] = React.useState(false);

  const handleRemoveFace = async (e: React.MouseEvent) => {
    e.stopPropagation();

    if (!window.confirm('確定要移除這張臉部縮圖嗎？')) {
      return;
    }

    try {
      await removeFaceMutation.mutateAsync({
        personId: personId,
        faceId: face.faceId,
      });
      // 成功後呼叫回調重新載入資料
      if (onRemoveSuccess) {
        onRemoveSuccess();
      }
    } catch (error) {
      console.error('[FaceThumbnailCard] Failed to remove face:', error);
      alert('移除失敗，請稍後再試');
    }
  };

  return (
    <div
      style={{
        position: 'relative',
        paddingBottom: '100%',
        backgroundColor: '#f3f4f6',
        borderRadius: '8px',
        overflow: 'hidden',
        border: '2px solid #e5e7eb',
        cursor: photo ? 'pointer' : 'default',
        transition: 'all 0.2s',
      }}
      onClick={() => {
        if (photo) {
          onViewPhoto(photo, face);
        }
      }}
      onMouseEnter={(e) => {
        setIsHovering(true);
        if (photo) {
          e.currentTarget.style.borderColor = '#3b82f6';
          e.currentTarget.style.transform = 'scale(1.05)';
        }
      }}
      onMouseLeave={(e) => {
        setIsHovering(false);
        e.currentTarget.style.borderColor = '#e5e7eb';
        e.currentTarget.style.transform = 'scale(1)';
      }}
      title={photo ? '點擊查看完整照片' : '照片已被刪除'}
    >
      <BlobImage
        blob={face.thumbnail}
        alt="臉部縮圖"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          opacity: 1,
        }}
      />
      {!photo && !face.thumbnail && (
        <div style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'rgba(0,0,0,0.5)',
          color: 'white',
          fontSize: '10px',
          textAlign: 'center',
          padding: '4px',
        }}>
          已刪除
        </div>
      )}

      {/* Remove button - appears on hover */}
      <button
        onClick={handleRemoveFace}
        disabled={removeFaceMutation.isPending}
        style={{
          position: 'absolute',
          top: '4px',
          right: '4px',
          padding: '4px 8px',
          backgroundColor: '#ef4444',
          color: 'white',
          border: 'none',
          borderRadius: '4px',
          cursor: 'pointer',
          fontSize: '12px',
          fontWeight: '500',
          opacity: isHovering ? 1 : 0,
          transition: 'opacity 0.2s',
          pointerEvents: isHovering ? 'auto' : 'none',
          display: 'flex',
          alignItems: 'center',
          gap: '4px',
        }}
        onMouseEnter={(e) => {
          if (!removeFaceMutation.isPending) {
            e.currentTarget.style.backgroundColor = '#dc2626';
          }
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.backgroundColor = '#ef4444';
        }}
      >
        {removeFaceMutation.isPending ? '⏳' : '🗑️'}
      </button>
    </div>
  );
};

// Person Detail View Component
const PersonDetailView: React.FC<{
  person: any;
  onBack: () => void;
  onUploadPhotos: (personId: string, files: File[]) => Promise<void>;
}> = ({ person, onBack, onUploadPhotos }) => {
  const [personPhotos, setPersonPhotos] = React.useState<PhotoRecord[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isEditing, setIsEditing] = React.useState(false);
  const [editedName, setEditedName] = React.useState(person.name);
  const [hasOrphanedFaces, setHasOrphanedFaces] = React.useState(false);
  const [personFaceThumbnails, setPersonFaceThumbnails] = React.useState<Array<{
    faceId: string;
    photoId: string;
    thumbnail: Blob;
    createdAt: number;
  }>>([]);
  const [autoTagSuggestions, setAutoTagSuggestions] = React.useState<Array<{
    photoId: string;
    similarity: number;
    faceId: string;
    photo: PhotoRecord;
  }> | null>(null);
  const [isScanning, setIsScanning] = React.useState(false);
  const [scanProgress, setScanProgress] = React.useState({ current: 0, total: 0 });
  const [selectedSuggestions, setSelectedSuggestions] = React.useState<Set<string>>(new Set());
  const [similarityFilter, setSimilarityFilter] = React.useState<'all' | '90+' | '80-90' | '70-80' | '60-70' | '<60'>('all');
  const [modalPhoto, setModalPhoto] = React.useState<{ photo: PhotoRecord; face: any } | null>(null); // 控制浮層顯示
  const deletePersonMutation = useDeletePerson();
  const removeFaceMutation = useRemoveFaceFromPerson();
  const createTagMutation = useCreateTag();
  const batchAddTagMutation = useBatchAddTagToPhotos();
  const updateAvatarMutation = useUpdatePersonAvatar();

  React.useEffect(() => {
    // 載入照片以便點擊縮圖時可以查看原圖
    const loadPersonPhotos = async () => {
      setIsLoading(true);
      try {
        await faceStorage.initialize();
        const faces = await faceStorage.getPersonFaces(person.id);
        console.log(`[PersonDetailView] Person "${person.name}" has ${faces.length} faces:`, faces);

        // 取得唯一的 photoIds
        const photoIds = [...new Set(faces.map(face => face.photoId))];
        console.log(`[PersonDetailView] Unique photoIds:`, photoIds);

        // 從 photoStorage 取得照片
        const { photoStorage } = await import('@/modules/storage/indexeddb/photoStorage');
        await photoStorage.initialize();

        const photos = await Promise.all(
          photoIds.map(async (photoId) => {
            const photo = await photoStorage.getPhoto(photoId);
            console.log(`[PersonDetailView] Photo ${photoId}:`, photo ? 'found' : 'NOT FOUND');
            return photo;
          })
        );

        // 過濾掉 undefined 的照片
        const validPhotos = photos.filter((p): p is PhotoRecord => p !== undefined);
        console.log(`[PersonDetailView] Valid photos: ${validPhotos.length}/${photos.length}`);

        // 檢查是否有孤立的臉部
        if (validPhotos.length < photos.length) {
          setHasOrphanedFaces(true);
        }

        setPersonPhotos(validPhotos);
      } catch (error) {
        console.error('[PersonDetailView] Failed to load person photos:', error);
        setPersonPhotos([]);
      } finally {
        setIsLoading(false);
      }
    };

    loadPersonPhotos();
  }, [person.id]);

  // 載入所有臉部縮圖（按建立時間排序）
  const loadPersonFaces = React.useCallback(async () => {
    try {
      await faceStorage.initialize();
      const faces = await faceStorage.getPersonFaces(person.id);

      // 過濾出有縮圖的臉部，並按建立時間排序
      const facesWithThumbnails = faces
        .filter(f => f.thumbnail)
        .map(f => ({
          faceId: f.id,
          photoId: f.photoId,
          thumbnail: f.thumbnail!,
          createdAt: f.createdAt,
        }))
        .sort((a, b) => a.createdAt - b.createdAt); // 按建立時間升序排列

      setPersonFaceThumbnails(facesWithThumbnails);
    } catch (error) {
      console.error('[PersonDetailView] Failed to load person faces:', error);
      setPersonFaceThumbnails([]);
    }
  }, [person.id]);

  React.useEffect(() => {
    loadPersonFaces();
  }, [loadPersonFaces]);

  const handleSaveName = async () => {
    if (!editedName.trim()) {
      alert('請輸入人物名稱');
      return;
    }

    try {
      await faceStorage.initialize();
      await faceStorage.updatePerson(person.id, { name: editedName.trim() });
      person.name = editedName.trim();
      setIsEditing(false);
      alert('人物名稱已更新');
    } catch (error) {
      console.error('Failed to update person name:', error);
      alert('更新失敗');
    }
  };

  const handleCleanup = async () => {
    if (!confirm('確定要清理此人物的孤立臉部記錄嗎？這會移除指向已刪除照片的臉部記錄。')) {
      return;
    }

    try {
      await faceStorage.initialize();
      const cleanedCount = await faceStorage.cleanupOrphanedFaces();

      if (cleanedCount > 0) {
        alert(`已清理 ${cleanedCount} 個孤立的臉部記錄`);
        // 重新載入人物資料
        window.location.reload();
      } else {
        alert('沒有找到需要清理的孤立臉部記錄');
      }
    } catch (error) {
      console.error('Failed to cleanup orphaned faces:', error);
      alert('清理失敗');
    }
  };

  const handleDeletePerson = async () => {
    if (!confirm(`確定要刪除「${person.name}」嗎？這將移除此人物及其所有臉部標記（會回到未識別狀態），但不會刪除照片本身。`)) {
      return;
    }

    try {
      await deletePersonMutation.mutateAsync(person.id);
      alert(`已刪除人物：${person.name}\n\n所有臉部已回到未識別狀態`);
      onBack(); // 返回人物列表
      // 重新載入頁面以確保所有數據更新
      window.location.reload();
    } catch (error) {
      console.error('Failed to delete person:', error);
      alert('刪除人物失敗');
    }
  };

  const handleRemoveFacesFromPhoto = async (photoId: string) => {
    try {
      // 取得該照片的所有臉部
      await faceStorage.initialize();
      const allFaces = await faceStorage.getPersonFaces(person.id);
      const facesToRemove = allFaces.filter(face => face.photoId === photoId);

      if (facesToRemove.length === 0) {
        alert('這張照片沒有關聯的臉部');
        return;
      }

      if (!confirm(`確定要從「${person.name}」移除這張照片的 ${facesToRemove.length} 個臉部嗎？`)) {
        return;
      }

      // 批次移除臉部
      for (const face of facesToRemove) {
        await removeFaceMutation.mutateAsync({ personId: person.id, faceId: face.id });
      }

      alert(`已從「${person.name}」移除 ${facesToRemove.length} 個臉部`);
      // 重新載入以更新顯示
      window.location.reload();
    } catch (error) {
      console.error('Failed to remove faces from photo:', error);
      alert('移除臉部失敗');
    }
  };

  const handleAutoTag = async () => {
    // 檢查人物是否有臉部記錄（特徵向量）
    if (!person.faceIds || person.faceIds.length === 0) {
      alert('此人物沒有臉部記錄，無法進行自動貼標。\n\n請先上傳照片為此人物建立臉部特徵。');
      return;
    }

    if (!confirm(`確定要掃描相簿尋找「${person.name}」的照片嗎？\n\n這會：\n1. 掃描相簿中的所有照片\n2. 偵測未處理照片的臉部\n3. 計算相似度並顯示建議（閾值：55%）\n4. 讓您決定是否添加標籤\n\n此過程可能需要一些時間...`)) {
      return;
    }

    setIsScanning(true);
    setScanProgress({ current: 0, total: 0 });

    try {
      console.log('[AutoTag] Starting scan for person:', person.name);

      // 動態導入 faceGroupingService
      const { faceGroupingService } = await import('@/modules/face-recognition/services/faceGroupingService');

      // 掃描相簿找出匹配的照片，顯示進度
      console.log('[AutoTag] Scanning gallery for matches...');
      const scanResult = await faceGroupingService.scanGalleryForPerson(
        person.id,
        0.55, // 降低閾值以找到更多匹配（55% 相似度）
        (current, total) => setScanProgress({ current, total })
      );
      console.log('[AutoTag] Scan result:', scanResult);
      console.log('[AutoTag] Total scanned:', scanResult.totalScanned);
      console.log('[AutoTag] New matches:', scanResult.newMatches);
      console.log('[AutoTag] Match details:', scanResult.details);

      if (scanResult.details.length === 0) {
        alert(`未找到包含「${person.name}」的新照片\n\n已掃描 ${scanResult.totalScanned} 張照片`);
        setIsScanning(false);
        return;
      }

      // 取得照片資訊
      const { photoStorage } = await import('@/modules/storage/indexeddb/photoStorage');
      await photoStorage.initialize();

      const suggestions = await Promise.all(
        scanResult.details.map(async (detail) => {
          const photo = await photoStorage.getPhoto(detail.photoId);
          return photo ? { ...detail, photo } : null;
        })
      );

      const validSuggestions = suggestions.filter((s): s is NonNullable<typeof s> => s !== null);

      // 顯示建議
      setAutoTagSuggestions(validSuggestions);
      // 預設全選
      setSelectedSuggestions(new Set(validSuggestions.map(s => s.photoId)));
      setIsScanning(false);
    } catch (error) {
      console.error('[AutoTag] Failed:', error);
      alert(`掃描失敗：${error instanceof Error ? error.message : '未知錯誤'}`);
      setIsScanning(false);
    }
  };

  const handleApplySuggestions = async () => {
    if (!autoTagSuggestions || selectedSuggestions.size === 0) {
      return;
    }

    try {
      console.log('[AutoTag] Applying suggestions...');

      // 1. 將選中的臉部加入到該人物
      await faceStorage.initialize();
      const selectedDetails = autoTagSuggestions.filter(s => selectedSuggestions.has(s.photoId));

      for (const detail of selectedDetails) {
        try {
          await faceStorage.addFaceToPerson(person.id, detail.faceId);
          console.log(`[AutoTag] Added face ${detail.faceId} (similarity: ${detail.similarity.toFixed(2)})`);
        } catch (error) {
          console.warn(`[AutoTag] Failed to add face ${detail.faceId}:`, error);
        }
      }

      // 2. 取得所有相關照片（包括原有的和新選中的）
      const allMatchedPhotoIds = [...new Set([
        ...personPhotos.map(p => p.id),
        ...Array.from(selectedSuggestions),
      ])];

      // 3. 初始化 tagStorage
      await tagStorage.initialize();

      // 4. 檢查是否已經存在同名標籤
      const allTags = await tagStorage.getAllTags();
      let tag = allTags.find(t => t.name.toLowerCase() === person.name.toLowerCase());

      // 5. 如果不存在，創建新標籤
      if (!tag) {
        console.log('[AutoTag] Creating new tag:', person.name);
        tag = await createTagMutation.mutateAsync({ name: person.name });
        console.log('[AutoTag] Tag created:', tag.id);
      } else {
        console.log('[AutoTag] Using existing tag:', tag.id);
      }

      // 6. 批次添加標籤
      console.log('[AutoTag] Adding tags to photos:', allMatchedPhotoIds.length);
      await batchAddTagMutation.mutateAsync({ photoIds: allMatchedPhotoIds, tagId: tag.id });

      alert(`成功！已將「${person.name}」標籤添加到 ${selectedSuggestions.size} 張照片`);

      // 關閉建議視圖並重新載入
      setAutoTagSuggestions(null);
      setSelectedSuggestions(new Set());
      window.location.reload();
    } catch (error) {
      console.error('[AutoTag] Failed to apply suggestions:', error);
      alert(`添加標籤失敗：${error instanceof Error ? error.message : '未知錯誤'}`);
    }
  };

  const handleCancelSuggestions = () => {
    setAutoTagSuggestions(null);
    setSelectedSuggestions(new Set());
  };

  const toggleSuggestion = (photoId: string) => {
    const newSelected = new Set(selectedSuggestions);
    if (newSelected.has(photoId)) {
      newSelected.delete(photoId);
    } else {
      newSelected.add(photoId);
    }
    setSelectedSuggestions(newSelected);
  };

  // 篩選建議（根據相似度）
  const getFilteredSuggestions = () => {
    if (!autoTagSuggestions) return [];

    return autoTagSuggestions.filter(s => {
      const similarity = s.similarity * 100;
      switch (similarityFilter) {
        case '90+':
          return similarity >= 90;
        case '80-90':
          return similarity >= 80 && similarity < 90;
        case '70-80':
          return similarity >= 70 && similarity < 80;
        case '60-70':
          return similarity >= 60 && similarity < 70;
        case '<60':
          return similarity < 60;
        case 'all':
        default:
          return true;
      }
    });
  };

  const toggleSelectAll = () => {
    const filteredSuggestions = getFilteredSuggestions();
    if (filteredSuggestions.length === 0) return;

    const filteredPhotoIds = filteredSuggestions.map(s => s.photoId);
    const allFilteredSelected = filteredPhotoIds.every(id => selectedSuggestions.has(id));

    if (allFilteredSelected) {
      // 取消選擇當前篩選的所有項目
      const newSelected = new Set(selectedSuggestions);
      filteredPhotoIds.forEach(id => newSelected.delete(id));
      setSelectedSuggestions(newSelected);
    } else {
      // 選擇當前篩選的所有項目
      const newSelected = new Set(selectedSuggestions);
      filteredPhotoIds.forEach(id => newSelected.add(id));
      setSelectedSuggestions(newSelected);
    }
  };

  const handleSetAvatar = async (photoId: string) => {
    try {
      await updateAvatarMutation.mutateAsync({ personId: person.id, photoId });
      person.avatarPhotoId = photoId;
      alert('頭像已設置');
    } catch (error) {
      console.error('Failed to set avatar:', error);
      alert('設置頭像失敗');
    }
  };

  const handleRemoveAvatar = async () => {
    try {
      await updateAvatarMutation.mutateAsync({ personId: person.id, photoId: undefined });
      person.avatarPhotoId = undefined;
      alert('頭像已移除');
    } catch (error) {
      console.error('Failed to remove avatar:', error);
      alert('移除頭像失敗');
    }
  };

  return (
    <div>
      {/* Header */}
      <button
        onClick={onBack}
        style={{
          marginBottom: '20px',
          padding: '8px 16px',
          backgroundColor: '#f3f4f6',
          border: '1px solid #e5e7eb',
          borderRadius: '6px',
          cursor: 'pointer',
          fontSize: '14px',
        }}
      >
        ← 返回人物列表
      </button>

      {/* Scanning Progress */}
      {isScanning && (
        <div style={{
          backgroundColor: 'white',
          padding: '30px',
          borderRadius: '12px',
          border: '2px solid #3b82f6',
          marginBottom: '20px',
          textAlign: 'center',
        }}>
          <div style={{ fontSize: '24px', marginBottom: '15px' }}>🔍 掃描中...</div>
          <div style={{ fontSize: '16px', color: '#64748b', marginBottom: '15px' }}>
            正在掃描相簿並偵測臉部，請稍候...
          </div>
          {scanProgress.total > 0 && (
            <div style={{ fontSize: '14px', color: '#3b82f6', fontWeight: 'bold' }}>
              處理進度: {scanProgress.current} / {scanProgress.total}
            </div>
          )}
        </div>
      )}

      {/* Auto-tag Suggestions */}
      {autoTagSuggestions && autoTagSuggestions.length > 0 && (
        <div style={{
          backgroundColor: 'white',
          padding: '30px',
          borderRadius: '12px',
          border: '2px solid #10b981',
          marginBottom: '20px',
        }}>
          <h3 style={{ fontSize: '20px', fontWeight: 'bold', marginBottom: '10px', color: '#10b981' }}>
            ✨ 找到 {autoTagSuggestions.length} 張可能包含「{person.name}」的照片
          </h3>
          <p style={{ fontSize: '14px', color: '#64748b', marginBottom: '20px' }}>
            請檢查以下建議，選擇要添加標籤的照片
          </p>

          {/* Select All Checkbox and Similarity Filter */}
          <div style={{ marginBottom: '20px', padding: '15px', backgroundColor: '#f0fdf4', borderRadius: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
              <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', fontSize: '16px', fontWeight: 'bold' }}>
                <input
                  type="checkbox"
                  checked={getFilteredSuggestions().length > 0 && getFilteredSuggestions().every(s => selectedSuggestions.has(s.photoId))}
                  onChange={toggleSelectAll}
                  style={{ width: '20px', height: '20px', marginRight: '10px', cursor: 'pointer' }}
                />
                {getFilteredSuggestions().every(s => selectedSuggestions.has(s.photoId)) ? '取消全選' : '全選'} ({selectedSuggestions.size} / {autoTagSuggestions.length})
              </label>
              <div style={{ fontSize: '14px', color: '#6b7280' }}>
                顯示: {getFilteredSuggestions().length} 張
              </div>
            </div>

            {/* Similarity Filter Buttons */}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                onClick={() => setSimilarityFilter('all')}
                style={{
                  padding: '6px 12px',
                  fontSize: '13px',
                  fontWeight: '600',
                  borderRadius: '6px',
                  border: similarityFilter === 'all' ? '2px solid #10b981' : '1px solid #d1d5db',
                  backgroundColor: similarityFilter === 'all' ? '#d1fae5' : 'white',
                  color: similarityFilter === 'all' ? '#047857' : '#6b7280',
                  cursor: 'pointer',
                }}
              >
                全部 ({autoTagSuggestions.length})
              </button>
              <button
                onClick={() => setSimilarityFilter('90+')}
                style={{
                  padding: '6px 12px',
                  fontSize: '13px',
                  fontWeight: '600',
                  borderRadius: '6px',
                  border: similarityFilter === '90+' ? '2px solid #10b981' : '1px solid #d1d5db',
                  backgroundColor: similarityFilter === '90+' ? '#d1fae5' : 'white',
                  color: similarityFilter === '90+' ? '#047857' : '#6b7280',
                  cursor: 'pointer',
                }}
              >
                90%+ ({autoTagSuggestions.filter(s => s.similarity * 100 >= 90).length})
              </button>
              <button
                onClick={() => setSimilarityFilter('80-90')}
                style={{
                  padding: '6px 12px',
                  fontSize: '13px',
                  fontWeight: '600',
                  borderRadius: '6px',
                  border: similarityFilter === '80-90' ? '2px solid #10b981' : '1px solid #d1d5db',
                  backgroundColor: similarityFilter === '80-90' ? '#d1fae5' : 'white',
                  color: similarityFilter === '80-90' ? '#047857' : '#6b7280',
                  cursor: 'pointer',
                }}
              >
                80-90% ({autoTagSuggestions.filter(s => s.similarity * 100 >= 80 && s.similarity * 100 < 90).length})
              </button>
              <button
                onClick={() => setSimilarityFilter('70-80')}
                style={{
                  padding: '6px 12px',
                  fontSize: '13px',
                  fontWeight: '600',
                  borderRadius: '6px',
                  border: similarityFilter === '70-80' ? '2px solid #10b981' : '1px solid #d1d5db',
                  backgroundColor: similarityFilter === '70-80' ? '#d1fae5' : 'white',
                  color: similarityFilter === '70-80' ? '#047857' : '#6b7280',
                  cursor: 'pointer',
                }}
              >
                70-80% ({autoTagSuggestions.filter(s => s.similarity * 100 >= 70 && s.similarity * 100 < 80).length})
              </button>
              <button
                onClick={() => setSimilarityFilter('60-70')}
                style={{
                  padding: '6px 12px',
                  fontSize: '13px',
                  fontWeight: '600',
                  borderRadius: '6px',
                  border: similarityFilter === '60-70' ? '2px solid #10b981' : '1px solid #d1d5db',
                  backgroundColor: similarityFilter === '60-70' ? '#d1fae5' : 'white',
                  color: similarityFilter === '60-70' ? '#047857' : '#6b7280',
                  cursor: 'pointer',
                }}
              >
                60-70% ({autoTagSuggestions.filter(s => s.similarity * 100 >= 60 && s.similarity * 100 < 70).length})
              </button>
              <button
                onClick={() => setSimilarityFilter('<60')}
                style={{
                  padding: '6px 12px',
                  fontSize: '13px',
                  fontWeight: '600',
                  borderRadius: '6px',
                  border: similarityFilter === '<60' ? '2px solid #10b981' : '1px solid #d1d5db',
                  backgroundColor: similarityFilter === '<60' ? '#d1fae5' : 'white',
                  color: similarityFilter === '<60' ? '#047857' : '#6b7280',
                  cursor: 'pointer',
                }}
              >
                60%以下 ({autoTagSuggestions.filter(s => s.similarity * 100 < 60).length})
              </button>
            </div>
          </div>

          {/* Suggestions Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '15px', marginBottom: '20px' }}>
            {getFilteredSuggestions().map((suggestion) => {
              const isSelected = selectedSuggestions.has(suggestion.photoId);
              return (
                <div
                  key={suggestion.photoId}
                  onClick={() => toggleSuggestion(suggestion.photoId)}
                  style={{
                    position: 'relative',
                    paddingBottom: '100%',
                    backgroundColor: '#f3f4f6',
                    borderRadius: '8px',
                    overflow: 'hidden',
                    border: isSelected ? '3px solid #10b981' : '2px solid #e5e7eb',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                  }}
                >
                  <img
                    src={URL.createObjectURL(suggestion.photo.thumbnail)}
                    alt=""
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                    }}
                  />
                  {/* Similarity Badge */}
                  <div style={{
                    position: 'absolute',
                    top: '8px',
                    right: '8px',
                    backgroundColor: 'rgba(16, 185, 129, 0.9)',
                    color: 'white',
                    padding: '4px 8px',
                    borderRadius: '4px',
                    fontSize: '12px',
                    fontWeight: 'bold',
                  }}>
                    {(suggestion.similarity * 100).toFixed(0)}%
                  </div>
                  {/* Checkbox */}
                  <div style={{
                    position: 'absolute',
                    top: '8px',
                    left: '8px',
                    width: '24px',
                    height: '24px',
                    backgroundColor: isSelected ? '#10b981' : 'white',
                    border: isSelected ? 'none' : '2px solid #9ca3af',
                    borderRadius: '4px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'white',
                    fontWeight: 'bold',
                    fontSize: '16px',
                  }}>
                    {isSelected && '✓'}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
            <button
              onClick={handleCancelSuggestions}
              style={{
                padding: '10px 20px',
                backgroundColor: '#e5e7eb',
                color: '#374151',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                fontWeight: 'bold',
              }}
            >
              取消
            </button>
            <button
              onClick={handleApplySuggestions}
              disabled={selectedSuggestions.size === 0}
              style={{
                padding: '10px 20px',
                backgroundColor: selectedSuggestions.size === 0 ? '#9ca3af' : '#10b981',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                cursor: selectedSuggestions.size === 0 ? 'not-allowed' : 'pointer',
                fontWeight: 'bold',
              }}
            >
              確認添加標籤 ({selectedSuggestions.size})
            </button>
          </div>
        </div>
      )}

      {/* Person Info - Modern Settings Page Layout */}
      <div style={{ backgroundColor: 'white', padding: '30px', borderRadius: '12px', border: '2px solid #e5e7eb', marginBottom: '20px' }}>
        {/* Header Section with Avatar and Name */}
        <div style={{ display: 'flex', gap: '30px', marginBottom: '30px', alignItems: 'flex-start' }}>
          {/* Left: Avatar */}
          <div style={{ flex: '0 0 auto' }}>
            <div style={{
              width: '120px',
              height: '120px',
              borderRadius: '12px',
              overflow: 'hidden',
              border: '3px solid #e5e7eb',
              backgroundColor: '#f3f4f6',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              {personFaceThumbnails.length > 0 ? (
                <BlobImage
                  blob={personFaceThumbnails[0].thumbnail}
                  alt="臉部縮圖"
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                  }}
                />
              ) : (
                <span style={{ fontSize: '48px' }}>👤</span>
              )}
            </div>
          </div>

          {/* Right: Name and Actions */}
          <div style={{ flex: 1 }}>
            {isEditing ? (
              <div style={{ marginBottom: '15px' }}>
                <label style={{ display: 'block', fontSize: '14px', fontWeight: '600', color: '#374151', marginBottom: '8px' }}>
                  人物名稱
                </label>
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                  <input
                    type="text"
                    value={editedName}
                    onChange={(e) => setEditedName(e.target.value)}
                    style={{
                      padding: '10px 14px',
                      fontSize: '16px',
                      border: '2px solid #3b82f6',
                      borderRadius: '6px',
                      flex: 1,
                      outline: 'none',
                    }}
                    autoFocus
                  />
                  <button
                    onClick={handleSaveName}
                    style={{
                      padding: '10px 20px',
                      backgroundColor: '#10b981',
                      color: 'white',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      fontWeight: '600',
                      fontSize: '14px',
                    }}
                  >
                    儲存
                  </button>
                  <button
                    onClick={() => {
                      setIsEditing(false);
                      setEditedName(person.name);
                    }}
                    style={{
                      padding: '10px 20px',
                      backgroundColor: '#e5e7eb',
                      color: '#374151',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      fontSize: '14px',
                    }}
                  >
                    取消
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ marginBottom: '15px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
                  <h2 style={{ fontSize: '28px', fontWeight: 'bold', margin: 0, color: '#111827' }}>
                    {person.name}
                  </h2>
                  <button
                    onClick={() => setIsEditing(true)}
                    style={{
                      padding: '6px 12px',
                      backgroundColor: '#3b82f6',
                      color: 'white',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      fontWeight: '600',
                      fontSize: '13px',
                    }}
                  >
                    編輯
                  </button>
                  <label
                    style={{
                      padding: '6px 12px',
                      backgroundColor: '#10b981',
                      color: 'white',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      fontWeight: '600',
                      fontSize: '13px',
                      display: 'inline-block',
                    }}
                  >
                    上傳照片
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const files = Array.from(e.target.files || []);
                        if (files.length > 0) {
                          onUploadPhotos(person.id, files);
                        }
                        // Reset input
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
                <p style={{ fontSize: '14px', color: '#6b7280', margin: 0 }}>
                  建立於 {new Date(person.createdAt).toLocaleDateString('zh-TW', { year: 'numeric', month: 'long', day: 'numeric' })}
                </p>
              </div>
            )}

            {/* Stats Cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
              <div style={{
                padding: '12px 16px',
                backgroundColor: '#f9fafb',
                borderRadius: '8px',
                border: '1px solid #e5e7eb',
              }}>
                <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>臉部數量</div>
                <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#111827' }}>{personFaceThumbnails.length}</div>
              </div>
              <div style={{
                padding: '12px 16px',
                backgroundColor: '#f9fafb',
                borderRadius: '8px',
                border: '1px solid #e5e7eb',
              }}>
                <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>照片數量</div>
                <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#111827' }}>{person.photoCount}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Divider */}
        <div style={{ height: '1px', backgroundColor: '#e5e7eb', margin: '20px 0' }} />

        {/* Actions Section */}
        <div style={{ marginBottom: '20px' }}>
          <h3 style={{ fontSize: '16px', fontWeight: '600', color: '#111827', marginBottom: '12px' }}>
            操作
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
            <button
              onClick={handleAutoTag}
              disabled={batchAddTagMutation.isPending || createTagMutation.isPending || isScanning}
              style={{
                padding: '12px 16px',
                backgroundColor: '#10b981',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                cursor: (batchAddTagMutation.isPending || createTagMutation.isPending || isScanning) ? 'not-allowed' : 'pointer',
                fontWeight: '600',
                fontSize: '14px',
                opacity: (batchAddTagMutation.isPending || createTagMutation.isPending || isScanning) ? 0.6 : 1,
                transition: 'all 0.2s',
              }}
              title="自動為所有包含此人物的照片添加標籤"
            >
              {isScanning ? '🔍 掃描中...' : (batchAddTagMutation.isPending || createTagMutation.isPending) ? '⏳ 貼標中...' : '🏷️ 自動貼標'}
            </button>
            <button
              onClick={handleCleanup}
              style={{
                padding: '12px 16px',
                backgroundColor: '#f59e0b',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer',
                fontWeight: '600',
                fontSize: '14px',
                transition: 'all 0.2s',
              }}
              title="清理指向已刪除照片的孤立臉部記錄"
            >
              🧹 清理數據
            </button>
            <button
              onClick={handleDeletePerson}
              disabled={deletePersonMutation.isPending}
              style={{
                padding: '12px 16px',
                backgroundColor: '#ef4444',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                cursor: deletePersonMutation.isPending ? 'not-allowed' : 'pointer',
                fontWeight: '600',
                fontSize: '14px',
                opacity: deletePersonMutation.isPending ? 0.6 : 1,
                transition: 'all 0.2s',
              }}
              title="刪除此人物及其所有臉部標記"
            >
              {deletePersonMutation.isPending ? '⏳ 刪除中...' : '🗑️ 刪除人物'}
            </button>
          </div>
        </div>

        {/* Divider */}
        <div style={{ height: '1px', backgroundColor: '#e5e7eb', margin: '20px 0' }} />

        {/* Avatar Management Section */}
        <div>
          <h3 style={{ fontSize: '16px', fontWeight: '600', color: '#111827', marginBottom: '12px' }}>
            臉部縮圖 ({personFaceThumbnails.length})
          </h3>
          {personFaceThumbnails.length > 0 ? (
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(80px, 1fr))',
              gap: '12px',
            }}>
              {personFaceThumbnails.map((face) => {
                const photo = personPhotos.find(p => p.id === face.photoId);
                return (
                  <FaceThumbnailCard
                    key={face.faceId}
                    face={face}
                    photo={photo}
                    personId={person.id}
                    onViewPhoto={(photo, face) => setModalPhoto({ photo, face })}
                    removeFaceMutation={removeFaceMutation}
                    onRemoveSuccess={loadPersonFaces}
                  />
                );
              })}
            </div>
          ) : (
            <div style={{
              padding: '16px',
              backgroundColor: '#f9fafb',
              borderRadius: '8px',
              border: '1px solid #e5e7eb',
              textAlign: 'center',
              color: '#6b7280',
            }}>
              <p style={{ margin: 0, fontSize: '14px' }}>
                尚無臉部縮圖
              </p>
            </div>
          )}
        </div>

        {hasOrphanedFaces && (
          <div style={{
            marginTop: '20px',
            padding: '15px',
            backgroundColor: '#fef3c7',
            border: '2px solid #f59e0b',
            borderRadius: '8px',
            color: '#92400e',
            fontSize: '14px',
            fontWeight: 'bold',
          }}>
            ⚠️ 警告：此人物有臉部資料指向已刪除的照片，這會導致照片無法顯示。請點擊「🧹 清理數據」按鈕來修復。
          </div>
        )}
      </div>

      {/* 相關照片區域已移除，點擊臉部縮圖即可查看原圖 */}
      {/* Modal 在下方 */}

      {/* 圖片浮層 Modal */}
      {modalPhoto && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.9)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
          onClick={() => setModalPhoto(null)}
        >
          <button
            onClick={() => setModalPhoto(null)}
            style={{
              position: 'absolute',
              top: '20px',
              right: '20px',
              width: '40px',
              height: '40px',
              borderRadius: '50%',
              border: 'none',
              backgroundColor: 'rgba(255, 255, 255, 0.2)',
              color: 'white',
              fontSize: '24px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'background-color 0.2s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.3)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.2)';
            }}
            title="關閉"
          >
            ✕
          </button>

          <div onClick={(e) => e.stopPropagation()}>
            <BlobImage
              blob={modalPhoto.photo.file}
              alt="原始照片"
              style={{
                maxWidth: '90vw',
                maxHeight: '90vh',
                objectFit: 'contain',
                borderRadius: '8px',
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

// Face Thumbnail Component - 顯示臉部縮圖
const FaceThumbnail: React.FC<{
  face: PhotoFace;
  size?: number;
  onClick?: () => void;
  style?: React.CSSProperties;
}> = ({ face, size = 100, onClick, style }) => {
  const [thumbnailUrl, setThumbnailUrl] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);

  React.useEffect(() => {
    let mounted = true;
    const loadFaceThumbnail = async () => {
      try {
        const { photoStorage } = await import('@/modules/storage/indexeddb/photoStorage');
        await photoStorage.initialize();
        const photo = await photoStorage.getPhoto(face.photoId);

        if (!photo || !mounted) return;

        const img = new Image();
        img.src = URL.createObjectURL(photo.file);

        await new Promise((resolve, reject) => {
          img.onload = resolve;
          img.onerror = reject;
        });

        if (!mounted || !canvasRef.current) return;

        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const box = face.detectedFace.box;

        // 擴大裁切範圍 20% 以包含更多上下文
        const padding = 0.2;
        const expandedWidth = box.width * (1 + padding * 2);
        const expandedHeight = box.height * (1 + padding * 2);
        const expandedX = Math.max(0, box.x - box.width * padding);
        const expandedY = Math.max(0, box.y - box.height * padding);

        // 設定 canvas 大小
        canvas.width = size;
        canvas.height = size;

        // 裁切並繪製臉部
        ctx.drawImage(
          img,
          expandedX,
          expandedY,
          Math.min(expandedWidth, img.width - expandedX),
          Math.min(expandedHeight, img.height - expandedY),
          0,
          0,
          size,
          size
        );

        if (mounted) {
          setThumbnailUrl(canvas.toDataURL());
          setIsLoading(false);
        }

        URL.revokeObjectURL(img.src);
      } catch (error) {
        console.error('[FaceThumbnail] Failed to load face thumbnail:', error);
        if (mounted) setIsLoading(false);
      }
    };

    loadFaceThumbnail();
    return () => { mounted = false; };
  }, [face.photoId, face.detectedFace, size]);

  return (
    <div
      onClick={onClick}
      style={{
        width: size,
        height: size,
        backgroundColor: '#f3f4f6',
        borderRadius: '8px',
        overflow: 'hidden',
        cursor: onClick ? 'pointer' : 'default',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        ...style,
      }}
    >
      <canvas ref={canvasRef} style={{ display: 'none' }} />
      {isLoading ? (
        <div style={{ color: '#9ca3af', fontSize: '12px' }}>載入中...</div>
      ) : thumbnailUrl ? (
        <img
          src={thumbnailUrl}
          alt="Face"
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
          }}
        />
      ) : (
        <div style={{ color: '#9ca3af', fontSize: '24px' }}>👤</div>
      )}
    </div>
  );
};

// Face Group Component - 顯示一組臉部縮圖
const FaceGroup: React.FC<{
  faceIds: string[];
  maxDisplay?: number;
  size?: number;
}> = ({ faceIds, maxDisplay = 6, size = 80 }) => {
  const [faces, setFaces] = React.useState<PhotoFace[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);

  React.useEffect(() => {
    let mounted = true;
    const loadFaces = async () => {
      try {
        await faceStorage.initialize();
        const { photoStorage } = await import('@/modules/storage/indexeddb/photoStorage');
        await photoStorage.initialize();

        // 優化：只呼叫一次 getAllFaces
        const allFaces = await faceStorage.getAllFaces();

        // 載入臉部並驗證照片存在
        const validFaces: PhotoFace[] = [];
        for (const faceId of faceIds) {
          const face = allFaces.find(f => f.id === faceId);
          if (face) {
            // 檢查照片是否存在
            const photo = await photoStorage.getPhoto(face.photoId);
            if (photo) {
              validFaces.push(face);
            } else {
              console.warn(`[FaceGroup] Photo not found for face ${faceId}: ${face.photoId}`);
            }
          }
        }

        if (mounted) {
          setFaces(validFaces);
          setIsLoading(false);
        }
      } catch (error) {
        console.error('[FaceGroup] Failed to load faces:', error);
        if (mounted) setIsLoading(false);
      }
    };

    loadFaces();
    return () => { mounted = false; };
  }, [faceIds]);

  if (isLoading) {
    return (
      <div style={{ padding: '20px', textAlign: 'center', color: '#9ca3af' }}>
        載入縮圖中...
      </div>
    );
  }

  const displayFaces = faces.slice(0, maxDisplay);
  const remainingCount = faces.length - maxDisplay;

  return (
    <div style={{
      display: 'flex',
      flexWrap: 'wrap',
      gap: '10px',
      padding: '10px 0',
    }}>
      {displayFaces.map((face) => (
        <FaceThumbnail key={face.id} face={face} size={size} />
      ))}
      {remainingCount > 0 && (
        <div
          style={{
            width: size,
            height: size,
            backgroundColor: '#e5e7eb',
            borderRadius: '8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#64748b',
            fontWeight: 'bold',
            fontSize: '18px',
          }}
        >
          +{remainingCount}
        </div>
      )}
    </div>
  );
};

// Unidentified Face Card Component - 未識別臉部卡片
const UnidentifiedFaceCard: React.FC<{
  face: PhotoFace;
  people: any[];
}> = ({ face, people }) => {
  const [showMenu, setShowMenu] = React.useState(false);
  const [isCreatingNew, setIsCreatingNew] = React.useState(false);
  const [newPersonName, setNewPersonName] = React.useState('');
  const addFaceToPersonMutation = useAddFacesToPerson();
  const createPersonMutation = useCreatePerson();

  const handleAddToPerson = async (personId: string) => {
    try {
      await addFaceToPersonMutation.mutateAsync({ personId, faceIds: [face.id] });
      setShowMenu(false);
      alert('已成功加入人物');
    } catch (error) {
      console.error('Failed to add face to person:', error);
      alert('加入失敗');
    }
  };

  const handleCreateNewPerson = async () => {
    if (!newPersonName.trim()) {
      alert('請輸入人物名稱');
      return;
    }

    try {
      await createPersonMutation.mutateAsync({
        name: newPersonName.trim(),
        faceIds: [face.id],
      });
      setIsCreatingNew(false);
      setNewPersonName('');
      setShowMenu(false);
      alert('已成功建立新人物');
    } catch (error) {
      console.error('Failed to create person:', error);
      alert('建立人物失敗');
    }
  };

  return (
    <div style={{ position: 'relative' }}>
      <div
        onClick={() => setShowMenu(!showMenu)}
        style={{
          border: '2px solid #e5e7eb',
          borderRadius: '8px',
          padding: '10px',
          backgroundColor: 'white',
          cursor: 'pointer',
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
        <FaceThumbnail face={face} size={120} />
        <div style={{ fontSize: '12px', color: '#9ca3af', textAlign: 'center', marginTop: '8px' }}>
          點擊加入人物
        </div>
      </div>

      {/* Dropdown Menu */}
      {showMenu && (
        <div
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
            marginTop: '8px',
            backgroundColor: 'white',
            border: '2px solid #e5e7eb',
            borderRadius: '8px',
            padding: '10px',
            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)',
            zIndex: 10,
            maxHeight: '300px',
            overflowY: 'auto',
          }}
        >
          {isCreatingNew ? (
            <div>
              <input
                type="text"
                value={newPersonName}
                onChange={(e) => setNewPersonName(e.target.value)}
                placeholder="輸入人物名稱"
                style={{
                  width: '100%',
                  padding: '8px',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  marginBottom: '8px',
                  fontSize: '14px',
                }}
                autoFocus
              />
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  onClick={handleCreateNewPerson}
                  disabled={createPersonMutation.isPending}
                  style={{
                    flex: 1,
                    padding: '8px',
                    backgroundColor: '#10b981',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: createPersonMutation.isPending ? 'not-allowed' : 'pointer',
                    fontSize: '14px',
                    fontWeight: 'bold',
                  }}
                >
                  {createPersonMutation.isPending ? '建立中...' : '✓ 建立'}
                </button>
                <button
                  onClick={() => {
                    setIsCreatingNew(false);
                    setNewPersonName('');
                  }}
                  style={{
                    padding: '8px 12px',
                    backgroundColor: '#e5e7eb',
                    color: '#374151',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    fontSize: '14px',
                  }}
                >
                  取消
                </button>
              </div>
            </div>
          ) : (
            <div>
              <button
                onClick={() => setIsCreatingNew(true)}
                style={{
                  width: '100%',
                  padding: '10px',
                  backgroundColor: '#3b82f6',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  marginBottom: '10px',
                  fontWeight: 'bold',
                  fontSize: '14px',
                }}
              >
                ➕ 建立新人物
              </button>

              {people.length > 0 && (
                <div>
                  <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '8px', fontWeight: 'bold' }}>
                    加入到現有人物：
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {people.map((person) => (
                      <button
                        key={person.id}
                        onClick={() => handleAddToPerson(person.id)}
                        disabled={addFaceToPersonMutation.isPending}
                        style={{
                          padding: '8px',
                          backgroundColor: '#f9fafb',
                          border: '1px solid #e5e7eb',
                          borderRadius: '6px',
                          cursor: addFaceToPersonMutation.isPending ? 'not-allowed' : 'pointer',
                          textAlign: 'left',
                          fontSize: '14px',
                        }}
                      >
                        👤 {person.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
