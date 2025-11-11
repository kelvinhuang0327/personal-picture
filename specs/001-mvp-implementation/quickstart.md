# Quick Start Guide: 個人相簿應用

**Feature**: 001-mvp-implementation
**Date**: 2025-11-05

## 目標

快速設定開發環境並啟動個人相簿應用 MVP。

---

## 前置需求

### 系統需求
- **Node.js**: v18.0+ (建議 v20 LTS)
- **npm**: v9.0+ 或 **pnpm**: v8.0+ (推薦)
- **Git**: v2.30+
- **現代瀏覽器**: Chrome 90+, Firefox 88+, Safari 14+, Edge 90+

### 帳號需求
- **Google Cloud Console** 帳號 (用於 OAuth 2.0 設定)

---

## 1. 專案初始化

### 1.1 建立 Vite + React + TypeScript 專案

```bash
# 使用 npm
npm create vite@latest personal-picture -- --template react-ts

# 或使用 pnpm (推薦)
pnpm create vite personal-picture --template react-ts

cd personal-picture
```

### 1.2 安裝依賴

```bash
# 核心依賴
pnpm add react-router-dom zustand @tanstack/react-query @react-oauth/google idb

# 開發依賴
pnpm add -D \
  @types/node \
  eslint \
  eslint-config-prettier \
  prettier \
  vitest \
  @testing-library/react \
  @testing-library/jest-dom \
  @playwright/test \
  @vitejs/plugin-react
```

---

## 2. Google OAuth 2.0 設定

### 2.1 建立 Google Cloud 專案

1. 前往 [Google Cloud Console](https://console.cloud.google.com/)
2. 建立新專案: `personal-picture-app`
3. 啟用 API:
   - Google Photos Library API
   - Google Drive API (可選)

### 2.2 設定 OAuth 2.0 憑證

1. **APIs & Services** → **Credentials** → **Create Credentials** → **OAuth client ID**
2. 選擇應用程式類型: **Web application**
3. 設定授權重新導向 URI（若 5173 已被其它服務占用，改用 5180 或自訂埠）:
  ```
  http://localhost:5180   (開發環境 — 預設改成 5180 避免衝突)
  https://yourdomain.com  (生產環境)
  ```
4. 複製 **Client ID** (稍後使用)

### 2.3 設定 OAuth 同意畫面

1. **OAuth consent screen**
2. 選擇 **External** (測試用)
3. 填寫應用程式資訊:
   - App name: `Personal Picture`
   - User support email: 你的信箱
   - Developer contact: 你的信箱
4. **Scopes** → Add or remove scopes:
   ```
   https://www.googleapis.com/auth/photoslibrary.readonly
   ```
5. **Test users** → 新增測試使用者信箱

---

## 3. 環境變數設定

### 3.1 建立 `.env` 檔案

```bash
# 專案根目錄
touch .env
```

### 3.2 設定環境變數 (加入可自訂開發埠)

```env
# .env
VITE_GOOGLE_CLIENT_ID=your_client_id_here.apps.googleusercontent.com
VITE_APP_NAME=Personal Picture
VITE_API_BASE_URL=https://photoslibrary.googleapis.com/v1
VITE_DEV_PORT=5180
```

⚠️ **注意**: `.env` 不應提交至版本控制，請加入 `.gitignore`

```bash
# .gitignore
.env
.env.local
.env.*.local
```

---

## 4. ESLint + Prettier 配置

### 4.1 ESLint 設定

```javascript
// eslint.config.js
import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true },
      ],
      '@typescript-eslint/no-explicit-any': 'warn',
    },
  }
);
```

### 4.2 Prettier 設定

```javascript
// prettier.config.js
export default {
  semi: true,
  singleQuote: true,
  tabWidth: 2,
  trailingComma: 'es5',
  printWidth: 80,
  arrowParens: 'always',
};
```

### 4.3 VSCode 設定 (可選)

```json
// .vscode/settings.json
{
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "esbenp.prettier-vscode",
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": true
  }
}
```

---

## 5. 專案結構建立

```bash
# 建立目錄結構
mkdir -p src/{modules/{auth,gallery,slideshow,settings,storage},shared/{components,hooks,utils,types},app/{routes,layout},assets/{images,styles}}

mkdir -p tests/{unit,integration,e2e}
mkdir -p docs/architecture
```

---

## 6. TypeScript 配置

### 6.1 tsconfig.json

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "useDefineForClassFields": true,
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "skipLibCheck": true,

    /* Bundler mode */
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx",

    /* Linting */
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,

    /* Path aliases */
    "baseUrl": ".",
    "paths": {
      "@/*": ["./src/*"]
    }
  },
  "include": ["src"],
  "references": [{ "path": "./tsconfig.node.json" }]
}
```

### 6.2 Vite Path Alias / 動態 Port 設定

```typescript
// vite.config.ts
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const devPort = Number(env.VITE_DEV_PORT) || 5180; // 避免 5173 衝突
  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: { port: devPort },
  };
});
```

---

## 7. 第一次啟動

### 7.1 安裝依賴

```bash
pnpm install
```

### 7.2 啟動開發伺服器

```bash
pnpm dev
```

應該看到:
```
VITE v5.x.x  ready in xxx ms

➜  Local:   http://localhost:5173/
➜  Network: use --host to expose
```

### 7.3 開啟瀏覽器

訪問設定的埠號，例如 [http://localhost:5180](http://localhost:5180)

---

## 8. 驗證設定

### 8.1 測試 OAuth 登入 (基礎範例)

建立簡單的登入測試頁面:

```typescript
// src/App.tsx
import { GoogleOAuthProvider, useGoogleLogin } from '@react-oauth/google';

const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

function LoginButton() {
  const login = useGoogleLogin({
    onSuccess: (response) => {
      console.log('✅ Login Success:', response);
      alert(`Access Token: ${response.access_token}`);
    },
    onError: () => {
      console.error('❌ Login Failed');
    },
    scope: 'https://www.googleapis.com/auth/photoslibrary.readonly',
  });

  return <button onClick={() => login()}>登入 Google</button>;
}

function App() {
  return (
    <GoogleOAuthProvider clientId={clientId}>
      <div style={{ padding: '20px' }}>
        <h1>Personal Picture - Quick Start</h1>
        <LoginButton />
      </div>
    </GoogleOAuthProvider>
  );
}

export default App;
```

### 8.2 測試環境變數

```typescript
// 在 App.tsx 加入
console.log('Client ID:', import.meta.env.VITE_GOOGLE_CLIENT_ID);
console.log('App Name:', import.meta.env.VITE_APP_NAME);
console.log('Dev Port:', import.meta.env.VITE_DEV_PORT);
```

開啟瀏覽器 Console，應該看到輸出。

---

## 9. 常用指令

```bash
# 開發伺服器
pnpm dev

# 建構生產版本
pnpm build

# 預覽生產版本
pnpm preview

# 執行 Lint
pnpm lint

# 格式化程式碼
pnpm format

# 執行單元測試
pnpm test

# 執行 E2E 測試
pnpm test:e2e
```

### 9.1 package.json scripts

```json
{
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "preview": "vite preview",
    "lint": "eslint . --ext ts,tsx --report-unused-disable-directives --max-warnings 0",
    "format": "prettier --write \"src/**/*.{ts,tsx,json,css,md}\"",
    "test": "vitest",
    "test:e2e": "playwright test",
    "typecheck": "tsc --noEmit"
  }
}
```

---

## 10. 測試框架設定

### 10.1 Vitest 設定

```typescript
// vitest.config.ts
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './tests/setup.ts',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: ['node_modules/', 'tests/'],
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
```

```typescript
// tests/setup.ts
import '@testing-library/jest-dom';
```

### 10.2 Playwright 設定

```bash
# 安裝 Playwright
pnpm create playwright
```

```typescript
// playwright.config.ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
  baseURL: 'http://localhost:5180',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'pnpm dev',
  url: 'http://localhost:5180',
    reuseExistingServer: !process.env.CI,
  },
});
```

---

## 11. 下一步

現在你已經完成基礎設定！接下來可以:

1. 📖 閱讀 [plan.md](./plan.md) 了解完整架構
2. 🗂️ 閱讀 [data-model.md](./data-model.md) 了解資料結構
3. 🔌 閱讀 [contracts/](./contracts/) 了解 API 規格
4. ⚡ 執行 `/speckit.tasks` 生成開發任務清單
5. 🚀 開始實作第一個模組 (建議從 Auth 模組開始)

---

## 疑難排解

### 問題: Google OAuth 登入失敗

**解決方案**:
1. 檢查 Client ID 是否正確設定於 `.env`
2. 確認使用的埠號 (例如 `http://localhost:5180`) 已加入授權重新導向 URI
3. 確認測試使用者已加入 OAuth 同意畫面
4. 清除瀏覽器 Cookie 與快取

### 問題: Vite 啟動失敗

**解決方案**:
```bash
# 清除快取
rm -rf node_modules pnpm-lock.yaml
pnpm install

# 檢查 Node.js 版本
node --version  # 應該 >= 18.0
```

### 問題: ESLint 錯誤

**解決方案**:
```bash
# 執行自動修正
pnpm lint --fix

# 格式化程式碼
pnpm format
```

---

## 參考資源

- [Vite 文件](https://vitejs.dev/)
- [React 文件](https://react.dev/)
- [TypeScript 文件](https://www.typescriptlang.org/)
- [Google Photos Library API](https://developers.google.com/photos/library/reference/rest)
- [Zustand 文件](https://docs.pmnd.rs/zustand)
- [TanStack Query 文件](https://tanstack.com/query/latest)

---

**Guide Version**: 1.0
**Last Updated**: 2025-11-05
