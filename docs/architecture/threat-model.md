# Threat Model (初稿)

**Version**: v0.1  
**Date**: 2025-11-05  
**Scope**: MVP 功能範圍 (Auth, Gallery, Slideshow, Settings, Storage) – 單使用者前端 SPA，無自建後端。

## 1. 目標與資產 (Assets)

| 資產 | 描述 | 機密性 | 完整性 | 可用性 |
|------|------|--------|--------|--------|
| OAuth Access Token | 用於存取 Google Photos / Drive API | 高 | 高 | 中 |
| 使用者偏好 (LocalStorage) | 主題、排序等非敏感資料 | 低 | 中 | 中 |
| 縮圖快取 (IndexedDB) | 相片縮圖與部分 metadata | 中 | 中 | 中 |
| 相片列表記憶體資料 | mediaItems 已映射後結構 | 中 | 中 | 中 |
| 幻燈秀配置 | 播放間隔等設定 | 低 | 中 | 中 |

## 2. 信任邊界 (Trust Boundaries)

1. 使用者瀏覽器 (React + Zustand) – 記憶體保存 Token。
2. LocalStorage / IndexedDB – 半可信持久化層，不儲存敏感憑證。
3. Google OAuth / Photos / Drive API – 外部可信第三方。
4. Service Worker (未來 PWA) – 需避免快取敏感資訊。

## 3. 潛在威脅 (STRIDE 簡化)

| 類型 | 向量 | 影響 | 現有/規劃緩解 | 風險等級 |
|------|------|------|---------------|----------|
| Spoofing | 偽造 OAuth 回傳 | 未授權存取 | 使用 `state` & PKCE、檢查回傳域名 | 中 |
| Tampering | 改寫 LocalStorage 偏好 | UI 顯示異常 | 驗證 schema / 預設回退 | 低 |
| Repudiation | 使用者否認操作 | 低 (單人模式) | 不記錄行為日誌以保護隱私 | 低 |
| Information Disclosure | XSS 竊取 Token | Token 洩漏 | 不持久化 Token + CSP + React 轉義 | 高 |
| Denial of Service | 過量 API 請求 (429) | 體驗下降 | 重試退避 / 快取 / 分頁載入 | 中 |
| Elevation of Privilege | 擴張 OAuth scope | 過度存取 | 僅使用 readonly scopes，硬編碼清單 | 中 |

## 4. 主要場景威脅詳細

### 4.1 XSS 導致 Token 洩漏
- 來源：第三方未清理的輸入、動態 innerHTML。
- 緩解：避免 innerHTML、必要時使用 DOMPurify；CSP（default-src 'self'; frame-ancestors 'none'）。
- 檢測：E2E 測試注入 <script>alert()</script> 應被無害化。

### 4.2 OAuth Token 被重複使用 (Replay)
- 來源：攔截傳輸或記憶體快照。
- 緩解：HTTPS 強制；Token 短期（1h）；無刷新失敗自動循環（避免暴力）。

### 4.3 過度 API 呼叫導致配額耗盡
- 來源：快速滾動觸發多頁並行載入。
- 緩解：排隊機制 + Intersection Observer 控制載入節奏；React Query 設定 staleTime；API wrapper 節流。

### 4.4 IndexedDB 資料膨脹
- 來源：大量縮圖未清理。
- 緩解：LRU + TTL 週期清理；使用者清除功能；超過閾值顯示提醒。

## 5. 安全控制對應矩陣

| 控制 | 類型 | 目的 | 執行階段 |
|------|------|------|----------|
| PKCE + state | Prevent Spoofing | OAuth 授權安全 | Auth 實作 |
| Memory-only Token | Prevent Disclosure | 防止持久化竊取 | Auth Store |
| Schema 驗證 (Zod) | Prevent Tampering | 資料完整性 | Gallery/Settings |
| CSP Header (部署時) | Prevent XSS | 限制外部執行來源 | 部署設定 |
| Retry + Backoff + Abort | Prevent DoS/Quota | 請求節流與中止 | HTTP 工具層 |
| LRU + TTL 清理 | Resource Control | 空間管理 | IndexedDB Service |
| A11y / 安全測試腳本 | Quality | 治理驗證 | CI |

## 6. 風險等級匯總

| 等級 | 描述 | 後續行動 |
|------|------|----------|
| 高 | XSS / Token 洩漏 | 早期檢查 DOM API 使用、加入 CSP 指南 |
| 中 | API 配額、OAuth scope 範圍 | 監測請求速率，維持最小 scope |
| 低 | 偏好設定遭竄改 | Schema 驗證已足夠 |

## 7. 後續提升 (非 MVP 必須)
- 加入 Content-Security-Policy 在生產建構文件。
- 子資產完整性 (Subresource Integrity) 避免 CDN 汙染。
- Feature Flag 控制實驗性 AI 模組，預防未知攻擊面。

## 8. 驗證計畫概述
- 自動化：E2E 注入測試、Rate Limit 模擬、LocalStorage 異常值回退。
- 手動檢查：瀏覽器 DevTools Network → 無非預期域名；Invalid scope 嘗試阻擋。

**Status**: Draft – 將於 Phase 6 根據實際實作更新攻擊面與控制有效性。
## 9.後續擴展方向
- PWA 支援離線瀏覽模式
- 影片預覽與混合相簿
- AI 生成「年度照片集」
- 內建濾鏡與風格轉換