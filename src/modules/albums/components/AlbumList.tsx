/**
 * AlbumList Component
 * 相簿列表組件 - 顯示所有相簿並支援選擇
 */

import { AlbumRecord } from '../indexeddb/schema';

interface AlbumListProps {
  albums: AlbumRecord[];
  selectedAlbumId?: string | null;
  onAlbumClick?: (albumId: string | null) => void;
  onAlbumDelete?: (albumId: string) => void;
  onAlbumEdit?: (albumId: string) => void;
  compact?: boolean;
}

export function AlbumList({
  albums,
  selectedAlbumId,
  onAlbumClick,
  onAlbumDelete,
  onAlbumEdit,
  compact = false,
}: AlbumListProps) {
  if (albums.length === 0) {
    return (
      <div style={{ padding: '20px', textAlign: 'center', color: '#999', fontSize: '14px' }}>
        還沒有建立任何相簿
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: compact ? '8px' : '12px' }}>
      {albums.map((album) => {
        const isSelected = selectedAlbumId === album.id;

        return (
          <div
            key={album.id}
            style={{
              padding: compact ? '6px 12px' : '10px 15px',
              backgroundColor: isSelected ? '#007bff' : 'white',
              color: isSelected ? 'white' : '#333',
              border: isSelected ? '2px solid #007bff' : '2px solid #dee2e6',
              borderRadius: '8px',
              cursor: 'pointer',
              fontSize: compact ? '13px' : '14px',
              fontWeight: isSelected ? 600 : 400,
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              transition: 'all 0.2s',
            }}
            onClick={() => onAlbumClick?.(isSelected ? null : album.id)}
            onMouseEnter={(e) => {
              if (!isSelected) {
                e.currentTarget.style.backgroundColor = '#f8f9fa';
                e.currentTarget.style.borderColor = '#adb5bd';
              }
            }}
            onMouseLeave={(e) => {
              if (!isSelected) {
                e.currentTarget.style.backgroundColor = 'white';
                e.currentTarget.style.borderColor = '#dee2e6';
              }
            }}
          >
            <span>📁</span>
            <span>{album.name}</span>
            <span style={{ opacity: 0.7, fontSize: '12px' }}>({album.photoIds.length})</span>

            {!compact && (
              <div
                style={{ marginLeft: 'auto', display: 'flex', gap: '4px' }}
                onClick={(e) => e.stopPropagation()}
              >
                {onAlbumEdit && (
                  <button
                    onClick={() => onAlbumEdit(album.id)}
                    style={{
                      padding: '2px 8px',
                      backgroundColor: 'transparent',
                      color: isSelected ? 'white' : '#6c757d',
                      border: 'none',
                      borderRadius: '4px',
                      fontSize: '12px',
                      cursor: 'pointer',
                    }}
                    title="編輯相簿"
                  >
                    ✏️
                  </button>
                )}
                {onAlbumDelete && (
                  <button
                    onClick={() => {
                      if (confirm(`確定要刪除相簿「${album.name}」嗎？相片不會被刪除。`)) {
                        onAlbumDelete(album.id);
                      }
                    }}
                    style={{
                      padding: '2px 8px',
                      backgroundColor: 'transparent',
                      color: isSelected ? 'white' : '#dc3545',
                      border: 'none',
                      borderRadius: '4px',
                      fontSize: '12px',
                      cursor: 'pointer',
                    }}
                    title="刪除相簿"
                  >
                    🗑️
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
