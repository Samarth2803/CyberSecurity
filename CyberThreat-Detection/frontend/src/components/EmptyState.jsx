import React from 'react';
import { ShieldCheck } from 'lucide-react';
import GlassButton from './GlassButton';

export const EmptyState = ({
  icon: Icon = ShieldCheck,
  title = 'No Data Available',
  description = 'No security events or alerts match your current view.',
  actionLabel = null,
  onAction = null
}) => {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '60px 24px',
        textAlign: 'center',
        gap: '14px'
      }}
    >
      <div
        style={{
          width: '56px',
          height: '56px',
          borderRadius: '20px',
          background: 'rgba(255, 255, 255, 0.05)',
          border: '1px solid var(--glass-border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--accent-primary)',
          backdropFilter: 'blur(10px)',
          boxShadow: '0 8px 25px rgba(0,0,0,0.3)'
        }}
      >
        <Icon size={26} />
      </div>
      <div>
        <h4 style={{ fontSize: '1.05rem', fontWeight: 600, color: 'var(--text-main)', marginBottom: '4px' }}>
          {title}
        </h4>
        <p style={{ fontSize: '0.825rem', color: 'var(--text-secondary)', maxWidth: '380px' }}>
          {description}
        </p>
      </div>
      {actionLabel && onAction && (
        <div style={{ marginTop: '8px' }}>
          <GlassButton variant="primary" size="sm" onClick={onAction}>
            {actionLabel}
          </GlassButton>
        </div>
      )}
    </div>
  );
};

export default EmptyState;
