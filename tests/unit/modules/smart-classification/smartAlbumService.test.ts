/**
 * Smart Album Service Tests
 * 測試智慧相簿建議服務
 */

import { describe, it, expect } from 'vitest';
import { generateAlbumSuggestions, getSuggestionStats } from '@/modules/smart-classification/services/smartAlbumService';
import type { PhotoRecord } from '@/modules/storage/indexeddb/schema';
import type { Tag } from '@/modules/tags/types';

// Helper to create mock photos
const createMockPhoto = (overrides: Partial<PhotoRecord> = {}): PhotoRecord => ({
  id: `photo-${Math.random()}`,
  filename: 'test.jpg',
  mimeType: 'image/jpeg',
  size: 1000000,
  width: 1920,
  height: 1080,
  uploadedAt: Date.now(),
  isFavorite: false,
  tags: [],
  originalFile: new Blob(),
  thumbnail: new Blob(),
  ...overrides,
});

// Helper to create mock tags
const createMockTag = (id: string, name: string): Tag => ({
  id,
  name,
  color: '#000000',
  createdAt: Date.now(),
  photoCount: 0,
});

describe('Smart Album Service', () => {
  describe('generateAlbumSuggestions', () => {
    it('should return empty suggestions when no photos provided', () => {
      const result = generateAlbumSuggestions([], []);

      expect(result.suggestions).toEqual([]);
      expect(result.totalPhotosAnalyzed).toBe(0);
      expect(result.timestamp).toBeDefined();
    });

    it('should suggest travel album for outdoor photos with GPS', () => {
      const outdoorTag = createMockTag('tag-outdoor', '戶外');
      const tags = [outdoorTag];

      const photos: PhotoRecord[] = Array.from({ length: 6 }, (_, i) =>
        createMockPhoto({
          id: `photo-${i}`,
          tags: [outdoorTag.id],
          exif: {
            dateTaken: new Date(2024, 0, i + 1).toISOString(),
            location: { latitude: 25.0 + i * 0.01, longitude: 121.5 + i * 0.01 },
          },
        })
      );

      const result = generateAlbumSuggestions(photos, tags);

      expect(result.suggestions.length).toBeGreaterThan(0);
      const travelSuggestion = result.suggestions.find(s => s.category === 'travel');
      expect(travelSuggestion).toBeDefined();
      expect(travelSuggestion?.photoIds.length).toBeGreaterThanOrEqual(5);
      expect(travelSuggestion?.confidence).toBeGreaterThan(0);
    });

    it('should not suggest travel album with insufficient photos', () => {
      const outdoorTag = createMockTag('tag-outdoor', '戶外');
      const tags = [outdoorTag];

      const photos: PhotoRecord[] = Array.from({ length: 3 }, (_, i) =>
        createMockPhoto({
          id: `photo-${i}`,
          tags: [outdoorTag.id],
          exif: {
            dateTaken: new Date(2024, 0, i + 1).toISOString(),
            location: { latitude: 25.0, longitude: 121.5 },
          },
        })
      );

      const result = generateAlbumSuggestions(photos, tags);

      const travelSuggestion = result.suggestions.find(s => s.category === 'travel');
      expect(travelSuggestion).toBeUndefined();
    });

    it('should suggest food album for food-tagged photos', () => {
      const foodTag = createMockTag('tag-food', '食物');
      const tags = [foodTag];

      const photos: PhotoRecord[] = Array.from({ length: 10 }, (_, i) =>
        createMockPhoto({
          id: `photo-${i}`,
          tags: [foodTag.id],
          exif: {
            dateTaken: new Date(2024, 0, i + 1).toISOString(),
          },
        })
      );

      const result = generateAlbumSuggestions(photos, tags);

      const foodSuggestion = result.suggestions.find(s => s.category === 'food');
      expect(foodSuggestion).toBeDefined();
      expect(foodSuggestion?.albumName).toBe('美食記錄');
      expect(foodSuggestion?.photoIds.length).toBe(10);
      expect(foodSuggestion?.confidence).toBe(0.85);
    });

    it('should suggest nature album for outdoor photos without people', () => {
      const outdoorTag = createMockTag('tag-outdoor', '戶外');
      const tags = [outdoorTag];

      const photos: PhotoRecord[] = Array.from({ length: 12 }, (_, i) =>
        createMockPhoto({
          id: `photo-${i}`,
          tags: [outdoorTag.id],
          exif: {
            dateTaken: new Date(2024, 0, i + 1).toISOString(),
          },
        })
      );

      const result = generateAlbumSuggestions(photos, tags);

      const natureSuggestion = result.suggestions.find(s => s.category === 'nature');
      expect(natureSuggestion).toBeDefined();
      expect(natureSuggestion?.albumName).toBe('自然風景');
      expect(natureSuggestion?.photoIds.length).toBe(12);
      expect(natureSuggestion?.confidence).toBe(0.8);
    });

    it('should not suggest nature album when people are present', () => {
      const outdoorTag = createMockTag('tag-outdoor', '戶外');
      const peopleTag = createMockTag('tag-people', '人像');
      const tags = [outdoorTag, peopleTag];

      const photos: PhotoRecord[] = Array.from({ length: 12 }, (_, i) =>
        createMockPhoto({
          id: `photo-${i}`,
          tags: [outdoorTag.id, peopleTag.id],
        })
      );

      const result = generateAlbumSuggestions(photos, tags);

      const natureSuggestion = result.suggestions.find(s => s.category === 'nature');
      expect(natureSuggestion).toBeUndefined();
    });

    it('should suggest people album', () => {
      const peopleTag = createMockTag('tag-people', '人像');
      const tags = [peopleTag];

      const photos: PhotoRecord[] = Array.from({ length: 11 }, (_, i) =>
        createMockPhoto({
          id: `photo-${i}`,
          tags: [peopleTag.id],
        })
      );

      const result = generateAlbumSuggestions(photos, tags);

      const peopleSuggestion = result.suggestions.find(s => s.category === 'people');
      expect(peopleSuggestion).toBeDefined();
      expect(peopleSuggestion?.albumName).toBe('人物照片');
      expect(peopleSuggestion?.confidence).toBe(0.85);
    });

    it('should suggest night album', () => {
      const nightTag = createMockTag('tag-night', '夜景');
      const tags = [nightTag];

      const photos: PhotoRecord[] = Array.from({ length: 7 }, (_, i) =>
        createMockPhoto({
          id: `photo-${i}`,
          tags: [nightTag.id],
        })
      );

      const result = generateAlbumSuggestions(photos, tags);

      const nightSuggestion = result.suggestions.find(s => s.category === 'night');
      expect(nightSuggestion).toBeDefined();
      expect(nightSuggestion?.albumName).toBe('夜景攝影');
      expect(nightSuggestion?.confidence).toBe(0.75);
    });

    it('should suggest document album', () => {
      const docTag = createMockTag('tag-doc', '文件');
      const tags = [docTag];

      const photos: PhotoRecord[] = Array.from({ length: 6 }, (_, i) =>
        createMockPhoto({
          id: `photo-${i}`,
          tags: [docTag.id],
        })
      );

      const result = generateAlbumSuggestions(photos, tags);

      const docSuggestion = result.suggestions.find(s => s.category === 'document');
      expect(docSuggestion).toBeDefined();
      expect(docSuggestion?.albumName).toBe('文件掃描');
      expect(docSuggestion?.confidence).toBe(0.9);
    });

    it('should sort suggestions by confidence', () => {
      const foodTag = createMockTag('tag-food', '食物');
      const nightTag = createMockTag('tag-night', '夜景');
      const docTag = createMockTag('tag-doc', '文件');
      const tags = [foodTag, nightTag, docTag];

      const photos: PhotoRecord[] = [
        ...Array.from({ length: 10 }, (_, i) =>
          createMockPhoto({ id: `food-${i}`, tags: [foodTag.id] })
        ),
        ...Array.from({ length: 7 }, (_, i) =>
          createMockPhoto({ id: `night-${i}`, tags: [nightTag.id] })
        ),
        ...Array.from({ length: 6 }, (_, i) =>
          createMockPhoto({ id: `doc-${i}`, tags: [docTag.id] })
        ),
      ];

      const result = generateAlbumSuggestions(photos, tags);

      // Should be sorted: document (0.9) > food (0.85) > night (0.75)
      expect(result.suggestions.length).toBe(3);
      expect(result.suggestions[0].category).toBe('document');
      expect(result.suggestions[1].category).toBe('food');
      expect(result.suggestions[2].category).toBe('night');
    });

    it('should group travel photos by date range', () => {
      const outdoorTag = createMockTag('tag-outdoor', '戶外');
      const tags = [outdoorTag];

      // Two separate trips: one in January, one in March (more than 7 days apart)
      const trip1Photos: PhotoRecord[] = Array.from({ length: 6 }, (_, i) =>
        createMockPhoto({
          id: `trip1-${i}`,
          tags: [outdoorTag.id],
          exif: {
            dateTaken: new Date(2024, 0, i + 1).toISOString(), // Jan 1-6
            location: { latitude: 25.0, longitude: 121.5 },
          },
        })
      );

      const trip2Photos: PhotoRecord[] = Array.from({ length: 6 }, (_, i) =>
        createMockPhoto({
          id: `trip2-${i}`,
          tags: [outdoorTag.id],
          exif: {
            dateTaken: new Date(2024, 2, i + 1).toISOString(), // Mar 1-6
            location: { latitude: 35.0, longitude: 139.5 },
          },
        })
      );

      const result = generateAlbumSuggestions([...trip1Photos, ...trip2Photos], tags);

      const travelSuggestions = result.suggestions.filter(s => s.category === 'travel');
      expect(travelSuggestions.length).toBe(2); // Two separate trips
    });

    it('should handle photos with no tags gracefully', () => {
      const photos: PhotoRecord[] = Array.from({ length: 10 }, (_, i) =>
        createMockPhoto({
          id: `photo-${i}`,
          tags: [], // No tags
        })
      );

      const result = generateAlbumSuggestions(photos, []);

      expect(result.suggestions).toEqual([]);
      expect(result.totalPhotosAnalyzed).toBe(10);
    });

    it('should handle mixed categories', () => {
      const foodTag = createMockTag('tag-food', '食物');
      const peopleTag = createMockTag('tag-people', '人像');
      const nightTag = createMockTag('tag-night', '夜景');
      const tags = [foodTag, peopleTag, nightTag];

      const photos: PhotoRecord[] = [
        ...Array.from({ length: 10 }, (_, i) =>
          createMockPhoto({ id: `food-${i}`, tags: [foodTag.id] })
        ),
        ...Array.from({ length: 12 }, (_, i) =>
          createMockPhoto({ id: `people-${i}`, tags: [peopleTag.id] })
        ),
        ...Array.from({ length: 8 }, (_, i) =>
          createMockPhoto({ id: `night-${i}`, tags: [nightTag.id] })
        ),
      ];

      const result = generateAlbumSuggestions(photos, tags);

      expect(result.suggestions.length).toBeGreaterThanOrEqual(3);
      expect(result.totalPhotosAnalyzed).toBe(30);

      const categories = result.suggestions.map(s => s.category);
      expect(categories).toContain('food');
      expect(categories).toContain('people');
      expect(categories).toContain('night');
    });
  });

  describe('getSuggestionStats', () => {
    it('should calculate correct statistics', () => {
      const suggestions = [
        {
          albumName: '旅遊',
          description: '旅行照片',
          photoIds: ['p1', 'p2', 'p3'],
          confidence: 0.9,
          category: 'travel' as const,
          reason: '有GPS',
        },
        {
          albumName: '美食',
          description: '美食照片',
          photoIds: ['p4', 'p5'],
          confidence: 0.85,
          category: 'food' as const,
          reason: '食物標籤',
        },
        {
          albumName: '夜景',
          description: '夜景照片',
          photoIds: ['p2', 'p6'], // p2 is duplicate
          confidence: 0.7,
          category: 'night' as const,
          reason: '夜景標籤',
        },
      ];

      const stats = getSuggestionStats(suggestions);

      expect(stats.totalSuggestions).toBe(3);
      expect(stats.totalPhotos).toBe(6); // Unique photos: p1, p2, p3, p4, p5, p6 (p2 appears in both)
      expect(stats.highConfidenceSuggestions).toBe(2); // >= 0.8

      expect(stats.categoryCounts.get('travel')).toBe(1);
      expect(stats.categoryCounts.get('food')).toBe(1);
      expect(stats.categoryCounts.get('night')).toBe(1);
    });

    it('should handle empty suggestions', () => {
      const stats = getSuggestionStats([]);

      expect(stats.totalSuggestions).toBe(0);
      expect(stats.totalPhotos).toBe(0);
      expect(stats.highConfidenceSuggestions).toBe(0);
      expect(stats.categoryCounts.size).toBe(0);
    });

    it('should count multiple suggestions of same category', () => {
      const suggestions = [
        {
          albumName: '旅遊1',
          description: '',
          photoIds: ['p1'],
          confidence: 0.9,
          category: 'travel' as const,
          reason: '',
        },
        {
          albumName: '旅遊2',
          description: '',
          photoIds: ['p2'],
          confidence: 0.85,
          category: 'travel' as const,
          reason: '',
        },
      ];

      const stats = getSuggestionStats(suggestions);

      expect(stats.categoryCounts.get('travel')).toBe(2);
    });
  });
});
