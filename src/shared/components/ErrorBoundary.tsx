import { Component, ReactNode } from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: (error?: Error, reset?: () => void) => ReactNode;
}

// 全域錯誤邊界：攔截 render 階段未捕捉錯誤，避免整個應用白屏
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: any) {
    // 可在此加入集中紀錄（因憲章零追蹤，僅 console）
    // eslint-disable-next-line no-console
    console.error('[ErrorBoundary]', error, info);
  }

  reset = () => {
    this.setState({ hasError: false, error: undefined });
  };

  render() {
    if (this.state.hasError) {
      const Fallback = this.props.fallback;
      if (Fallback) {
        return Fallback(this.state.error, this.reset);
      }
      return (
        <div style={{ padding: '1rem', fontFamily: 'sans-serif' }}>
          <h2>發生未預期錯誤</h2>
          <p style={{ color: '#c00', whiteSpace: 'pre-wrap' }}>{this.state.error?.message}</p>
          <button onClick={this.reset} style={{ marginRight: '0.5rem' }}>重試</button>
          <button onClick={() => window.location.reload()}>重新載入</button>
        </div>
      );
    }
    return this.props.children;
  }
}

export function withErrorBoundary(node: ReactNode) {
  return <ErrorBoundary>{node}</ErrorBoundary>;
}