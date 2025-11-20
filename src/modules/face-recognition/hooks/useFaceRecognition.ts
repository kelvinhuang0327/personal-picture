/**
 * Face Recognition React Query Hooks
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { faceRecognitionService } from '../services/faceRecognitionService';
import { faceGroupingService } from '../services/faceGroupingService';
import { faceStorage } from '../indexeddb/faceStorage';
import type { Person, PhotoFace, FaceRecognitionResult } from '../types';

const QUERY_KEYS = {
  PEOPLE: ['face-recognition', 'people'],
  FACES: ['face-recognition', 'faces'],
  PHOTO_FACES: (photoId: string) => ['face-recognition', 'photo-faces', photoId],
  UNIDENTIFIED_FACES: ['face-recognition', 'unidentified-faces'],
  GROUP_SUGGESTIONS: ['face-recognition', 'group-suggestions'],
};

/**
 * 取得所有人物
 */
export function usePeople() {
  return useQuery({
    queryKey: QUERY_KEYS.PEOPLE,
    queryFn: async () => {
      await faceStorage.initialize();
      return faceStorage.getAllPeople();
    },
  });
}

/**
 * 取得照片的人臉
 */
export function usePhotoFaces(photoId: string) {
  return useQuery({
    queryKey: QUERY_KEYS.PHOTO_FACES(photoId),
    queryFn: async () => {
      await faceStorage.initialize();
      return faceStorage.getFacesByPhotoId(photoId);
    },
  });
}

/**
 * 取得未識別的人臉
 */
export function useUnidentifiedFaces() {
  return useQuery({
    queryKey: QUERY_KEYS.UNIDENTIFIED_FACES,
    queryFn: async () => {
      await faceStorage.initialize();
      return faceStorage.getUnidentifiedFaces();
    },
  });
}

/**
 * 取得分組建議
 */
export function useGroupSuggestions() {
  return useQuery({
    queryKey: QUERY_KEYS.GROUP_SUGGESTIONS,
    queryFn: async () => {
      return faceGroupingService.generateGroupSuggestions(3, 0.6);
    },
    staleTime: 5 * 60 * 1000, // 5 分鐘
  });
}

/**
 * 建立人物
 */
export function useCreatePerson() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ name, faceIds }: { name: string; faceIds: string[] }) => {
      await faceStorage.initialize();
      return faceStorage.createPerson(name, faceIds);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PEOPLE });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.UNIDENTIFIED_FACES });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.GROUP_SUGGESTIONS });
    },
  });
}

/**
 * 更新人物
 */
export function useUpdatePerson() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      personId,
      updates,
    }: {
      personId: string;
      updates: Partial<Omit<Person, 'id' | 'createdAt'>>;
    }) => {
      await faceStorage.initialize();
      return faceStorage.updatePerson(personId, updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PEOPLE });
    },
  });
}

/**
 * 刪除人物
 */
export function useDeletePerson() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (personId: string) => {
      await faceStorage.initialize();
      return faceStorage.deletePerson(personId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PEOPLE });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.UNIDENTIFIED_FACES });
    },
  });
}

/**
 * 新增臉部到人物
 */
export function useAddFaceToPerson() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ personId, faceId }: { personId: string; faceId: string }) => {
      await faceStorage.initialize();
      return faceStorage.addFaceToPerson(personId, faceId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PEOPLE });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.UNIDENTIFIED_FACES });
    },
  });
}

/**
 * 從人物移除臉部
 */
export function useRemoveFaceFromPerson() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ personId, faceId }: { personId: string; faceId: string }) => {
      await faceStorage.initialize();
      return faceStorage.removeFaceFromPerson(personId, faceId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PEOPLE });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.UNIDENTIFIED_FACES });
    },
  });
}

/**
 * 檢測照片中的人臉
 */
export function useDetectFaces() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ blob, photoId }: { blob: Blob; photoId: string }) => {
      return faceRecognitionService.detectFacesFromBlob(blob, photoId);
    },
    onSuccess: async (result: FaceRecognitionResult) => {
      // 儲存檢測到的人臉
      if (result.faces.length > 0) {
        await faceStorage.initialize();
        await faceStorage.saveFaces(
          result.faces.map((face) => ({
            photoId: result.photoId,
            detectedFace: face,
          }))
        );
      }

      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PHOTO_FACES(result.photoId) });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.UNIDENTIFIED_FACES });
    },
  });
}

/**
 * 批次檢測人臉
 */
export function useBatchDetectFaces() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (images: { blob: Blob; photoId: string }[]) => {
      return faceRecognitionService.detectFacesBatch(images);
    },
    onSuccess: async (results: FaceRecognitionResult[]) => {
      // 批次儲存所有檢測到的人臉
      await faceStorage.initialize();

      for (const result of results) {
        if (result.faces.length > 0) {
          await faceStorage.saveFaces(
            result.faces.map((face) => ({
              photoId: result.photoId,
              detectedFace: face,
            }))
          );
        }
      }

      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.FACES });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.UNIDENTIFIED_FACES });
    },
  });
}

/**
 * 自動分組人臉
 */
export function useAutoGroupFaces() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      return faceGroupingService.autoGroupFaces(3, 0.6);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PEOPLE });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.UNIDENTIFIED_FACES });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.GROUP_SUGGESTIONS });
    },
  });
}
