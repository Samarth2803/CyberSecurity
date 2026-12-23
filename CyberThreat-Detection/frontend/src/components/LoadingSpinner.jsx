import React from 'react';

export const LoadingSpinner = ({ size = 32, message = 'Loading security telemetry...' }) => {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '50px 20px',
        gap: '16px'
      }}
    >
      <div
        style={{
          width: `${size}px`,
          height: `${size}px`,
          borderRadius: '50%',
          border: '3px solid rgba(105, 200, 255, 0.15)',
          borderTopColor: 'var(--accent-primary)',
          animation: 'spin 0.8s cubic-bezier(0.4, 0, 0.2, 1) infinite',
          boxShadow: '0 0 15px rgba(105, 200, 255, 0.3)'
        }}
      />
      {message && (
        <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
          {message}
        </span>
      )}
      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default LoadingSpinner;
