import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { perfLogger } from '@/shared/utils/perf';

export function HomePage() {
  useEffect(() => {
    perfLogger.end('app-render');
    perfLogger.dumpToConsole('Initial Render Perf');
  }, []);

  return (
    <div style={{ padding: '40px', textAlign: 'center' }}>
      <h1>個人相簿應用</h1>
      <p style={{ fontSize: '18px', color: '#666', marginTop: '20px' }}>
        安全、本地化的相片與影片管理工具
      </p>

      <div style={{ marginTop: '40px' }}>
        <Link
          to="/gallery"
          style={{
            display: 'inline-block',
            padding: '12px 32px',
            backgroundColor: '#007bff',
            color: 'white',
            textDecoration: 'none',
            borderRadius: '6px',
            fontSize: '16px',
            fontWeight: 500,
          }}
        >
          開始使用
        </Link>
      </div>

      <div style={{ marginTop: '60px', fontSize: '14px', color: '#999' }}>
        <p>✅ 完全本地化儲存（IndexedDB）</p>
        <p>✅ 支援圖片與影片</p>
        <p>✅ 自動生成縮圖</p>
        <p>✅ 零隱私追蹤</p>
      </div>
    </div>
  );
}
