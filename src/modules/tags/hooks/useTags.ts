/**
 * useTags Hook
 * 使用 React Query 管理標籤資料
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { tagStorage } from '../services/tagStorage';
import { Tag } from '../types';

/**
 * 查詢所有標籤
 */
export function useTags() {
  return useQuery({
    queryKey: ['tags'],
    queryFn: async () => {
      // 確保初始化（避免尚未渲染完 useEffect 時觸發查詢導致未初始化錯誤）
      await tagStorage.initialize();
      return tagStorage.getAllTags();
    },
    staleTime: 1000 * 60 * 5, // 5 分鐘
  });
}

/**
 * 查詢相片的標籤
 */
export function usePhotoTags(photoId: string) {
  return useQuery({
    queryKey: ['photoTags', photoId],
    queryFn: async () => {
      await tagStorage.initialize();
      return tagStorage.getTagsForPhoto(photoId);
    },
    staleTime: 1000 * 60 * 5,
  });
}

/**
 * 建立標籤 mutation
 */
export function useCreateTag() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ name, color }: { name: string; color?: string }) => {
      await tagStorage.initialize();
      console.debug('[useCreateTag] mutationFn start', { name, hasColor: !!color });
      const tag = await tagStorage.createTag(name, color);
      console.debug('[useCreateTag] mutationFn success', { id: tag.id, name: tag.name });
      return tag;
    },
    onSuccess: (newTag) => {
      console.debug('[useCreateTag] onSuccess merge cache', { id: newTag.id, name: newTag.name });
      // Optimistic merge: 若已存在相同 id 或 name 則跳過新增，避免重複
      queryClient.setQueryData<Tag[] | undefined>(['tags'], (old) => {
        if (!old) return [newTag];
        const exists = old.some(
          (t) => t.id === newTag.id || t.name.toLowerCase() === newTag.name.toLowerCase()
        );
        return exists ? old : [...old, newTag];
      });
      // 再觸發無效化確保 photoCount 等衍生欄位同步
      queryClient.invalidateQueries({ queryKey: ['tags'] });
    },
    onError: (err, vars) => {
      console.error('[useCreateTag] mutation error', { name: vars.name, error: (err as any)?.message || err });
    }
  });
}

/**
 * 更新標籤 mutation
 */
export function useUpdateTag() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<Omit<Tag, 'id' | 'createdAt'>> }) => {
      await tagStorage.initialize();
      return tagStorage.updateTag(id, updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tags'] });
    },
  });
}

/**
 * 刪除標籤 mutation
 */
export function useDeleteTag() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (tagId: string) => {
      await tagStorage.initialize();
      return tagStorage.deleteTag(tagId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tags'] });
      queryClient.invalidateQueries({ queryKey: ['photoTags'] });
    },
  });
}

/**
 * 為相片添加標籤 mutation
 */
export function useAddTagToPhoto() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ photoId, tagId }: { photoId: string; tagId: string }) => {
      await tagStorage.initialize();
      return tagStorage.addTagToPhoto(photoId, tagId);
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['photoTags', variables.photoId] });
      queryClient.invalidateQueries({ queryKey: ['tags'] }); // 更新 photoCount
    },
  });
}

/**
 * 從相片移除標籤 mutation
 */
export function useRemoveTagFromPhoto() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ photoId, tagId }: { photoId: string; tagId: string }) => {
      await tagStorage.initialize();
      return tagStorage.removeTagFromPhoto(photoId, tagId);
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['photoTags', variables.photoId] });
      queryClient.invalidateQueries({ queryKey: ['tags'] }); // 更新 photoCount
    },
  });
}

/**
 * 批次為多張照片添加標籤 mutation
 */
export function useBatchAddTagToPhotos() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ photoIds, tagId }: { photoIds: string[]; tagId: string }) => {
      await tagStorage.initialize();

      // 批次添加標籤
      for (const photoId of photoIds) {
        try {
          await tagStorage.addTagToPhoto(photoId, tagId);
        } catch (error) {
          console.warn(`[useBatchAddTagToPhotos] Failed to add tag to photo ${photoId}:`, error);
          // 繼續處理其他照片，不中斷流程
        }
      }

      return { photoIds, tagId, count: photoIds.length };
    },
    onSuccess: () => {
      // 無效化所有相關的查詢
      queryClient.invalidateQueries({ queryKey: ['photoTags'] });
      queryClient.invalidateQueries({ queryKey: ['tags'] });
    },
  });
}
