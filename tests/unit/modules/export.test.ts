/**
 * Export Module Tests
 * 測試匯出模組的核心功能
 */

import { describe, it, expect } from 'vitest';
import { toExportItem, estimateExportSize, formatFileSize } from '@/modules/export';
import type { PhotoRecord } from '@/modules/storage/indexeddb/schema';

describe('Export Module', () => {
  describe('toExportItem', () => {
    it('should convert PhotoRecord to ExportItem', () => {
      const mockPhoto: PhotoRecord = {
        id: 'photo-123',
        fileName: 'vacation.jpg',
        file: new Blob(['test'], { type: 'image/jpeg' }),
        thumbnail: new Blob(['thumb'], { type: 'image/jpeg' }),
        mimeType: 'image/jpeg',
        width: 1920,
        height: 1080,
        fileSize: 2048,
        uploadedAt: 1234567890000,
        tags: ['summer', 'beach'],
        isFavorite: true,
      };

      const tags = ['summer', 'beach', 'vacation'];
      const exportItem = toExportItem(mockPhoto, tags);

      expect(exportItem.id).toBe('photo-123');
      expect(exportItem.fileName).toBe('vacation.jpg');
      expect(exportItem.file).toBe(mockPhoto.file);
      expect(exportItem.mimeType).toBe('image/jpeg');
      expect(exportItem.uploadedAt).toBe(1234567890000);
      expect(exportItem.tags).toEqual(tags);
    });

    it('should handle photos without tags', () => {
      const mockPhoto: PhotoRecord = {
        id: 'photo-456',
        fileName: 'test.jpg',
        file: new Blob(['test'], { type: 'image/jpeg' }),
        thumbnail: new Blob(['thumb'], { type: 'image/jpeg' }),
        mimeType: 'image/jpeg',
        width: 1920,
        height: 1080,
        fileSize: 1024,
        uploadedAt: Date.now(),
        tags: [],
        isFavorite: false,
      };

      const exportItem = toExportItem(mockPhoto);

      expect(exportItem.tags).toBeUndefined();
    });
  });

  describe('estimateExportSize', () => {
    it('should calculate total size of export items', () => {
      const items = [
        {
          id: '1',
          fileName: 'a.jpg',
          file: new Blob(['x'.repeat(1000)]),
          mimeType: 'image/jpeg',
          uploadedAt: Date.now(),
        },
        {
          id: '2',
          fileName: 'b.jpg',
          file: new Blob(['x'.repeat(2000)]),
          mimeType: 'image/jpeg',
          uploadedAt: Date.now(),
        },
        {
          id: '3',
          fileName: 'c.jpg',
          file: new Blob(['x'.repeat(3000)]),
          mimeType: 'image/jpeg',
          uploadedAt: Date.now(),
        },
      ];

      const totalSize = estimateExportSize(items);
      expect(totalSize).toBe(6000);
    });

    it('should return 0 for empty array', () => {
      const totalSize = estimateExportSize([]);
      expect(totalSize).toBe(0);
    });
  });

  describe('formatFileSize', () => {
    it('should format bytes correctly', () => {
      expect(formatFileSize(100)).toBe('100 B');
      expect(formatFileSize(500)).toBe('500 B');
      expect(formatFileSize(1023)).toBe('1023 B');
    });

    it('should format kilobytes correctly', () => {
      expect(formatFileSize(1024)).toBe('1.0 KB');
      expect(formatFileSize(1536)).toBe('1.5 KB');
      expect(formatFileSize(10240)).toBe('10.0 KB');
    });

    it('should format megabytes correctly', () => {
      expect(formatFileSize(1024 * 1024)).toBe('1.0 MB');
      expect(formatFileSize(1024 * 1024 * 2.5)).toBe('2.5 MB');
      expect(formatFileSize(1024 * 1024 * 100)).toBe('100.0 MB');
    });

    it('should format gigabytes correctly', () => {
      expect(formatFileSize(1024 * 1024 * 1024)).toBe('1.00 GB');
      expect(formatFileSize(1024 * 1024 * 1024 * 2.5)).toBe('2.50 GB');
    });
  });
});
