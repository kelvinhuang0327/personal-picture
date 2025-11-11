/**
 * People Management Hooks
 * React hooks for managing people (identified faces)
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { faceStorage } from '../indexeddb/faceStorage';
import { faceGroupingService } from '../services/faceGroupingService';
import type { Person, FaceGroupSuggestion } from '../types';

/**
 * 取得所有人物
 */
export function usePeople() {
  return useQuery({
    queryKey: ['people'],
    queryFn: async () => {
      await faceStorage.initialize();
      return faceStorage.getAllPeople();
    },
  });
}

/**
 * 取得單一人物
 */
export function usePerson(personId: string) {
  return useQuery({
    queryKey: ['person', personId],
    queryFn: async () => {
      await faceStorage.initialize();
      return faceStorage.getPerson(personId);
    },
    enabled: !!personId,
  });
}

/**
 * 取得人物的所有臉部
 */
export function usePersonFaces(personId: string) {
  return useQuery({
    queryKey: ['personFaces', personId],
    queryFn: async () => {
      await faceStorage.initialize();
      return faceStorage.getPersonFaces(personId);
    },
    enabled: !!personId,
  });
}

/**
 * 取得所有未識別的臉部
 */
export function useUnidentifiedFaces() {
  return useQuery({
    queryKey: ['unidentifiedFaces'],
    queryFn: async () => {
      await faceStorage.initialize();
      return faceStorage.getUnidentifiedFaces();
    },
  });
}

/**
 * 取得分組建議
 */
export function useGroupSuggestions(minGroupSize: number = 3, similarityThreshold: number = 0.6) {
  return useQuery({
    queryKey: ['groupSuggestions', minGroupSize, similarityThreshold],
    queryFn: async () => {
      return faceGroupingService.generateGroupSuggestions(minGroupSize, similarityThreshold);
    },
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
      queryClient.invalidateQueries({ queryKey: ['people'] });
      queryClient.invalidateQueries({ queryKey: ['unidentifiedFaces'] });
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
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['people'] });
      queryClient.invalidateQueries({ queryKey: ['person', variables.personId] });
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
      queryClient.invalidateQueries({ queryKey: ['people'] });
      queryClient.invalidateQueries({ queryKey: ['unidentifiedFaces'] });
    },
  });
}

/**
 * 將臉部加入人物
 */
export function useAddFaceToPerson() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ personId, faceId }: { personId: string; faceId: string }) => {
      await faceStorage.initialize();
      return faceStorage.addFaceToPerson(personId, faceId);
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['people'] });
      queryClient.invalidateQueries({ queryKey: ['person', variables.personId] });
      queryClient.invalidateQueries({ queryKey: ['personFaces', variables.personId] });
      queryClient.invalidateQueries({ queryKey: ['unidentifiedFaces'] });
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
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['people'] });
      queryClient.invalidateQueries({ queryKey: ['person', variables.personId] });
      queryClient.invalidateQueries({ queryKey: ['personFaces', variables.personId] });
      queryClient.invalidateQueries({ queryKey: ['unidentifiedFaces'] });
    },
  });
}

/**
 * 自動分組（建立高信心度的人物）
 */
export function useAutoGroupFaces() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      minGroupSize = 3,
      similarityThreshold = 0.6,
    }: {
      minGroupSize?: number;
      similarityThreshold?: number;
    } = {}) => {
      return faceGroupingService.autoGroupFaces(minGroupSize, similarityThreshold);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['people'] });
      queryClient.invalidateQueries({ queryKey: ['unidentifiedFaces'] });
      queryClient.invalidateQueries({ queryKey: ['groupSuggestions'] });
    },
  });
}
