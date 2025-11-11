/*
 * HTTP Utility (MVP 低風險版)
 * 功能: 統一 fetch 包裝、重試(指數退避)、Abort 支援、錯誤結構化。
 * 不依賴外部庫，避免初期 bundle 增長。
 */

export interface HttpErrorShape {
  status: number;
  message: string;
  code?: string;
  retryable?: boolean;
  cause?: unknown;
}

export interface RequestOptions extends Omit<RequestInit, 'signal'> {
  timeoutMs?: number; // 逾時中止
  retry?: {
    attempts: number; // 最大重試次數 (不含第一次)
    baseDelayMs?: number; // 初始延遲 (預設 300ms)
    maxDelayMs?: number; // 最大延遲上限
    retryOn?: number[]; // 允許重試的 status code
  };
}

interface InternalRetryState {
  attempt: number;
}

const DEFAULT_RETRY_ON = [429, 500, 502, 503, 504];

function sleep(ms: number) {
  return new Promise((res) => setTimeout(res, ms));
}

function buildError(
  status: number,
  message: string,
  extra?: Partial<HttpErrorShape>
): HttpErrorShape {
  return { status, message, ...extra };
}

export async function httpFetch<T = unknown>(
  url: string,
  options: RequestOptions = {}
): Promise<T> {
  const controller = new AbortController();
  const { timeoutMs = 15000 } = options;
  const retryCfg = options.retry;

  const retryOn = retryCfg?.retryOn ?? DEFAULT_RETRY_ON;
  const attempts = retryCfg?.attempts ?? 0;
  const baseDelay = retryCfg?.baseDelayMs ?? 300;
  const maxDelay = retryCfg?.maxDelayMs ?? 5000;

  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const state: InternalRetryState = { attempt: 0 };

  try {
    while (true) {
      try {
        const resp = await fetch(url, {
          ...options,
          signal: controller.signal,
        });

        if (!resp.ok) {
          // 決定是否重試
          if (state.attempt < attempts && retryOn.includes(resp.status)) {
            state.attempt++;
            const delay = Math.min(
              baseDelay * 2 ** (state.attempt - 1) + Math.random() * 100,
              maxDelay
            );
            await sleep(delay);
            continue; // 進入下一輪重試
          }

          let detail: any = null;
          try {
            // 嘗試複製並解析 JSON 以取得更詳細錯誤
            detail = await resp.clone().json();
          } catch (_) {
            // 忽略非 JSON 內容
          }

          const status = resp.status || 0; // 保底，避免 polyfill 異常
          const statusText = resp.statusText || (detail?.error_description || detail?.error) || `HTTP ${status}`;

          // 調試: 印出非 2xx 回應的基礎資訊
          // eslint-disable-next-line no-console
          // (release) 移除測試期間 debug log，可用 feature flag 重新啟用
          throw buildError(status, statusText, {
            retryable: retryOn.includes(status),
            cause: detail,
          });
        }

        // 嘗試解析 JSON，若失敗則回傳為 text
        const text = await resp.text();
        try {
          return JSON.parse(text) as T;
        } catch (_) {
          return text as unknown as T;
        }
      } catch (err: any) {
        // Abort 或網路層錯誤
        if (err?.name === 'AbortError') {
          throw buildError(0, 'Request aborted/timeout', {
            code: 'ABORTED',
            retryable: false,
            cause: err,
          });
        }

        // 網路錯誤重試
        if (state.attempt < attempts) {
          state.attempt++;
          const delay = Math.min(
            baseDelay * 2 ** (state.attempt - 1) + Math.random() * 100,
            maxDelay
          );
          await sleep(delay);
          continue;
        }

        // 最終失敗
        if (err && 'status' in err) throw err;
        throw buildError(0, 'Network error', {
          code: 'NETWORK_ERROR',
          retryable: true,
          cause: err,
        });
      }
    }
  } finally {
    clearTimeout(timer);
  }
}

// 便利封裝 (GET)
export async function httpGet<T = unknown>(
  url: string,
  options?: RequestOptions
) {
  return httpFetch<T>(url, {
    ...options,
    method: 'GET',
  });
}

// 便利封裝 (POST JSON)
export async function httpPost<T = unknown, B = unknown>(
  url: string,
  body: B,
  options?: RequestOptions
) {
  return httpFetch<T>(url, {
    ...options,
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    body: JSON.stringify(body),
  });
}

// 簡易型別守衛
export function isHttpError(e: unknown): e is HttpErrorShape {
  return (
    !!e && typeof e === 'object' && 'status' in e && 'message' in e
  );
}

/*
用法示例:

try {
  const data = await httpGet<MediaItemsResponse>(photosUrl, {
    timeoutMs: 10000,
    retry: { attempts: 2, baseDelayMs: 300 },
  });
} catch (e) {
  if (isHttpError(e)) {
    if (e.status === 401) triggerReauth();
  }
}
*/
