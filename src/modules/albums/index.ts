/**
 * Albums Module
 * 相簿模組統一匯出
 */

// Schema
export type { AlbumRecord } from './indexeddb/schema';
export { ALBUM_DB_NAME, ALBUM_DB_VERSION, ALBUM_STORE_NAME } from './indexeddb/schema';

// Storage
export { albumStorage } from './indexeddb/albumStorage';

// Hooks
export {
  useAlbums,
  useAlbum,
  useAlbumsByPhoto,
  useCreateAlbum,
  useUpdateAlbum,
  useDeleteAlbum,
  useAddPhotoToAlbum,
  useRemovePhotoFromAlbum,
  albumKeys,
} from './hooks/useAlbums';

// Components
export { AlbumList } from './components/AlbumList';
export { AlbumEditor } from './components/AlbumEditor';
export { PhotoAlbumSelector } from './components/PhotoAlbumSelector';
