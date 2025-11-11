/**
 * Face Recognition Hooks Tests
 * 測試人臉識別 React Query hooks
 */

import 'fake-indexeddb/auto';
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode } from 'react';
import {
  usePeople,
  usePhotoFaces,
  useUnidentifiedFaces,
  useCreatePerson,
  useUpdatePerson,
  useDeletePerson,
  useAddFaceToPerson,
  useRemoveFaceFromPerson,
} from '../../../../src/modules/face-recognition/hooks/useFaceRecognition';
import { faceStorage } from '../../../../src/modules/face-recognition/indexeddb/faceStorage';
import type { DetectedFace } from '../../../../src/modules/face-recognition/types';

// Create a QueryClient for testing
const createTestQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
      },
      mutations: {
        retry: false,
      },
    },
  });

// Wrapper component for React Query
const createWrapper = () => {
  const queryClient = createTestQueryClient();
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

// Helper: Create a mock detected face
const createMockDetectedFace = (): DetectedFace => ({
  box: { x: 100, y: 100, width: 200, height: 200 },
  probability: 0.95,
  landmarks: {
    leftEye: [150, 150],
    rightEye: [250, 150],
    nose: [200, 200],
    mouth: [200, 250],
  },
});

describe('Face Recognition Hooks', () => {
  beforeAll(async () => {
    await faceStorage.initialize();
  });

  afterEach(async () => {
    await faceStorage.clearAll();
  });

  describe('usePeople', () => {
    it('should fetch all people', async () => {
      // Create test data
      await faceStorage.createPerson('Alice');
      await faceStorage.createPerson('Bob');

      const { result } = renderHook(() => usePeople(), {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toBeDefined();
      expect(result.current.data?.length).toBe(2);
    });

    it('should return empty array when no people exist', async () => {
      const { result } = renderHook(() => usePeople(), {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toEqual([]);
    });
  });

  describe('usePhotoFaces', () => {
    it('should fetch faces for a specific photo', async () => {
      // Create test data
      await faceStorage.saveFace({
        photoId: 'photo-1',
        detectedFace: createMockDetectedFace(),
      });
      await faceStorage.saveFace({
        photoId: 'photo-1',
        detectedFace: createMockDetectedFace(),
      });
      await faceStorage.saveFace({
        photoId: 'photo-2',
        detectedFace: createMockDetectedFace(),
      });

      const { result } = renderHook(() => usePhotoFaces('photo-1'), {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data?.length).toBe(2);
    });

    it('should return empty array for photo with no faces', async () => {
      const { result } = renderHook(() => usePhotoFaces('photo-nonexistent'), {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toEqual([]);
    });
  });

  describe('useUnidentifiedFaces', () => {
    it('should fetch only unidentified faces', async () => {
      // Create unidentified faces
      await faceStorage.saveFace({
        photoId: 'photo-1',
        detectedFace: createMockDetectedFace(),
      });
      await faceStorage.saveFace({
        photoId: 'photo-2',
        detectedFace: createMockDetectedFace(),
      });

      // Create identified face
      const identifiedFace = await faceStorage.saveFace({
        photoId: 'photo-3',
        detectedFace: createMockDetectedFace(),
      });
      await faceStorage.createPerson('Alice', [identifiedFace.id]);

      const { result } = renderHook(() => useUnidentifiedFaces(), {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data?.length).toBe(2);
      expect(result.current.data?.every((f) => !f.personId)).toBe(true);
    });
  });

  describe('useCreatePerson', () => {
    it('should create a new person', async () => {
      const { result } = renderHook(() => useCreatePerson(), {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(result.current).toBeDefined();
      });

      result.current.mutate({
        name: 'Charlie',
        faceIds: [],
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      const people = await faceStorage.getAllPeople();
      expect(people.length).toBe(1);
      expect(people[0].name).toBe('Charlie');
    });

    it('should create person with face IDs', async () => {
      const face = await faceStorage.saveFace({
        photoId: 'photo-1',
        detectedFace: createMockDetectedFace(),
      });

      const { result } = renderHook(() => useCreatePerson(), {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(result.current).toBeDefined();
      });

      result.current.mutate({
        name: 'Dave',
        faceIds: [face.id],
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      const people = await faceStorage.getAllPeople();
      expect(people[0].faceIds).toContain(face.id);
    });
  });

  describe('useUpdatePerson', () => {
    it('should update person name', async () => {
      const person = await faceStorage.createPerson('Eve');

      const { result } = renderHook(() => useUpdatePerson(), {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(result.current).toBeDefined();
      });

      result.current.mutate({
        personId: person.id,
        updates: { name: 'Eve Smith' },
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      const updatedPerson = await faceStorage.getPerson(person.id);
      expect(updatedPerson?.name).toBe('Eve Smith');
    });
  });

  describe('useDeletePerson', () => {
    it('should delete a person', async () => {
      const person = await faceStorage.createPerson('Frank');

      const { result } = renderHook(() => useDeletePerson(), {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(result.current).toBeDefined();
      });

      result.current.mutate(person.id);

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      const people = await faceStorage.getAllPeople();
      expect(people.length).toBe(0);
    });

    it('should unlink faces when deleting person', async () => {
      const face = await faceStorage.saveFace({
        photoId: 'photo-1',
        detectedFace: createMockDetectedFace(),
      });
      const person = await faceStorage.createPerson('Grace', [face.id]);

      const { result } = renderHook(() => useDeletePerson(), {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(result.current).toBeDefined();
      });

      result.current.mutate(person.id);

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      const faces = await faceStorage.getAllFaces();
      expect(faces[0].personId).toBeUndefined();
    });
  });

  describe('useAddFaceToPerson', () => {
    it('should add face to person', async () => {
      const person = await faceStorage.createPerson('Henry');
      const face = await faceStorage.saveFace({
        photoId: 'photo-1',
        detectedFace: createMockDetectedFace(),
      });

      const { result } = renderHook(() => useAddFaceToPerson(), {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(result.current).toBeDefined();
      });

      result.current.mutate({
        personId: person.id,
        faceId: face.id,
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      const updatedPerson = await faceStorage.getPerson(person.id);
      expect(updatedPerson?.faceIds).toContain(face.id);

      const updatedFace = (await faceStorage.getAllFaces()).find((f) => f.id === face.id);
      expect(updatedFace?.personId).toBe(person.id);
    });
  });

  describe('useRemoveFaceFromPerson', () => {
    it('should remove face from person', async () => {
      const face = await faceStorage.saveFace({
        photoId: 'photo-1',
        detectedFace: createMockDetectedFace(),
      });
      const person = await faceStorage.createPerson('Iris', [face.id]);

      const { result } = renderHook(() => useRemoveFaceFromPerson(), {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(result.current).toBeDefined();
      });

      result.current.mutate({
        personId: person.id,
        faceId: face.id,
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      const updatedPerson = await faceStorage.getPerson(person.id);
      expect(updatedPerson?.faceIds).not.toContain(face.id);

      const updatedFace = (await faceStorage.getAllFaces()).find((f) => f.id === face.id);
      expect(updatedFace?.personId).toBeUndefined();
    });
  });
});
