/**
 * Tags Module Tests
 * 測試標籤管理模組的核心功能
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { tagStorage } from '@/modules/tags';
import { getRandomTagColor } from '@/modules/tags';

describe('Tags Module', () => {
  beforeEach(async () => {
    // 每次測試前清空標籤
    await tagStorage.initialize();
    await tagStorage.clearAllTags();
  });

  describe('Tag CRUD Operations', () => {
    it('should create a tag with random color', async () => {
      const tag = await tagStorage.createTag('Vacation');

      expect(tag.id).toBeDefined();
      expect(tag.name).toBe('Vacation');
      expect(tag.color).toBeDefined();
      expect(tag.createdAt).toBeDefined();
      expect(tag.photoCount).toBe(0);
    });

    it('should create a tag with specified color', async () => {
      const color = '#FF0000';
      const tag = await tagStorage.createTag('Family', color);

      expect(tag.color).toBe(color);
    });

    it('should get all tags', async () => {
      await tagStorage.createTag('Tag1');
      await tagStorage.createTag('Tag2');
      await tagStorage.createTag('Tag3');

      const tags = await tagStorage.getAllTags();

      expect(tags.length).toBe(3);
      expect(tags.map(t => t.name)).toContain('Tag1');
      expect(tags.map(t => t.name)).toContain('Tag2');
      expect(tags.map(t => t.name)).toContain('Tag3');
    });

    it('should get tag by id', async () => {
      const created = await tagStorage.createTag('TestTag');
      const retrieved = await tagStorage.getTagById(created.id);

      expect(retrieved).toBeDefined();
      expect(retrieved?.name).toBe('TestTag');
    });

    it('should update tag name', async () => {
      const tag = await tagStorage.createTag('OldName');
      await tagStorage.updateTag(tag.id, { name: 'NewName' });

      const updated = await tagStorage.getTagById(tag.id);
      expect(updated?.name).toBe('NewName');
    });

    it('should update tag color', async () => {
      const tag = await tagStorage.createTag('ColorTag');
      const newColor = '#00FF00';

      await tagStorage.updateTag(tag.id, { color: newColor });

      const updated = await tagStorage.getTagById(tag.id);
      expect(updated?.color).toBe(newColor);
    });

    it('should delete tag', async () => {
      const tag = await tagStorage.createTag('ToDelete');
      await tagStorage.deleteTag(tag.id);

      const deleted = await tagStorage.getTagById(tag.id);
      expect(deleted).toBeUndefined();
    });
  });

  describe('Photo-Tag Association', () => {
    it('should add tag to photo', async () => {
      const tag = await tagStorage.createTag('Summer');
      const photoId = 'photo-123';

      await tagStorage.addTagToPhoto(photoId, tag.id);

      const tags = await tagStorage.getTagsForPhoto(photoId);
      expect(tags.length).toBe(1);
      expect(tags[0].name).toBe('Summer');
    });

    it('should remove tag from photo', async () => {
      const tag = await tagStorage.createTag('Winter');
      const photoId = 'photo-456';

      await tagStorage.addTagToPhoto(photoId, tag.id);
      await tagStorage.removeTagFromPhoto(photoId, tag.id);

      const tags = await tagStorage.getTagsForPhoto(photoId);
      expect(tags.length).toBe(0);
    });

    it('should get multiple tags for a photo', async () => {
      const tag1 = await tagStorage.createTag('Tag1');
      const tag2 = await tagStorage.createTag('Tag2');
      const tag3 = await tagStorage.createTag('Tag3');
      const photoId = 'photo-789';

      await tagStorage.addTagToPhoto(photoId, tag1.id);
      await tagStorage.addTagToPhoto(photoId, tag2.id);
      await tagStorage.addTagToPhoto(photoId, tag3.id);

      const tags = await tagStorage.getTagsForPhoto(photoId);
      expect(tags.length).toBe(3);
    });

    it('should get photos for a tag', async () => {
      const tag = await tagStorage.createTag('Landscape');

      await tagStorage.addTagToPhoto('photo-1', tag.id);
      await tagStorage.addTagToPhoto('photo-2', tag.id);
      await tagStorage.addTagToPhoto('photo-3', tag.id);

      const photoIds = await tagStorage.getPhotosForTag(tag.id);
      expect(photoIds.length).toBe(3);
      expect(photoIds).toContain('photo-1');
      expect(photoIds).toContain('photo-2');
      expect(photoIds).toContain('photo-3');
    });

    it('should update photoCount when tags are added', async () => {
      const tag = await tagStorage.createTag('CountTest');

      await tagStorage.addTagToPhoto('photo-1', tag.id);
      await tagStorage.addTagToPhoto('photo-2', tag.id);

      const updated = await tagStorage.getTagById(tag.id);
      expect(updated?.photoCount).toBe(2);
    });

    it('should delete tag associations when tag is deleted', async () => {
      const tag = await tagStorage.createTag('TempTag');

      await tagStorage.addTagToPhoto('photo-1', tag.id);
      await tagStorage.addTagToPhoto('photo-2', tag.id);

      await tagStorage.deleteTag(tag.id);

      const tags1 = await tagStorage.getTagsForPhoto('photo-1');
      const tags2 = await tagStorage.getTagsForPhoto('photo-2');

      expect(tags1.length).toBe(0);
      expect(tags2.length).toBe(0);
    });
  });

  describe('Batch Operations', () => {
    it('should add multiple tags to a photo', async () => {
      const tag1 = await tagStorage.createTag('Tag1');
      const tag2 = await tagStorage.createTag('Tag2');
      const tag3 = await tagStorage.createTag('Tag3');
      const photoId = 'photo-batch';

      await tagStorage.addTagsToPhoto(photoId, [tag1.id, tag2.id, tag3.id]);

      const tags = await tagStorage.getTagsForPhoto(photoId);
      expect(tags.length).toBe(3);
    });

    it('should remove multiple tags from a photo', async () => {
      const tag1 = await tagStorage.createTag('Remove1');
      const tag2 = await tagStorage.createTag('Remove2');
      const photoId = 'photo-remove';

      await tagStorage.addTagsToPhoto(photoId, [tag1.id, tag2.id]);
      await tagStorage.removeTagsFromPhoto(photoId, [tag1.id, tag2.id]);

      const tags = await tagStorage.getTagsForPhoto(photoId);
      expect(tags.length).toBe(0);
    });
  });

  describe('Utility Functions', () => {
    it('should generate random colors from predefined palette', () => {
      const color1 = getRandomTagColor();
      const color2 = getRandomTagColor();

      expect(color1).toMatch(/^#[0-9A-F]{6}$/i);
      expect(color2).toMatch(/^#[0-9A-F]{6}$/i);
      // 顏色應該來自預設色板（雖然可能相同）
    });
  });
});
