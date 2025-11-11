/**
 * Tags Module Public API
 * 只暴露必要的介面
 */

// Types
export type { Tag, TagFilter, TagEvents } from './types';
export { DEFAULT_TAG_COLORS, getRandomTagColor } from './types';

// Services
export { tagStorage } from './services/tagStorage';

// Hooks
export {
  useTags,
  usePhotoTags,
  useCreateTag,
  useUpdateTag,
  useDeleteTag,
  useAddTagToPhoto,
  useRemoveTagFromPhoto,
} from './hooks/useTags';

// Components
export { TagList } from './components/TagList';
export type { TagListProps } from './components/TagList';
export { TagInput } from './components/TagInput';
export type { TagInputProps } from './components/TagInput';
export { PhotoTagEditor } from './components/PhotoTagEditor';
export type { PhotoTagEditorProps } from './components/PhotoTagEditor';
