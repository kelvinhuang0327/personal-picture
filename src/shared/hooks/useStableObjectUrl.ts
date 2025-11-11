import { useEffect, useRef, useState, useCallback } from 'react';

/**
 * useStableObjectUrl
 * Safari (WebKit) 仍可能在快速切換或重排時重新要求上一個 blob URL，若已被 revoke 會出現 WebKitBlobResource error 1。
 * 本 hook 延遲釋放舊 URL，並僅在 blob 物件實際改變時建立新 URL。
 * - 保留最近的幾個舊 URL（預設 5）直到組件 unmount 或超過上限才釋放，降低重取時失敗風險。
 * - 可指定 revokeDelayMs 在 unmount 前強制延遲（目前僅用於保守策略，不在切換時直接延遲）。
 */
export interface UseStableObjectUrlOptions {
  /** 最大暫存舊 URL 數量（超出立即 revoke 最早的） */
  maxStaleUrls?: number;
  /** 保守延遲釋放（僅在 unmount 時使用） */
  revokeDelayMs?: number;
}

export function useStableObjectUrl(blob: Blob | null, options?: UseStableObjectUrlOptions) {
  const { maxStaleUrls = 5, revokeDelayMs = 0 } = options || {};
  const [url, setUrl] = useState<string>('');
  const currentBlobRef = useRef<Blob | null>(null);
  const staleUrlsRef = useRef<string[]>([]);

  const generate = useCallback(() => {
    if (!blob) return;
    try {
      const newUrl = URL.createObjectURL(blob);
      if (url) {
        staleUrlsRef.current.push(url);
        // 超出上限時回收最舊的
        while (staleUrlsRef.current.length > maxStaleUrls) {
          const oldest = staleUrlsRef.current.shift();
          if (oldest) {
            try { URL.revokeObjectURL(oldest); } catch {/* ignore */}
          }
        }
      }
      setUrl(newUrl);
      currentBlobRef.current = blob;
    } catch (e) {
      // eslint-disable-next-line no-console
      console.warn('[useStableObjectUrl] Failed createObjectURL', e);
    }
  }, [blob, url, maxStaleUrls]);

  useEffect(() => {
    if (blob && currentBlobRef.current !== blob) {
      generate();
    }
  }, [blob, generate]);

  // 清理
  useEffect(() => {
    return () => {
      const cleanup = () => {
        if (url) {
          try { URL.revokeObjectURL(url); } catch {/* ignore */}
        }
        staleUrlsRef.current.forEach(u => {
          try { URL.revokeObjectURL(u); } catch {/* ignore */}
        });
        staleUrlsRef.current = [];
      };
      if (revokeDelayMs > 0) {
        setTimeout(cleanup, revokeDelayMs);
      } else {
        cleanup();
      }
    };
  }, [url, revokeDelayMs]);

  return url;
}
