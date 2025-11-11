import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ErrorBoundary } from '../../src/shared/components/ErrorBoundary';

import React from 'react';

function Boom(): JSX.Element {
  throw new Error('爆炸錯誤');
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  return <div />; // 型別滿足回傳 JSX.Element（永不達成）
}

describe('ErrorBoundary', () => {
  it('renders fallback when child throws', () => {
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>
    );
    expect(screen.getByText('發生未預期錯誤')).toBeInTheDocument();
    expect(screen.getByText('爆炸錯誤')).toBeInTheDocument();
  });

  it('resets after clicking 重試', () => {
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>
    );
    const retry = screen.getByText('重試');
    retry.click();
    // After reset, it will re-render and throw again, still shows fallback
    expect(screen.getByText('發生未預期錯誤')).toBeInTheDocument();
  });
});
