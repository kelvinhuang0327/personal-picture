import React from 'react';

interface ErrorMessageProps {
  message: string | null;
}

export const ErrorMessage: React.FC<ErrorMessageProps> = ({ message }) => {
  if (!message) return null;
  return (
    <div style={{
      background: '#ffe5e5',
      color: '#a30000',
      padding: '0.5rem 0.75rem',
      borderRadius: 4,
      fontSize: '0.9rem',
      marginBottom: '0.75rem',
      border: '1px solid #ffb3b3'
    }}>
      {message}
    </div>
  );
};
