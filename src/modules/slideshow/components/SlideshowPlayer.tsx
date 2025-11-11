import { useEffect, useRef, useState } from 'react';
import { useStableObjectUrl } from '@/shared/hooks/useStableObjectUrl';
import type { PhotoRecord } from '@/modules/storage/indexeddb/schema';

export interface SlideshowPlayerProps {
  photos: PhotoRecord[]; // 來源相片（會使用其 file 或 thumbnail）
  initialIndex?: number;
  onClose: () => void;
}

type Mode = 'loop' | 'random';

const SPEED_OPTIONS: { label: string; ms: number }[] = [
  { label: '快 (2s)', ms: 2000 },
  { label: '標準 (4s)', ms: 4000 },
  { label: '慢 (6s)', ms: 6000 },
];

export function SlideshowPlayer({ photos, initialIndex = 0, onClose }: SlideshowPlayerProps) {
  const [current, setCurrent] = useState(initialIndex);
  const [playing, setPlaying] = useState(true);
  const [mode, setMode] = useState<Mode>('loop');
  const [speed, setSpeed] = useState<number>(SPEED_OPTIONS[1].ms);
  const [fade, setFade] = useState(false);
  const timerRef = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Clean timer
  const clearTimer = () => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const next = () => {
    if (photos.length === 0) return;
    setFade(true);
    setTimeout(() => setFade(false), 250);
    setCurrent((prev) => {
      if (mode === 'random') {
        if (photos.length < 2) return prev;
        let idx = prev;
        while (idx === prev) {
          idx = Math.floor(Math.random() * photos.length);
        }
        return idx;
      }
      return (prev + 1) % photos.length;
    });
  };

  const prev = () => {
    if (photos.length === 0) return;
    setFade(true);
    setTimeout(() => setFade(false), 250);
    setCurrent((prev) => (prev - 1 + photos.length) % photos.length);
  };

  // Autoplay effect
  useEffect(() => {
    clearTimer();
    if (playing) {
      timerRef.current = window.setTimeout(() => {
        next();
      }, speed);
    }
    return clearTimer;
  }, [playing, current, speed, mode, photos.length]);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        next();
      } else if (e.key === 'ArrowLeft') {
        prev();
      } else if (e.key === ' ') {
        e.preventDefault();
        setPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [photos.length, mode]);

  // Object URL handling
  const currentPhoto = photos[current];
  const imageUrl = useStableObjectUrl(
    currentPhoto ? (currentPhoto.file || currentPhoto.thumbnail) : null,
    { maxStaleUrls: 10 }
  );

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0,0,0,0.85)',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 20000,
      }}
    >
      {/* Toolbar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          padding: '10px 20px',
          background: 'rgba(0,0,0,0.6)',
          color: 'white',
          fontSize: '14px',
        }}
      >
        <strong style={{ fontSize: '16px' }}>幻燈片播放</strong>
        <span style={{ opacity: 0.7 }}>({photos.length} 張)</span>
        <button
          onClick={() => setPlaying((p) => !p)}
          style={btnStyle}
        >{playing ? '⏸ 暫停' : '▶ 播放'}</button>
        <button onClick={prev} style={btnStyle} disabled={photos.length === 0}>← 上一張</button>
        <button onClick={next} style={btnStyle} disabled={photos.length === 0}>下一張 →</button>
        <select
          value={speed}
          onChange={(e) => setSpeed(Number(e.target.value))}
          style={selectStyle}
        >
          {SPEED_OPTIONS.map((opt) => (
            <option key={opt.ms} value={opt.ms}>{opt.label}</option>
          ))}
        </select>
        <select
          value={mode}
          onChange={(e) => setMode(e.target.value as Mode)}
          style={selectStyle}
        >
          <option value="loop">循環</option>
          <option value="random">隨機</option>
        </select>
        <button onClick={onClose} style={{ ...btnStyle, marginLeft: 'auto', backgroundColor: '#dc3545' }}>✕ 關閉</button>
      </div>

      {/* Image stage */}
      <div
        ref={containerRef}
        style={{
          flex: 1,
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
      >
        {photos.length === 0 && (
          <div style={{ color: '#bbb', fontSize: '18px' }}>沒有可播放的相片</div>
        )}
        {imageUrl && (
          <img
            src={imageUrl}
            alt={currentPhoto.fileName}
            style={{
              maxWidth: '90%',
              maxHeight: '85%',
              objectFit: 'contain',
              borderRadius: '12px',
              boxShadow: '0 8px 30px rgba(0,0,0,0.35)',
              transition: 'opacity 0.25s ease',
              opacity: fade ? 0 : 1,
            }}
          />
        )}
        {/* Counter */}
        {photos.length > 0 && (
          <div
            style={{
              position: 'absolute',
              bottom: '20px',
              right: '30px',
              color: 'white',
              fontSize: '13px',
              background: 'rgba(0,0,0,0.4)',
              padding: '6px 10px',
              borderRadius: '6px',
            }}
          >
            {current + 1} / {photos.length}
          </div>
        )}
      </div>
    </div>
  );
}

const btnStyle: React.CSSProperties = {
  padding: '6px 12px',
  backgroundColor: '#007bff',
  color: 'white',
  border: 'none',
  borderRadius: '4px',
  fontSize: '13px',
  cursor: 'pointer',
};

const selectStyle: React.CSSProperties = {
  padding: '6px 8px',
  backgroundColor: 'white',
  color: '#333',
  border: '1px solid #ced4da',
  borderRadius: '4px',
  fontSize: '13px',
  cursor: 'pointer',
};
