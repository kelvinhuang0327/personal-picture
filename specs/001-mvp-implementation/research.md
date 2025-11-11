# Technical Research: 個人相簿應用 MVP

**Feature**: 001-mvp-implementation
**Date**: 2025-11-05

## Overview

本文件記錄 MVP 開發階段的技術研究與決策，涵蓋 Google API 整合、圖片效能優化、動畫實作與安全管理等關鍵領域。

---

## 1. Google API 整合最佳實踐

### 1.1 Google Photos Library API

**決策**: 使用 Google Photos Library API 作為主要相片來源

**理由**:
- 官方支援的相簿存取 API
- 提供專門的相片/影片檢索端點
- 內建縮圖生成與媒體大小參數
- 支援相簿、標籤、時間範圍篩選

**關鍵端點**:
```
GET https://photoslibrary.googleapis.com/v1/mediaItems
GET https://photoslibrary.googleapis.com/v1/albums
```

**權限範圍** (最小權限):
```
https://www.googleapis.com/auth/photoslibrary.readonly
```

**最佳實踐**:
1. 使用 `pageSize` 參數分頁載入 (建議 25-50 張/頁)
2. 透過 `baseUrl` + `=w{width}-h{height}` 動態取得縮圖
3. 實作 exponential backoff 處理 rate limit (配額: 10,000 req/day/user)
4. 快取 mediaItems 減少 API 呼叫

**替代方案考慮**:
- ❌ Google Drive API: 不適合相簿檢索，無內建縮圖
- ❌ Google Picker API: 僅供選擇器，無批次載入

---

### 1.2 Google Drive API (輔助來源)

**決策**: 支援 Google Drive 作為輔助相片來源

**理由**:
- 使用者可能將相片存於 Drive 資料夾
- 補充 Google Photos 未涵蓋的檔案

**權限範圍**:
```
https://www.googleapis.com/auth/drive.readonly
```

**查詢策略**:
```
q: mimeType contains 'image/' and trashed=false
```

**限制**:
- 無內建縮圖 API，需自行處理或使用 `thumbnailLink`
- 建議優先使用 Google Photos，Drive 為可選功能

---

### 1.3 OAuth 2.0 安全實作 (PKCE Flow)

**決策**: 使用 Authorization Code Flow with PKCE

**理由**:
- PKCE (RFC 7636) 為 SPA 應用建議標準
- 無需 client secret，降低洩漏風險
- 支援 refresh token 自動續期

**實作套件**: `@react-oauth/google` v0.11+

**Token 管理策略**:
1. **Access Token**: 存於 React Context (記憶體)，生命週期約 1 小時
2. **Refresh Token**: 同樣僅記憶體，用於自動續期
3. **登出**: 清除所有 token + 呼叫 Google revoke endpoint

**安全措施**:
- ✅ Token 不寫入 localStorage / sessionStorage
- ✅ 使用 `state` 參數防 CSRF
- ✅ HTTPS only (開發環境使用 localhost 例外)
- ✅ 限制 OAuth scope 為只讀權限

**範例流程**:
```typescript
// 1. 初始化
<GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>

// 2. 登入
const login = useGoogleLogin({
  onSuccess: (response) => {
    // 儲存至 Zustand store (記憶體)
    authStore.setToken(response.access_token);
  },
  scope: 'https://www.googleapis.com/auth/photoslibrary.readonly',
  flow: 'auth-code',
});

// 3. Token 刷新
const refreshToken = async () => {
  // 透過 refresh token 取得新的 access token
};

// 4. 登出
const logout = () => {
  authStore.clearToken();
  // revoke token at Google
};
```

---

## 2. 圖片效能優化

### 2.1 漸進式載入 vs 懶載入策略

**決策**: 結合兩者 - 懶載入 + 漸進式 JPEG/WebP

**理由**:
- 懶載入減少初始載入量
- 漸進式格式改善視覺體驗

**實作方案**:

#### 懶載入 (Lazy Loading)
**技術**: Intersection Observer API

```typescript
const useLazyLoad = (ref: RefObject<HTMLElement>) => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '100px' } // 提前 100px 載入
    );

    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return isVisible;
};
```

#### 漸進式載入 (Progressive Loading)
**策略**: 先載入縮圖 → 再載入原圖

```typescript
<img
  src={thumbnailUrl}  // 低解析度縮圖 (100x100)
  data-full={fullUrl}
  onLoad={(e) => {
    // 縮圖載入後，載入原圖
    const img = new Image();
    img.src = fullUrl;
    img.onload = () => e.target.src = fullUrl;
  }}
/>
```

**效能指標**:
- 初始載入: 僅載入可見區域 + 緩衝區 (約 20-30 張縮圖)
- 預估節省: 80% 初始流量

---

### 2.2 WebP/AVIF 格式轉換與降級

**決策**: 優先 WebP，AVIF 為可選，JPEG 降級

**理由**:
- WebP 瀏覽器支援度高 (95%+)
- AVIF 壓縮更佳但支援度較低 (85%)
- Google Photos API 支援動態格式轉換

**實作策略**:

```typescript
const getOptimizedImageUrl = (baseUrl: string, width: number) => {
  // Google Photos API 支援動態尺寸與格式
  return `${baseUrl}=w${width}-h${width}`;
};

// HTML 降級策略
<picture>
  <source srcSet={avifUrl} type="image/avif" />
  <source srcSet={webpUrl} type="image/webp" />
  <img src={jpegUrl} alt="..." />
</picture>
```

**尺寸策略**:
- **縮圖**: 200x200 (網格顯示)
- **中圖**: 800x800 (單張檢視)
- **原圖**: 按需載入 (下載功能)

**壓縮比較**:
| 格式 | 相對大小 | 支援度 | 決策 |
|------|---------|--------|------|
| JPEG | 100% | 100% | 降級 |
| WebP | ~30% | 95% | ✅ 主要 |
| AVIF | ~20% | 85% | 可選 |

---

### 2.3 IndexedDB 縮圖快取實作

**決策**: 使用 IndexedDB 快取縮圖 URL 與元數據

**理由**:
- LocalStorage 限制 5-10MB，不足以快取大量縮圖
- IndexedDB 支援 50MB+ 儲存
- 非同步 API 不阻塞主執行緒

**資料結構**:

```typescript
interface CachedPhoto {
  id: string;              // Google Photos mediaItem.id
  thumbnailUrl: string;    // 縮圖 URL
  thumbnailBlob?: Blob;    // 可選: Base64 或 Blob
  metadata: {
    width: number;
    height: number;
    creationTime: string;
  };
  cachedAt: number;        // 快取時間戳
}

// IndexedDB Schema
const dbSchema = {
  name: 'PersonalPictureDB',
  version: 1,
  stores: [
    {
      name: 'photos',
      keyPath: 'id',
      indexes: [
        { name: 'cachedAt', keyPath: 'cachedAt' }
      ]
    }
  ]
};
```

**快取策略**:
1. **LRU (Least Recently Used)**: 限制最大條目數 (1000 張)
2. **TTL**: 快取 7 天後失效
3. **優先級**: 最近瀏覽的相片優先快取

**實作套件**: `idb` (Jake Archibald's IndexedDB wrapper)

```typescript
import { openDB } from 'idb';

const db = await openDB('PersonalPictureDB', 1, {
  upgrade(db) {
    const store = db.createObjectStore('photos', { keyPath: 'id' });
    store.createIndex('cachedAt', 'cachedAt');
  },
});

// 儲存
await db.put('photos', cachedPhoto);

// 讀取
const photo = await db.get('photos', photoId);

// 清理舊快取
const oldPhotos = await db.getAllFromIndex('photos', 'cachedAt',
  IDBKeyRange.upperBound(Date.now() - 7 * 24 * 60 * 60 * 1000)
);
oldPhotos.forEach(p => db.delete('photos', p.id));
```

---

## 3. 幻燈秀動畫效能

### 3.1 GPU 加速最佳實踐

**決策**: 使用純 CSS 動畫 + GPU 加速屬性

**理由**:
- GPU 加速屬性不觸發 reflow/repaint
- 60fps 流暢體驗
- 無需引入額外動畫庫

**GPU 加速屬性** (使用這些屬性可觸發 GPU 合成):
- ✅ `transform` (translate, scale, rotate)
- ✅ `opacity`
- ❌ ~~`width`, `height`, `left`, `top`~~ (觸發 reflow)

**淡入淡出實作**:

```css
.slide {
  position: absolute;
  width: 100%;
  height: 100%;
  opacity: 0;
  transition: opacity 1s ease-in-out;
  will-change: opacity; /* 提示瀏覽器優化 */
}

.slide.active {
  opacity: 1;
}

.slide.exit {
  opacity: 0;
}
```

**進階過渡效果** (可選):

```css
/* Ken Burns 效果 (縮放平移) */
@keyframes kenBurns {
  from {
    transform: scale(1) translate(0, 0);
  }
  to {
    transform: scale(1.1) translate(-5%, -5%);
  }
}

.slide.ken-burns {
  animation: kenBurns 10s ease-in-out infinite alternate;
}
```

**效能優化**:
1. 使用 `will-change` 提示瀏覽器 (但不要濫用)
2. 固定幻燈秀容器尺寸，避免 layout shift
3. 使用 `contain: layout` 隔離渲染

---

### 3.2 React 動畫庫評估

**選項評估**:

| 套件 | 大小 | GPU 加速 | 易用性 | 決策 |
|------|------|---------|--------|------|
| 純 CSS | 0 KB | ✅ | ⭐⭐⭐⭐⭐ | ✅ **採用** |
| Framer Motion | 55 KB | ✅ | ⭐⭐⭐⭐ | ❌ 過重 |
| React Spring | 28 KB | ✅ | ⭐⭐⭐ | ❌ 非必要 |
| React Transition Group | 6 KB | ⚠️ | ⭐⭐⭐ | 可選 |

**決策**: 純 CSS 動畫 + React Transition Group (可選)

**理由**:
1. MVP 僅需簡單淡入淡出，純 CSS 足夠
2. 符合效能預算 (≤250KB bundle)
3. 未來若需複雜動畫，再考慮 Framer Motion

**實作範例**:

```typescript
const Slideshow: React.FC = () => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);

  useEffect(() => {
    if (!isPlaying) return;

    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % photos.length);
    }, 5000); // 5 秒切換

    return () => clearInterval(timer);
  }, [isPlaying, photos.length]);

  return (
    <div className="slideshow-container">
      {photos.map((photo, index) => (
        <div
          key={photo.id}
          className={`slide ${index === currentIndex ? 'active' : ''}`}
          style={{ backgroundImage: `url(${photo.url})` }}
        />
      ))}
    </div>
  );
};
```

---

## 4. OAuth Token 安全管理

### 4.1 記憶體儲存模式

**決策**: Token 僅存於 Zustand store (React 狀態)

**理由**:
- 符合憲章隱私要求 (不持久化)
- 防止 XSS 攻擊竊取 token
- 重新整理頁面需重新登入 (可接受的 UX 妥協)

**實作**:

```typescript
// authStore.ts (Zustand)
import { create } from 'zustand';

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  expiresAt: number | null;
  user: GoogleUser | null;

  setToken: (token: string, expiresIn: number) => void;
  clearToken: () => void;
  isAuthenticated: () => boolean;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  accessToken: null,
  refreshToken: null,
  expiresAt: null,
  user: null,

  setToken: (token, expiresIn) => set({
    accessToken: token,
    expiresAt: Date.now() + expiresIn * 1000,
  }),

  clearToken: () => set({
    accessToken: null,
    refreshToken: null,
    expiresAt: null,
    user: null,
  }),

  isAuthenticated: () => {
    const { accessToken, expiresAt } = get();
    return !!accessToken && expiresAt! > Date.now();
  },
}));
```

**XSS 防護**:
- ✅ 使用 Content Security Policy (CSP)
- ✅ DOMPurify 清理使用者輸入 (如標籤)
- ✅ React 自動轉義 XSS

---

### 4.2 Token 自動刷新機制

**決策**: Access Token 過期前 5 分鐘自動刷新

**實作**:

```typescript
// useTokenRefresh.ts
import { useEffect } from 'react';
import { useAuthStore } from './authStore';

export const useTokenRefresh = () => {
  const { accessToken, expiresAt, refreshAccessToken } = useAuthStore();

  useEffect(() => {
    if (!accessToken || !expiresAt) return;

    const timeUntilRefresh = expiresAt - Date.now() - 5 * 60 * 1000; // 5 分鐘前

    if (timeUntilRefresh <= 0) {
      refreshAccessToken();
      return;
    }

    const timer = setTimeout(() => {
      refreshAccessToken();
    }, timeUntilRefresh);

    return () => clearTimeout(timer);
  }, [accessToken, expiresAt]);
};
```

**降級策略**:
- Refresh 失敗 → 提示使用者重新登入
- 不自動重試 (避免無限迴圈)

---

### 4.3 安全登出流程

**決策**: 清除本地 token + 撤銷 Google token

**實作**:

```typescript
const logout = async () => {
  const { accessToken } = useAuthStore.getState();

  // 1. 撤銷 Google token
  try {
    await fetch(`https://oauth2.googleapis.com/revoke?token=${accessToken}`, {
      method: 'POST',
    });
  } catch (error) {
    console.error('Token revoke failed:', error);
  }

  // 2. 清除本地 store
  useAuthStore.getState().clearToken();

  // 3. 清除所有本地資料 (可選，視使用者選擇)
  if (userWantsClearData) {
    localStorage.clear();
    await indexedDB.deleteDatabase('PersonalPictureDB');
  }

  // 4. 導航至登入頁
  navigate('/login');
};
```

---

## 5. 依賴選擇總結

| 依賴 | 版本 | 用途 | Bundle Impact |
|------|------|------|---------------|
| react | 18.2+ | UI 框架 | ~45 KB |
| react-router-dom | 6.20+ | 路由 | ~12 KB |
| zustand | 4.4+ | 狀態管理 | ~3 KB |
| @react-oauth/google | 0.11+ | OAuth | ~8 KB |
| @tanstack/react-query | 5.0+ | API 快取 | ~15 KB |
| idb | 8.0+ | IndexedDB | ~2 KB |
| **總計 (預估)** | | | **~85 KB** |

**剩餘預算**: 250KB - 85KB = **165KB** (UI 組件、業務邏輯)

---

## 6. ADR 建議

基於本研究，建議建立以下 ADR:

1. **ADR-001**: 採用 Google Photos Library API 作為主要相片來源
2. **ADR-002**: OAuth Token 僅記憶體儲存 (不持久化)
3. **ADR-003**: 使用 IndexedDB 快取縮圖，LRU 策略限制 1000 張
4. **ADR-004**: 純 CSS 動畫實現幻燈秀，不引入動畫庫
5. **ADR-005**: Zustand 作為狀態管理 (輕量、型別安全)

---

## Next Steps

1. ✅ 研究完成，所有技術決策已明確
2. ➡️ 進入 Phase 1: 建立 data-model.md
3. ➡️ 進入 Phase 1: 定義 API contracts
4. ➡️ 進入 Phase 1: 撰寫 quickstart.md

---

**研究狀態**: ✅ 完成
**未解決問題**: 無
**需要進一步調查**: 無
