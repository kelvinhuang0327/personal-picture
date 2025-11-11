/**
 * Viewer Module Public API
 * 只暴露必要的介面，隱藏內部實作細節
 */

export { PhotoViewer } from './components/PhotoViewer';
export type { PhotoViewerProps } from './components/PhotoViewer';
export type { ViewerItem, ViewerConfig, ViewerEvents } from './types';
export { toViewerItem } from './types';

// Hooks 也可以選擇性暴露，如果其他模組需要
export { useKeyboardNav } from './hooks/useKeyboardNav';
export { useZoom } from './hooks/useZoom';
