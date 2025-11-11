/**
 * Smart Classification Module
 * 智慧分類模組統一匯出
 */

// Types
export type { AlbumSuggestion, ClassificationResult } from './types';

// Services
export { generateAlbumSuggestions, getSuggestionStats } from './services/smartAlbumService';

// Components
export { SmartAlbumSuggestions } from './components/SmartAlbumSuggestions';
