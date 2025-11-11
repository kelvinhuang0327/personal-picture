/**
 * Memory Service Tests
 * 測試回憶牆服務功能
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  generateOnThisDayMemories,
  generateYearReview,
  getAvailableYears,
} from '@/modules/memories/services/memoryService';
import type { PhotoRecord } from '@/modules/storage/indexeddb/schema';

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

describe('Memory Service', () => {
  // Mock current date to ensure consistent test results
  beforeEach(() => {
    vi.setSystemTime(new Date('2025-11-06T12:00:00Z'));
  });

  describe('generateOnThisDayMemories', () => {
    it('should return empty array when no photos provided', () => {
      const memories = generateOnThisDayMemories([]);

      expect(memories).toEqual([]);
    });

    it('should find photos from same day in previous years', () => {
      // Current mocked date: Nov 6, 2025
      const photos: PhotoRecord[] = [
        createMockPhoto({
          id: 'p1',
          exif: {
            dateTaken: new Date('2024-11-06T10:00:00Z').toISOString(), // 1 year ago
          },
        }),
        createMockPhoto({
          id: 'p2',
          exif: {
            dateTaken: new Date('2023-11-06T15:00:00Z').toISOString(), // 2 years ago
          },
        }),
        createMockPhoto({
          id: 'p3',
          exif: {
            dateTaken: new Date('2025-11-06T08:00:00Z').toISOString(), // Same year (should not appear)
          },
        }),
        createMockPhoto({
          id: 'p4',
          exif: {
            dateTaken: new Date('2024-11-05T10:00:00Z').toISOString(), // Wrong day
          },
        }),
      ];

      const memories = generateOnThisDayMemories(photos);

      expect(memories.length).toBe(2); // 2024 and 2023
      expect(memories[0].yearsAgo).toBe(1);
      expect(memories[0].photos.length).toBe(1);
      expect(memories[0].photos[0].id).toBe('p1');

      expect(memories[1].yearsAgo).toBe(2);
      expect(memories[1].photos.length).toBe(1);
      expect(memories[1].photos[0].id).toBe('p2');
    });

    it('should group multiple photos from same year', () => {
      // Current date is Nov 6, 2025 12:00 UTC
      // In local time this might be different, but let's use the local date components
      const today = new Date('2025-11-06T12:00:00Z');
      const lastYear = new Date('2024-11-06T10:00:00Z');

      const photos: PhotoRecord[] = [
        createMockPhoto({
          id: 'p1',
          exif: {
            dateTaken: new Date('2024-11-06T10:00:00Z').toISOString(),
          },
        }),
        createMockPhoto({
          id: 'p2',
          exif: {
            dateTaken: new Date('2024-11-06T15:00:00Z').toISOString(),
          },
        }),
        createMockPhoto({
          id: 'p3',
          exif: {
            dateTaken: new Date('2024-11-06T20:00:00Z').toISOString(),
          },
        }),
      ];

      const memories = generateOnThisDayMemories(photos);

      expect(memories.length).toBeGreaterThanOrEqual(1);
      if (memories.length > 0) {
        expect(memories[0].yearsAgo).toBe(1);
        expect(memories[0].photos.length).toBeGreaterThanOrEqual(2);
        const photoIds = memories[0].photos.map(p => p.id);
        expect(photoIds).toContain('p1');
        expect(photoIds).toContain('p2');
      }
    });

    it('should sort memories by years ago (ascending)', () => {
      const photos: PhotoRecord[] = [
        createMockPhoto({
          id: 'p1',
          exif: {
            dateTaken: new Date('2020-11-06T10:00:00Z').toISOString(), // 5 years ago
          },
        }),
        createMockPhoto({
          id: 'p2',
          exif: {
            dateTaken: new Date('2023-11-06T10:00:00Z').toISOString(), // 2 years ago
          },
        }),
        createMockPhoto({
          id: 'p3',
          exif: {
            dateTaken: new Date('2024-11-06T10:00:00Z').toISOString(), // 1 year ago
          },
        }),
      ];

      const memories = generateOnThisDayMemories(photos);

      expect(memories.length).toBe(3);
      expect(memories[0].yearsAgo).toBe(1);
      expect(memories[1].yearsAgo).toBe(2);
      expect(memories[2].yearsAgo).toBe(5);
    });

    it('should sort photos within each memory by time', () => {
      const photos: PhotoRecord[] = [
        createMockPhoto({
          id: 'p3',
          exif: {
            dateTaken: new Date('2024-11-06T20:00:00Z').toISOString(),
          },
        }),
        createMockPhoto({
          id: 'p1',
          exif: {
            dateTaken: new Date('2024-11-06T08:00:00Z').toISOString(),
          },
        }),
        createMockPhoto({
          id: 'p2',
          exif: {
            dateTaken: new Date('2024-11-06T15:00:00Z').toISOString(),
          },
        }),
      ];

      const memories = generateOnThisDayMemories(photos);

      expect(memories.length).toBeGreaterThanOrEqual(1);
      if (memories.length > 0) {
        const photoIds = memories[0].photos.map(p => p.id);
        // Should be sorted by time (ascending)
        const p1Index = photoIds.indexOf('p1');
        const p2Index = photoIds.indexOf('p2');
        if (p1Index >= 0 && p2Index >= 0) {
          expect(p1Index).toBeLessThan(p2Index); // p1 (08:00) should come before p2 (15:00)
        }
      }
    });

    it('should handle photos without EXIF dates', () => {
      const now = Date.now();
      const photos: PhotoRecord[] = [
        createMockPhoto({
          id: 'p1',
          uploadedAt: now,
          exif: undefined, // No EXIF
        }),
        createMockPhoto({
          id: 'p2',
          exif: {
            dateTaken: new Date('2024-11-06T10:00:00Z').toISOString(),
          },
        }),
      ];

      const memories = generateOnThisDayMemories(photos);

      // Only p2 should be included (has EXIF date on Nov 6)
      expect(memories.length).toBe(1);
      expect(memories[0].photos[0].id).toBe('p2');
    });

    it('should generate correct memory metadata', () => {
      const photos: PhotoRecord[] = [
        createMockPhoto({
          id: 'p1',
          exif: {
            dateTaken: new Date('2024-11-06T10:00:00Z').toISOString(),
          },
        }),
      ];

      const memories = generateOnThisDayMemories(photos);

      expect(memories[0]).toMatchObject({
        type: 'on-this-day',
        title: '1 年前的今天',
        yearsAgo: 1,
      });
      expect(memories[0].id).toBeDefined();
      expect(memories[0].createdAt).toBeDefined();
      expect(memories[0].originalDate).toEqual(new Date(2024, 10, 6)); // Month is 0-indexed
    });
  });

  describe('generateYearReview', () => {
    it('should return null when no photos for the year', () => {
      const photos: PhotoRecord[] = [
        createMockPhoto({
          id: 'p1',
          exif: {
            dateTaken: new Date('2023-06-15T10:00:00Z').toISOString(),
          },
        }),
      ];

      const review = generateYearReview(photos, 2024);

      expect(review).toBeNull();
    });

    it('should generate year review with correct stats', () => {
      const tag1 = 'tag-1';
      const tag2 = 'tag-2';
      const tag3 = 'tag-3';

      const photos: PhotoRecord[] = [
        createMockPhoto({
          id: 'p1',
          tags: [tag1, tag2],
          isFavorite: true,
          exif: {
            dateTaken: new Date('2024-01-15T10:00:00Z').toISOString(),
          },
        }),
        createMockPhoto({
          id: 'p2',
          tags: [tag1],
          isFavorite: false,
          exif: {
            dateTaken: new Date('2024-03-20T10:00:00Z').toISOString(),
          },
        }),
        createMockPhoto({
          id: 'p3',
          tags: [tag1, tag2, tag3],
          isFavorite: true,
          exif: {
            dateTaken: new Date('2024-06-10T10:00:00Z').toISOString(),
          },
        }),
        createMockPhoto({
          id: 'p4',
          tags: [],
          isFavorite: false,
          exif: {
            dateTaken: new Date('2023-12-31T10:00:00Z').toISOString(), // Wrong year
          },
        }),
      ];

      const review = generateYearReview(photos, 2024);

      expect(review).not.toBeNull();
      expect(review!.type).toBe('year-review');
      expect(review!.title).toBe('2024 年度回顧');
      expect(review!.year).toBe(2024);
      expect(review!.photos.length).toBe(3);
      expect(review!.stats.totalPhotos).toBe(3);
      expect(review!.stats.favoriteCount).toBe(2);
    });

    it('should calculate top tags correctly', () => {
      const tag1 = 'tag-1';
      const tag2 = 'tag-2';
      const tag3 = 'tag-3';

      const photos: PhotoRecord[] = [
        createMockPhoto({
          tags: [tag1, tag2],
          exif: {
            dateTaken: new Date('2024-01-01T10:00:00Z').toISOString(),
          },
        }),
        createMockPhoto({
          tags: [tag1, tag3],
          exif: {
            dateTaken: new Date('2024-02-01T10:00:00Z').toISOString(),
          },
        }),
        createMockPhoto({
          tags: [tag1, tag2, tag3],
          exif: {
            dateTaken: new Date('2024-03-01T10:00:00Z').toISOString(),
          },
        }),
        createMockPhoto({
          tags: [tag2],
          exif: {
            dateTaken: new Date('2024-04-01T10:00:00Z').toISOString(),
          },
        }),
      ];

      const review = generateYearReview(photos, 2024);

      expect(review!.stats.topTags.length).toBeGreaterThan(0);
      // tag1: 3, tag2: 3, tag3: 2
      expect(review!.stats.topTags[0]).toMatchObject({ tag: tag1, count: 3 });
    });

    it('should limit top tags to 5', () => {
      const photos: PhotoRecord[] = [
        createMockPhoto({
          tags: ['t1', 't2', 't3', 't4', 't5', 't6', 't7'],
          exif: {
            dateTaken: new Date('2024-01-01T10:00:00Z').toISOString(),
          },
        }),
      ];

      const review = generateYearReview(photos, 2024);

      expect(review!.stats.topTags.length).toBeLessThanOrEqual(5);
    });

    it('should sort photos by date', () => {
      const photos: PhotoRecord[] = [
        createMockPhoto({
          id: 'p3',
          exif: {
            dateTaken: new Date('2024-12-31T10:00:00Z').toISOString(),
          },
        }),
        createMockPhoto({
          id: 'p1',
          exif: {
            dateTaken: new Date('2024-01-01T10:00:00Z').toISOString(),
          },
        }),
        createMockPhoto({
          id: 'p2',
          exif: {
            dateTaken: new Date('2024-06-15T10:00:00Z').toISOString(),
          },
        }),
      ];

      const review = generateYearReview(photos, 2024);

      expect(review!.photos.map(p => p.id)).toEqual(['p1', 'p2', 'p3']);
    });

    it('should use uploadedAt for photos without EXIF dates', () => {
      const jan1 = new Date('2024-01-01T10:00:00Z').getTime();
      const jun15 = new Date('2024-06-15T10:00:00Z').getTime();

      const photos: PhotoRecord[] = [
        createMockPhoto({
          id: 'p2',
          uploadedAt: jun15,
          exif: undefined,
        }),
        createMockPhoto({
          id: 'p1',
          uploadedAt: jan1,
          exif: undefined,
        }),
      ];

      const review = generateYearReview(photos, 2024);

      expect(review!.photos.map(p => p.id)).toEqual(['p1', 'p2']);
    });

    it('should generate correct metadata', () => {
      const photos: PhotoRecord[] = [
        createMockPhoto({
          exif: {
            dateTaken: new Date('2024-01-01T10:00:00Z').toISOString(),
          },
        }),
      ];

      const review = generateYearReview(photos, 2024);

      expect(review).toMatchObject({
        type: 'year-review',
        title: '2024 年度回顧',
        description: '回顧 2024 年的精彩時刻',
        year: 2024,
      });
      expect(review!.id).toBeDefined();
      expect(review!.createdAt).toBeDefined();
    });
  });

  describe('getAvailableYears', () => {
    it('should return empty array when no photos provided', () => {
      const years = getAvailableYears([]);

      expect(years).toEqual([]);
    });

    it('should extract unique years from EXIF dates', () => {
      const photos: PhotoRecord[] = [
        createMockPhoto({
          exif: {
            dateTaken: new Date('2024-01-01T10:00:00Z').toISOString(),
          },
        }),
        createMockPhoto({
          exif: {
            dateTaken: new Date('2023-06-15T10:00:00Z').toISOString(),
          },
        }),
        createMockPhoto({
          exif: {
            dateTaken: new Date('2024-12-31T10:00:00Z').toISOString(), // Duplicate 2024
          },
        }),
        createMockPhoto({
          exif: {
            dateTaken: new Date('2022-03-20T10:00:00Z').toISOString(),
          },
        }),
      ];

      const years = getAvailableYears(photos);

      expect(years).toEqual([2024, 2023, 2022]);
    });

    it('should use uploadedAt for photos without EXIF dates', () => {
      const photos: PhotoRecord[] = [
        createMockPhoto({
          uploadedAt: new Date('2024-01-01T10:00:00Z').getTime(),
          exif: undefined,
        }),
        createMockPhoto({
          uploadedAt: new Date('2023-06-15T10:00:00Z').getTime(),
          exif: undefined,
        }),
      ];

      const years = getAvailableYears(photos);

      expect(years).toEqual([2024, 2023]);
    });

    it('should sort years in descending order', () => {
      const photos: PhotoRecord[] = [
        createMockPhoto({
          exif: {
            dateTaken: new Date('2020-01-01T10:00:00Z').toISOString(),
          },
        }),
        createMockPhoto({
          exif: {
            dateTaken: new Date('2024-01-01T10:00:00Z').toISOString(),
          },
        }),
        createMockPhoto({
          exif: {
            dateTaken: new Date('2022-01-01T10:00:00Z').toISOString(),
          },
        }),
      ];

      const years = getAvailableYears(photos);

      expect(years).toEqual([2024, 2022, 2020]);
    });

    it('should handle mixed EXIF and uploadedAt dates', () => {
      const photos: PhotoRecord[] = [
        createMockPhoto({
          exif: {
            dateTaken: new Date('2024-01-01T10:00:00Z').toISOString(),
          },
        }),
        createMockPhoto({
          uploadedAt: new Date('2023-06-15T10:00:00Z').getTime(),
          exif: undefined,
        }),
      ];

      const years = getAvailableYears(photos);

      expect(years).toEqual([2024, 2023]);
    });
  });
});
