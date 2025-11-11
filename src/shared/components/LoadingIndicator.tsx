import React from 'react';

export const LoadingIndicator: React.FC<{ label?: string }> = ({ label = '載入中...' }) => (
  <div style={{ fontSize: '0.85rem', opacity: 0.75 }}>{label}</div>
);
