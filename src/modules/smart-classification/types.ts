/**
 * Smart Classification Module Types
 * 智慧分類模組類型定義
 */

export interface AlbumSuggestion {
  albumName: string;
  description: string;
  photoIds: string[];
  confidence: number; // 0-1，建議的信心度
  category: 'travel' | 'food' | 'nature' | 'people' | 'document' | 'night' | 'custom';
  reason: string; // 為什麼建議這個相簿
}

export interface ClassificationResult {
  suggestions: AlbumSuggestion[];
  totalPhotosAnalyzed: number;
  timestamp: number;
}
