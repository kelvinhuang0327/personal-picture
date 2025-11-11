/**
 * usePhotos Hook
 * 使用 React Query 管理本地相片資料
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchPhotos, deletePhoto, toggleFavorite } from '../services/galleryService';
import { PhotoRecord } from '@/modules/storage/indexeddb/schema';

/**
 * 查詢所有相片
 */
export function usePhotos() {
  return useQuery({
    queryKey: ['photos'],
    queryFn: fetchPhotos,
    staleTime: 1000 * 60 * 5, // 5 分鐘內視為新鮮資料
  });
}

/**
 * 刪除相片 mutation
 */
export function useDeletePhoto() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deletePhoto,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['photos'] });
    },
  });
}

/**
 * 切換收藏 mutation
 */
export function useToggleFavorite() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: toggleFavorite,
    onMutate: async (photoId: string) => {
      await queryClient.cancelQueries({ queryKey: ['photos'] });

      const previousPhotos = queryClient.getQueryData<PhotoRecord[]>(['photos']);

      queryClient.setQueryData<PhotoRecord[]>(['photos'], (old) =>
        old?.map((photo) =>
          photo.id === photoId
            ? { ...photo, isFavorite: !photo.isFavorite }
            : photo
        )
      );

      return { previousPhotos };
    },
    onError: (_err, _variables, context) => {
      if (context?.previousPhotos) {
        queryClient.setQueryData(['photos'], context.previousPhotos);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['photos'] });
    },
  });
}
