import { useState } from 'react';
import { albumStorage } from '../indexeddb/albumStorage';
import type { AlbumRecord } from '../indexeddb/schema';

interface TestResultItem {
  name: string;
  success: boolean;
  detail?: string;
  error?: string;
}

interface RunSummary {
  passed: number;
  failed: number;
  total: number;
  albumsSnapshot: AlbumRecord[];
}

export function AlbumTestPanel() {
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<TestResultItem[] | null>(null);
  const [summary, setSummary] = useState<RunSummary | null>(null);
  const [expanded, setExpanded] = useState(false);

  const runTests = async () => {
    setRunning(true);
    setResults(null);
    setSummary(null);

    const localResults: TestResultItem[] = [];

    const record = async (name: string, fn: () => Promise<string | void>) => {
      try {
        const detail = await fn();
        localResults.push({ name, success: true, detail: typeof detail === 'string' ? detail : undefined });
      } catch (err: any) {
        console.error('[AlbumTestPanel] Step failed', name, err);
        localResults.push({ name, success: false, error: err?.message || String(err) });
      }
    };

    // Steps
    await record('Initialize + Clear', async () => {
      await albumStorage.initialize().catch(() => {}); // ignore if already
      await albumStorage.clearAllAlbums();
      return 'DB ready';
    });

    let favAlbum: AlbumRecord | null = null;
    await record('Create 收藏 album', async () => {
      favAlbum = await albumStorage.createAlbum({ name: '收藏' });
      return favAlbum.id;
    });

    let testAlbum: AlbumRecord | null = null;
    await record('Create 測試相簿 album', async () => {
      testAlbum = await albumStorage.createAlbum({ name: '測試相簿', description: '自動測試建立' });
      return testAlbum.id;
    });

    await record('Add demo-photo-1 to 收藏', async () => {
      if (!favAlbum) throw new Error('收藏 album missing');
      const updated = await albumStorage.addPhotoToAlbum(favAlbum.id, 'demo-photo-1');
      if (!updated.photoIds.includes('demo-photo-1')) throw new Error('Photo not inserted');
      return `${updated.photoIds.length} photos`;
    });

    await record('Add duplicate demo-photo-1 (no duplicate)', async () => {
      if (!favAlbum) throw new Error('收藏 album missing');
      const before = (await albumStorage.getAlbumById(favAlbum.id))!;
      const updated = await albumStorage.addPhotoToAlbum(favAlbum.id, 'demo-photo-1');
      if (updated.photoIds.length !== before.photoIds.length) throw new Error('Duplicate was added');
    });

    await record('Add demo-photo-2 to 收藏 & 測試相簿', async () => {
      if (!favAlbum || !testAlbum) throw new Error('Albums missing');
      await albumStorage.addPhotoToAlbum(favAlbum.id, 'demo-photo-2');
      const updated = await albumStorage.addPhotoToAlbum(testAlbum.id, 'demo-photo-2');
      return `測試相簿照片數: ${updated.photoIds.length}`;
    });

    await record('Query albums by demo-photo-2', async () => {
      const list = await albumStorage.getAlbumsByPhotoId('demo-photo-2');
      if (list.length !== 2) throw new Error(`Expected 2 albums, got ${list.length}`);
      return list.map(a => a.name).join(', ');
    });

    await record('Remove demo-photo-1 from 收藏', async () => {
      if (!favAlbum) throw new Error('收藏 album missing');
      const updated = await albumStorage.removePhotoFromAlbum(favAlbum.id, 'demo-photo-1');
      if (updated.photoIds.includes('demo-photo-1')) throw new Error('Photo not removed');
      return `${updated.photoIds.length} remaining`;
    });

    const snapshot = await albumStorage.getAllAlbums();
    const passed = localResults.filter(r => r.success).length;
    const failed = localResults.length - passed;

    setResults(localResults);
    setSummary({ passed, failed, total: localResults.length, albumsSnapshot: snapshot });
    setRunning(false);
  };

  return (
    <div style={{
      marginTop: '15px',
      padding: '12px 16px',
      background: '#fff8e1',
      border: '1px solid #ffe58f',
      borderRadius: '8px',
      fontSize: '13px'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <strong>相簿一鍵測試 (開發)</strong>
        <button
          onClick={() => runTests()}
          disabled={running}
          style={{
            padding: '6px 12px',
            backgroundColor: running ? '#6c757d' : '#fa8c16',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: running ? 'not-allowed' : 'pointer'
          }}
        >{running ? '執行中…' : '執行測試'}</button>
        {summary && (
          <span style={{ fontWeight: 500 }}>
            結果：{summary.passed}/{summary.total} ✅ {summary.failed > 0 && `${summary.failed} ❌`}
          </span>
        )}
        {results && (
          <button
            onClick={() => setExpanded(e => !e)}
            style={{
              padding: '4px 10px',
              background: '#1890ff',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer'
            }}
          >{expanded ? '隱藏詳情' : '顯示詳情'}</button>
        )}
      </div>
      {expanded && results && (
        <div style={{ marginTop: '10px' }}>
          <ol style={{ margin: 0, paddingLeft: '18px' }}>
            {results.map(r => (
              <li key={r.name} style={{ marginBottom: '4px' }}>
                <span style={{ fontWeight: 500 }}>{r.name}</span>{' '}
                {r.success ? <span style={{ color: '#52c41a' }}>✔</span> : <span style={{ color: '#ff4d4f' }}>✖</span>}
                {r.detail && <span style={{ marginLeft: '6px', opacity: 0.7 }}>{r.detail}</span>}
                {r.error && <span style={{ marginLeft: '6px', color: '#ff4d4f' }}>{r.error}</span>}
              </li>
            ))}
          </ol>
          {summary && (
            <div style={{ marginTop: '8px', fontSize: '12px', opacity: 0.8 }}>
              <div>目前相簿快照：{summary.albumsSnapshot.length} 個</div>
              <ul style={{ margin: '4px 0 0 16px', padding: 0 }}>
                {summary.albumsSnapshot.map(a => (
                  <li key={a.id}>{a.name} ({a.photoIds.length} 張)</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      <div style={{ marginTop: '8px', fontSize: '11px', opacity: 0.7 }}>
        注意：此測試會清空現有相簿資料 (僅 IndexedDB)。
      </div>
    </div>
  );
}
