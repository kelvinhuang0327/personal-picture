import React, { useEffect, useRef, useState, useCallback } from 'react';
import { PhotoRecord } from '@/modules/storage/indexeddb/schema';

/**
 * PhotoThumbnail
 * - Safely creates a single object URL per photo thumbnail blob.
 * - Avoids revoking too early (Safari/WebKit may re-request the blob causing WebKitBlobResource error 1).
 * - Cleans up on unmount or when blob changes.
 */
export interface PhotoThumbnailProps {
  photo: PhotoRecord;
  onClick?: () => void;
  className?: string;
  style?: React.CSSProperties;
}

export const PhotoThumbnail: React.FC<PhotoThumbnailProps> = ({ photo, onClick, className, style }) => {
  const [url, setUrl] = useState<string>('');
  const blobRef = useRef<Blob | null>(null);
  const staleUrlsRef = useRef<string[]>([]); // keep old URLs until unmount to avoid Safari re-request race

  const generateUrl = useCallback(() => {
    try {
      const newUrl = URL.createObjectURL(photo.thumbnail);
      if (url) {
        // Defer revocation of previous url to unmount to prevent WebKitBlobResource error 1
        staleUrlsRef.current.push(url);
      }
      setUrl(newUrl);
      blobRef.current = photo.thumbnail;
    } catch (e) {
      // Swallow and log for diagnostics; component will show empty box if failed
      // eslint-disable-next-line no-console
      console.warn('[PhotoThumbnail] Failed to create object URL', e);
    }
  }, [photo.thumbnail, url]);

  useEffect(() => {
    if (blobRef.current !== photo.thumbnail) {
      generateUrl();
    }
  }, [photo.thumbnail, generateUrl]);

  // Cleanup: revoke all URLs on unmount
  useEffect(() => {
    return () => {
      if (url) URL.revokeObjectURL(url);
      staleUrlsRef.current.forEach((old) => {
        try { URL.revokeObjectURL(old); } catch {/* ignore */}
      });
      staleUrlsRef.current = [];
    };
  }, [url]);

  return (
    <img
      src={url}
      alt={photo.fileName}
      loading="lazy"
      onClick={onClick}
  onError={() => {
        // Safari sometimes throws WebKitBlobResource error after a tag mutation re-render.
        // Attempt one retry with a fresh URL.
        if (url) {
          // Mark current URL stale (will be revoked on unmount); generate a new one.
          staleUrlsRef.current.push(url);
        }
        generateUrl();
      }}
      className={className}
      style={{
        width: '100%',
        aspectRatio: '1/1',
        objectFit: 'cover',
        display: 'block',
        backgroundColor: '#111',
        ...(style || {})
      }}
    />
  );
};
