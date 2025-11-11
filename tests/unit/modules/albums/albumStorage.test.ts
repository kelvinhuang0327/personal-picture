import 'fake-indexeddb/auto';
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { albumStorage } from '../../../../src/modules/albums/indexeddb/albumStorage';

// Helpers
const createSampleAlbum = (name = '測試相簿') => albumStorage.createAlbum({ name });

describe('albumStorage (IndexedDB)', () => {
  beforeAll(async () => {
    // Initialize DB once for the test suite
    await albumStorage.initialize();
  });

  afterEach(async () => {
    // Clean between tests
    await albumStorage.clearAllAlbums();
  });

  it('建立相簿成功', async () => {
    const album = await createSampleAlbum('我的相簿');
    expect(album.id).toBeTruthy();
    expect(album.name).toBe('我的相簿');
    expect(album.photoIds).toEqual([]);

    const all = await albumStorage.getAllAlbums();
    expect(all.length).toBe(1);
    expect(all[0].id).toBe(album.id);
  });

  it('新增相片到相簿並避免重複 (收藏動作)', async () => {
    const album = await createSampleAlbum('收藏');
    const photoId = 'photo-123';

    const updated1 = await albumStorage.addPhotoToAlbum(album.id, photoId);
    expect(updated1.photoIds).toContain(photoId);
    expect(updated1.photoIds.length).toBe(1);

    // 再次加入同一張相片應不重複
    const updated2 = await albumStorage.addPhotoToAlbum(album.id, photoId);
    expect(updated2.photoIds).toEqual(['photo-123']);
  });

  it('取得包含特定相片的相簿列表', async () => {
    const a1 = await createSampleAlbum('旅行');
    const a2 = await createSampleAlbum('收藏');
    const targetPhoto = 'p-999';

    await albumStorage.addPhotoToAlbum(a1.id, targetPhoto);
    await albumStorage.addPhotoToAlbum(a2.id, targetPhoto);

    const albums = await albumStorage.getAlbumsByPhotoId(targetPhoto);
    const albumNames = albums.map((a) => a.name).sort();
    expect(albums.length).toBe(2);
    expect(albumNames).toEqual(['收藏', '旅行'].sort());
  });

  it('從相簿移除相片', async () => {
    const album = await createSampleAlbum('移除測試');
    const p1 = 'p1';
    const p2 = 'p2';
    await albumStorage.addPhotoToAlbum(album.id, p1);
    await albumStorage.addPhotoToAlbum(album.id, p2);

    const afterAdd = await albumStorage.getAlbumById(album.id);
    expect(afterAdd?.photoIds.sort()).toEqual(['p1', 'p2']);

    await albumStorage.removePhotoFromAlbum(album.id, p1);
    const afterRemove = await albumStorage.getAlbumById(album.id);
    expect(afterRemove?.photoIds).toEqual(['p2']);
  });

  it('清除所有相簿', async () => {
    await createSampleAlbum('A');
    await createSampleAlbum('B');
    let all = await albumStorage.getAllAlbums();
    expect(all.length).toBe(2);

    await albumStorage.clearAllAlbums();
    all = await albumStorage.getAllAlbums();
    expect(all.length).toBe(0);
  });
});
