/**
 * PhotoViewer Module Tests
 * 測試相片檢視器模組的核心功能
 */

import { describe, it, expect } from 'vitest';
import { toViewerItem } from '@/modules/viewer';
import type { PhotoRecord } from '@/modules/storage/indexeddb/schema';

describe('Viewer Module', () => {
  describe('toViewerItem', () => {
    it('should convert PhotoRecord to ViewerItem correctly', () => {
      const mockPhotoRecord: PhotoRecord = {
        id: 'photo-123',
        fileName: 'test.jpg',
        file: new Blob(['test'], { type: 'image/jpeg' }),
        thumbnail: new Blob(['thumb'], { type: 'image/jpeg' }),
        mimeType: 'image/jpeg',
        width: 1920,
        height: 1080,
        fileSize: 1024,
        uploadedAt: Date.now(),
        tags: ['vacation', 'family'],
        isFavorite: true,
        exif: { cameraModel: 'Canon' },
      };

      const viewerItem = toViewerItem(mockPhotoRecord);

      expect(viewerItem.id).toBe('photo-123');
      expect(viewerItem.fileName).toBe('test.jpg');
      expect(viewerItem.mimeType).toBe('image/jpeg');
      expect(viewerItem.width).toBe(1920);
      expect(viewerItem.height).toBe(1080);
      expect(viewerItem.isFavorite).toBe(true);
      expect(viewerItem.file).toBe(mockPhotoRecord.file);
      expect(viewerItem.exif).toEqual({ cameraModel: 'Canon' });

      // ViewerItem 不應該包含 PhotoRecord 的某些內部欄位
      expect((viewerItem as any).thumbnail).toBeUndefined();
      expect((viewerItem as any).fileSize).toBeUndefined();
      expect((viewerItem as any).tags).toBeUndefined();
    });

    it('should handle video files', () => {
      const mockVideoRecord: PhotoRecord = {
        id: 'video-456',
        fileName: 'test.mp4',
        file: new Blob(['video'], { type: 'video/mp4' }),
        thumbnail: new Blob(['thumb'], { type: 'image/jpeg' }),
        mimeType: 'video/mp4',
        width: 1280,
        height: 720,
        fileSize: 5000000,
        uploadedAt: Date.now(),
        tags: [],
        isFavorite: false,
      };

      const viewerItem = toViewerItem(mockVideoRecord);

      expect(viewerItem.mimeType).toBe('video/mp4');
      expect(viewerItem.mimeType.startsWith('video/')).toBe(true);
    });
  });
});
