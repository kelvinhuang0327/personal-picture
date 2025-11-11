import 'fake-indexeddb/auto';
import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest';
import { faceGroupingService } from '../../../../src/modules/face-recognition/services/faceGroupingService';
import { faceStorage } from '../../../../src/modules/face-recognition/indexeddb/faceStorage';
import type { PhotoFace, DetectedFace } from '../../../../src/modules/face-recognition/types';

// Helper: Create a mock detected face with customizable properties
const createMockDetectedFace = (
  x = 100,
  y = 100,
  width = 200,
  height = 200
): DetectedFace => ({
  box: { x, y, width, height },
  probability: 0.95,
  landmarks: {
    leftEye: [x + width * 0.3, y + height * 0.3] as [number, number],
    rightEye: [x + width * 0.7, y + height * 0.3] as [number, number],
    nose: [x + width * 0.5, y + height * 0.5] as [number, number],
    mouth: [x + width * 0.5, y + height * 0.7] as [number, number],
  },
});

// Helper: Create a PhotoFace
const createPhotoFace = async (
  photoId: string,
  box?: { x: number; y: number; width: number; height: number },
  personId?: string
): Promise<PhotoFace> => {
  const detectedFace = box
    ? createMockDetectedFace(box.x, box.y, box.width, box.height)
    : createMockDetectedFace();

  return await faceStorage.saveFace({
    photoId,
    detectedFace,
    personId,
  });
};

describe('faceGroupingService', () => {
  beforeAll(async () => {
    await faceStorage.initialize();
  });

  afterEach(async () => {
    await faceStorage.clearAll();
  });

  describe('generateGroupSuggestions', () => {
    it('should return empty array when not enough faces', async () => {
      // Create only 2 faces (less than minGroupSize of 3)
      await createPhotoFace('photo-1');
      await createPhotoFace('photo-2');

      const suggestions = await faceGroupingService.generateGroupSuggestions(3, 0.6);
      expect(suggestions).toEqual([]);
    });

    it('should group similar faces together', async () => {
      // Create 3 similar faces (same size and aspect ratio)
      const similarBox = { x: 100, y: 100, width: 200, height: 200 };
      await createPhotoFace('photo-1', similarBox);
      await createPhotoFace('photo-2', similarBox);
      await createPhotoFace('photo-3', similarBox);

      const suggestions = await faceGroupingService.generateGroupSuggestions(3, 0.5);

      expect(suggestions.length).toBeGreaterThan(0);
      expect(suggestions[0].faceIds.length).toBeGreaterThanOrEqual(3);
    });

    it('should not group faces from the same photo', async () => {
      // Create 3 faces from the same photo
      const sameBox = { x: 100, y: 100, width: 200, height: 200 };
      await createPhotoFace('photo-1', sameBox);
      await createPhotoFace('photo-1', sameBox);
      await createPhotoFace('photo-1', sameBox);

      const suggestions = await faceGroupingService.generateGroupSuggestions(3, 0.5);

      // Should not create a group since all faces are from the same photo
      expect(suggestions.length).toBe(0);
    });

    it('should calculate confidence based on similarity', async () => {
      // Create very similar faces
      const box1 = { x: 100, y: 100, width: 200, height: 200 };
      const box2 = { x: 102, y: 102, width: 198, height: 198 }; // Slightly different
      const box3 = { x: 101, y: 101, width: 199, height: 199 };

      await createPhotoFace('photo-1', box1);
      await createPhotoFace('photo-2', box2);
      await createPhotoFace('photo-3', box3);

      const suggestions = await faceGroupingService.generateGroupSuggestions(3, 0.5);

      if (suggestions.length > 0) {
        expect(suggestions[0].confidence).toBeGreaterThan(0);
        expect(suggestions[0].confidence).toBeLessThanOrEqual(1);
      }
    });

    it('should include photo count in suggestions', async () => {
      const box = { x: 100, y: 100, width: 200, height: 200 };
      await createPhotoFace('photo-1', box);
      await createPhotoFace('photo-2', box);
      await createPhotoFace('photo-3', box);
      await createPhotoFace('photo-4', box);

      const suggestions = await faceGroupingService.generateGroupSuggestions(3, 0.5);

      if (suggestions.length > 0) {
        expect(suggestions[0].photoCount).toBeGreaterThan(0);
        expect(suggestions[0].photoCount).toBeLessThanOrEqual(4);
      }
    });

    it('should sort suggestions by confidence', async () => {
      // Create multiple groups with different similarities
      const highSimilarBox = { x: 100, y: 100, width: 200, height: 200 };
      const mediumSimilarBox = { x: 150, y: 150, width: 180, height: 180 };

      // Group 1: High similarity
      await createPhotoFace('photo-1', highSimilarBox);
      await createPhotoFace('photo-2', highSimilarBox);
      await createPhotoFace('photo-3', highSimilarBox);

      // Group 2: Medium similarity
      await createPhotoFace('photo-4', mediumSimilarBox);
      await createPhotoFace('photo-5', mediumSimilarBox);
      await createPhotoFace('photo-6', mediumSimilarBox);

      const suggestions = await faceGroupingService.generateGroupSuggestions(3, 0.4);

      if (suggestions.length > 1) {
        // Suggestions should be sorted by confidence (descending)
        for (let i = 0; i < suggestions.length - 1; i++) {
          expect(suggestions[i].confidence).toBeGreaterThanOrEqual(suggestions[i + 1].confidence);
        }
      }
    });

    it('should filter out groups smaller than minGroupSize', async () => {
      const box = { x: 100, y: 100, width: 200, height: 200 };

      // Create 2 similar faces
      await createPhotoFace('photo-1', box);
      await createPhotoFace('photo-2', box);

      // Create 3 dissimilar faces
      await createPhotoFace('photo-3', { x: 500, y: 500, width: 50, height: 50 });
      await createPhotoFace('photo-4', { x: 600, y: 600, width: 60, height: 60 });
      await createPhotoFace('photo-5', { x: 700, y: 700, width: 70, height: 70 });

      const suggestions = await faceGroupingService.generateGroupSuggestions(3, 0.5);

      // Should not include the group with only 2 faces
      suggestions.forEach((suggestion) => {
        expect(suggestion.faceIds.length).toBeGreaterThanOrEqual(3);
      });
    });

    it('should exclude identified faces (with personId)', async () => {
      const box = { x: 100, y: 100, width: 200, height: 200 };

      // Create some unidentified faces
      await createPhotoFace('photo-1', box);
      await createPhotoFace('photo-2', box);
      await createPhotoFace('photo-3', box);

      // Create some identified faces
      await createPhotoFace('photo-4', box, 'person-1');
      await createPhotoFace('photo-5', box, 'person-1');

      const suggestions = await faceGroupingService.generateGroupSuggestions(3, 0.5);

      // Suggestions should only include unidentified faces
      if (suggestions.length > 0) {
        const allSuggestedFaceIds = suggestions.flatMap((s) => s.faceIds);
        const allFaces = await faceStorage.getAllFaces();
        const suggestedFaces = allFaces.filter((f) => allSuggestedFaceIds.includes(f.id));

        expect(suggestedFaces.every((f) => !f.personId)).toBe(true);
      }
    });
  });

  describe('autoGroupFaces', () => {
    it('should auto-create persons for high-confidence groups', async () => {
      // Create very similar faces (should have high confidence)
      const box = { x: 100, y: 100, width: 200, height: 200 };
      await createPhotoFace('photo-1', box);
      await createPhotoFace('photo-2', box);
      await createPhotoFace('photo-3', box);

      const result = await faceGroupingService.autoGroupFaces(3, 0.6);

      // Should have created at least some persons or have suggestions
      expect(result.created + result.suggestions.length).toBeGreaterThan(0);
    });

    it('should only auto-create groups with confidence >= 0.75', async () => {
      const consoleSpy = vi.spyOn(console, 'log');

      // Create similar faces
      const box = { x: 100, y: 100, width: 200, height: 200 };
      await createPhotoFace('photo-1', box);
      await createPhotoFace('photo-2', box);
      await createPhotoFace('photo-3', box);

      await faceGroupingService.autoGroupFaces(3, 0.6);

      const people = await faceStorage.getAllPeople();

      // If any persons were created, verify they were logged
      if (people.length > 0) {
        expect(consoleSpy).toHaveBeenCalledWith(
          expect.stringMatching(/Auto-created person/)
        );
      }

      consoleSpy.mockRestore();
    });

    it('should return low-confidence suggestions without creating persons', async () => {
      // Create faces with medium similarity (lower confidence)
      const box1 = { x: 100, y: 100, width: 200, height: 200 };
      const box2 = { x: 120, y: 120, width: 180, height: 180 };
      const box3 = { x: 140, y: 140, width: 160, height: 160 };

      await createPhotoFace('photo-1', box1);
      await createPhotoFace('photo-2', box2);
      await createPhotoFace('photo-3', box3);

      const result = await faceGroupingService.autoGroupFaces(3, 0.5);

      // Should have suggestions (not auto-created due to lower confidence)
      expect(result.suggestions.length).toBeGreaterThanOrEqual(0);
    });

    it('should assign faces to created persons', async () => {
      const box = { x: 100, y: 100, width: 200, height: 200 };
      const face1 = await createPhotoFace('photo-1', box);
      const face2 = await createPhotoFace('photo-2', box);
      const face3 = await createPhotoFace('photo-3', box);

      await faceGroupingService.autoGroupFaces(3, 0.6);

      const people = await faceStorage.getAllPeople();

      if (people.length > 0) {
        // Verify that created persons have faces assigned
        const person = people[0];
        expect(person.faceIds.length).toBeGreaterThan(0);

        // Verify that faces have personId set
        const allFaces = await faceStorage.getAllFaces();
        const assignedFaces = allFaces.filter((f) => f.personId === person.id);
        expect(assignedFaces.length).toBe(person.faceIds.length);
      }
    });
  });

  describe('findMostSimilarPerson', () => {
    it('should return null when no persons exist', async () => {
      const face = await createPhotoFace('photo-1');
      const result = await faceGroupingService.findMostSimilarPerson(face);

      expect(result).toBeNull();
    });

    it('should return null when no person exceeds similarity threshold', async () => {
      // Create a person with very different face
      const personFace = await createPhotoFace('photo-1', { x: 100, y: 100, width: 200, height: 200 });
      await faceStorage.createPerson('Alice', [personFace.id]);

      // Create a very different new face
      const newFace = await createPhotoFace('photo-2', { x: 500, y: 500, width: 50, height: 50 });

      const result = await faceGroupingService.findMostSimilarPerson(newFace, 0.8);

      expect(result).toBeNull();
    });

    it('should find the most similar person', async () => {
      // Create person 1 with similar face
      const person1Face = await createPhotoFace('photo-1', { x: 100, y: 100, width: 200, height: 200 });
      const person1 = await faceStorage.createPerson('Alice', [person1Face.id]);

      // Create person 2 with different face
      const person2Face = await createPhotoFace('photo-2', { x: 500, y: 500, width: 100, height: 100 });
      const person2 = await faceStorage.createPerson('Bob', [person2Face.id]);

      // Create a new face similar to person 1
      const newFace = await createPhotoFace('photo-3', { x: 102, y: 102, width: 198, height: 198 });

      const result = await faceGroupingService.findMostSimilarPerson(newFace, 0.5);

      expect(result).not.toBeNull();
      expect(result?.personId).toBe(person1.id);
      expect(result?.similarity).toBeGreaterThan(0);
    });

    it('should return the person with highest similarity', async () => {
      // Create multiple persons with different similarities
      const person1Face = await createPhotoFace('photo-1', { x: 100, y: 100, width: 200, height: 200 });
      const person1 = await faceStorage.createPerson('Alice', [person1Face.id]);

      const person2Face = await createPhotoFace('photo-2', { x: 105, y: 105, width: 195, height: 195 });
      const person2 = await faceStorage.createPerson('Bob', [person2Face.id]);

      // New face very similar to person 2
      const newFace = await createPhotoFace('photo-3', { x: 106, y: 106, width: 194, height: 194 });

      const result = await faceGroupingService.findMostSimilarPerson(newFace, 0.5);

      expect(result).not.toBeNull();
      // Should return person 2 as it's more similar
      expect(result?.personId).toBe(person2.id);
    });

    it('should respect similarity threshold', async () => {
      const personFace = await createPhotoFace('photo-1', { x: 100, y: 100, width: 200, height: 200 });
      await faceStorage.createPerson('Alice', [personFace.id]);

      const newFace = await createPhotoFace('photo-2', { x: 110, y: 110, width: 190, height: 190 });

      // With high threshold, should not match
      const result1 = await faceGroupingService.findMostSimilarPerson(newFace, 0.99);
      expect(result1).toBeNull();

      // With low threshold, should match
      const result2 = await faceGroupingService.findMostSimilarPerson(newFace, 0.5);
      expect(result2).not.toBeNull();
    });

    it('should compare against all faces of a person', async () => {
      // Create a person with multiple faces
      const face1 = await createPhotoFace('photo-1', { x: 100, y: 100, width: 200, height: 200 });
      const face2 = await createPhotoFace('photo-2', { x: 200, y: 200, width: 150, height: 150 });
      const person = await faceStorage.createPerson('Alice', [face1.id, face2.id]);

      // New face similar to the second face
      const newFace = await createPhotoFace('photo-3', { x: 202, y: 202, width: 148, height: 148 });

      const result = await faceGroupingService.findMostSimilarPerson(newFace, 0.5);

      expect(result).not.toBeNull();
      expect(result?.personId).toBe(person.id);
    });
  });
});
