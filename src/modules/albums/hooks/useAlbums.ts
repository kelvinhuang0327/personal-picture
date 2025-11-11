/**
 * Album Hooks
 * 使用 React Query 管理相簿資料與操作
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { albumStorage } from '../indexeddb/albumStorage';
import { AlbumRecord } from '../indexeddb/schema';

// Query Keys
export const albumKeys = {
  all: ['albums'] as const,
  detail: (id: string) => ['albums', id] as const,
  byPhoto: (photoId: string) => ['albums', 'byPhoto', photoId] as const,
};

/**
 * 取得所有相簿
 */
export function useAlbums() {
  return useQuery({
    queryKey: albumKeys.all,
    queryFn: () => albumStorage.getAllAlbums(),
  });
}

/**
 * 取得單一相簿
 */
export function useAlbum(id: string) {
  return useQuery({
    queryKey: albumKeys.detail(id),
    queryFn: () => albumStorage.getAlbumById(id),
    enabled: !!id,
  });
}

/**
 * 取得包含特定相片的所有相簿
 */
export function useAlbumsByPhoto(photoId: string) {
  return useQuery({
    queryKey: albumKeys.byPhoto(photoId),
    queryFn: () => albumStorage.getAlbumsByPhotoId(photoId),
    enabled: !!photoId,
  });
}

/**
 * 建立相簿
 */
export function useCreateAlbum() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (params: { name: string; description?: string; photoIds?: string[] }) =>
      albumStorage.createAlbum(params),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: albumKeys.all });
    },
  });
}

/**
 * 更新相簿
 */
export function useUpdateAlbum() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Partial<Omit<AlbumRecord, 'id' | 'createdAt'>> }) =>
      albumStorage.updateAlbum(id, updates),
    onSuccess: (updatedAlbum) => {
      queryClient.invalidateQueries({ queryKey: albumKeys.all });
      queryClient.invalidateQueries({ queryKey: albumKeys.detail(updatedAlbum.id) });
    },
  });
}

/**
 * 刪除相簿
 */
export function useDeleteAlbum() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => albumStorage.deleteAlbum(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: albumKeys.all });
    },
  });
}

/**
 * 新增相片到相簿
 */
export function useAddPhotoToAlbum() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ albumId, photoId }: { albumId: string; photoId: string }) =>
      albumStorage.addPhotoToAlbum(albumId, photoId),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: albumKeys.all });
      queryClient.invalidateQueries({ queryKey: albumKeys.detail(variables.albumId) });
      queryClient.invalidateQueries({ queryKey: albumKeys.byPhoto(variables.photoId) });
    },
  });
}

/**
 * 從相簿移除相片
 */
export function useRemovePhotoFromAlbum() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ albumId, photoId }: { albumId: string; photoId: string }) =>
      albumStorage.removePhotoFromAlbum(albumId, photoId),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: albumKeys.all });
      queryClient.invalidateQueries({ queryKey: albumKeys.detail(variables.albumId) });
      queryClient.invalidateQueries({ queryKey: albumKeys.byPhoto(variables.photoId) });
    },
  });
}
