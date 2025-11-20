import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

// 動態載入埠號: 以 VITE_DEV_PORT 或 5180 (避免 5173 端口衝突)
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const devPort = Number(env.VITE_DEV_PORT) || 5180;
  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: { port: devPort, host: true },
    optimizeDeps: {
      // 排除 face-api.js 的依賴優化，讓它使用自己綁定的 TensorFlow.js 版本
      exclude: ['face-api.js'],
      // 強制包含 TensorFlow.js 核心庫（使用 face-api.js 自帶的版本）
      include: [],
    },
  };
});
