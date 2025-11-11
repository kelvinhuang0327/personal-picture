/*
 * Performance Log Utility (MVP 簡易版)
 * 目的：在不引入第三方追蹤前提下收集關鍵指標供開發時觀測。
 * 特徵：in-memory、可選擇匯出 JSON、標記自動計算耗時。
 */

interface PerfEntry {
  name: string;
  start: number;
  end?: number;
  duration?: number;
  meta?: Record<string, unknown>;
}

class PerfLogger {
  private entries: PerfEntry[] = [];

  mark(name: string, meta?: Record<string, unknown>) {
    const entry: PerfEntry = { name, start: performance.now(), meta };
    this.entries.push(entry);
    return () => this.end(name);
  }

  end(name: string) {
    const entry = [...this.entries].reverse().find((e) => e.name === name && !e.end);
    if (!entry) return;
    entry.end = performance.now();
    entry.duration = +(entry.end - entry.start).toFixed(2);
  }

  measure(name: string, fn: () => void | Promise<void>, meta?: Record<string, unknown>) {
    const end = this.mark(name, meta);
    const result = fn();
    if (result instanceof Promise) {
      return result.finally(() => end());
    }
    end();
  }

  toJSON() {
    return this.entries.map(({ name, start, end, duration, meta }) => ({
      name,
      start,
      end: end ?? null,
      duration: duration ?? null,
      meta: meta ?? null,
    }));
  }

  dumpToConsole(label = 'PerfLog') {
    // 分組輸出
    // eslint-disable-next-line no-console
    console.group(label);
    this.entries.forEach((e) => {
      // eslint-disable-next-line no-console
      console.log(
        `${e.name}: ${e.duration ?? 'pending'} ms`,
        e.meta ? e.meta : ''
      );
    });
    // eslint-disable-next-line no-console
    console.groupEnd();
  }

  clear() {
    this.entries = [];
  }
}

export const perfLogger = new PerfLogger();

/*
使用示例：

// 標記事件
const end = perfLogger.mark('first-photo-fetch');
await fetchPhotos();
end(); // 計算耗時

// 包裹函式
await perfLogger.measure('render-gallery', async () => {
  await render();
});

// 輸出
perfLogger.dumpToConsole();

// CI/測試中可：JSON.stringify(perfLogger.toJSON())
*/
