/**
 * Image Zoom Hook
 * 獨立的圖片縮放邏輯
 */

import { useState, useCallback } from 'react';

export interface ZoomState {
  scale: number;
  translateX: number;
  translateY: number;
}

export function useZoom(initialScale = 1) {
  const [zoom, setZoom] = useState<ZoomState>({
    scale: initialScale,
    translateX: 0,
    translateY: 0,
  });

  const zoomIn = useCallback(() => {
    setZoom((prev) => ({
      ...prev,
      scale: Math.min(prev.scale + 0.5, 5), // 最大 5x
    }));
  }, []);

  const zoomOut = useCallback(() => {
    setZoom((prev) => ({
      ...prev,
      scale: Math.max(prev.scale - 0.5, 0.5), // 最小 0.5x
    }));
  }, []);

  const resetZoom = useCallback(() => {
    setZoom({
      scale: initialScale,
      translateX: 0,
      translateY: 0,
    });
  }, [initialScale]);

  const setTranslate = useCallback((x: number, y: number) => {
    setZoom((prev) => ({
      ...prev,
      translateX: x,
      translateY: y,
    }));
  }, []);

  return {
    zoom,
    zoomIn,
    zoomOut,
    resetZoom,
    setTranslate,
  };
}
