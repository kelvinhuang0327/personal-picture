/**
 * Face Recognition Module Public API
 */

// Types
export type {
  DetectedFace,
  PhotoFace,
  Person,
  FaceGroupSuggestion,
  FaceRecognitionResult,
  FaceRecognitionStats,
} from './types';

// Services
// export { faceDetectionService } from './services/faceDetectionService'; // 已棄用，使用 faceRecognitionService
export { faceRecognitionService } from './services/faceRecognitionService';
export { faceGroupingService } from './services/faceGroupingService';
export { faceStorage } from './indexeddb/faceStorage';
export * from './services/photoSimilarityService';

// Hooks
export {
  usePeople,
  usePhotoFaces,
  useUnidentifiedFaces,
  useGroupSuggestions,
  useCreatePerson,
  useUpdatePerson,
  useDeletePerson,
  useAddFaceToPerson,
  useRemoveFaceFromPerson,
  useDetectFaces,
  useBatchDetectFaces,
  useAutoGroupFaces,
} from './hooks/useFaceRecognition';

// Components
export { PeopleManager } from './components/PeopleManager';
export type { PeopleManagerProps } from './components/PeopleManager';
