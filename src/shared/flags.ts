/*
 * Feature Flag Registry (MVP 低風險版)
 * 目的：集中管理實驗/延後功能開關，避免散落常數。
 * 設計：
 *  - 旗標只在記憶體保存，必要時再持久化（不在 MVP 啟用）。
 *  - 型別安全：透過常數與推導型別限制使用。
 */

export const FEATURE_FLAGS = {
  aiFaceGrouping: false, // Growth 期
  semanticSearch: false, // Growth 期
  pwaOffline: false, // 於 Service Worker 上線後改 true
  virtualScrolling: true, // Gallery 大量圖片時啟用
  videoGeneration: false, // Advanced
  pkceAuth: false, // 切換至 PKCE 授權碼流程時設為 true
  autoTagging: true, // 自動內容貼標（簡易 heuristic 版）
} as const;

export type FeatureFlagKey = keyof typeof FEATURE_FLAGS;

export function isFeatureEnabled(flag: FeatureFlagKey): boolean {
  return FEATURE_FLAGS[flag];
}

// 驗證用型別守衛（可擴展帶條件）
export function requireEnabled(flag: FeatureFlagKey): void {
  if (!FEATURE_FLAGS[flag]) {
    throw new Error(`Feature flag '${flag}' is disabled`);
  }
}

/*
用法示例：
if (isFeatureEnabled('virtualScrolling')) {
  renderVirtualGrid();
} else {
  renderBasicGrid();
}
*/
