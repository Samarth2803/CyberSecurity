import React from 'react';

export const GlassButton = ({
  children,
  onClick,
  variant = 'secondary', // 'primary' | 'secondary' | 'danger'
  size = 'md', // 'sm' | 'md' | 'lg'
  icon: Icon,
  disabled = false,
  loading = false,
  className = '',
  style = {},
  type = 'button'
}) => {
  const isPrimary = variant === 'primary';
  const isDanger = variant === 'danger';

  let padding = '10px 20px';
  let fontSize = '0.875rem';
  if (size === 'sm') {
    padding = '6px 14px';
    fontSize = '0.775rem';
  } else if (size === 'lg') {
    padding = '14px 28px';
    fontSize = '1rem';
  }

  let baseStyle = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    padding: padding,
    fontSize: fontSize,
    fontWeight: '600',
    borderRadius: '16px',
    cursor: disabled || loading ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.5 : 1,
    outline: 'none',
    border: '1px solid var(--glass-border)',
    transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
    backdropFilter: 'blur(16px)',
    WebkitBackdropFilter: 'blur(16px)',
    ...style
  };

  if (isPrimary) {
    baseStyle = {
      ...baseStyle,
      background: 'linear-gradient(135deg, rgba(105, 200, 255, 0.95) 0%, rgba(167, 139, 250, 0.95) 100%)',
      color: '#080D1B',
      border: '1px solid rgba(255, 255, 255, 0.45)',
      boxShadow: '0 4px 22px rgba(105, 200, 255, 0.35)',
    };
  } else if (isDanger) {
    baseStyle = {
      ...baseStyle,
      background: 'rgba(255, 77, 103, 0.2)',
      color: 'var(--threat-critical)',
      border: '1px solid var(--threat-critical-border)',
    };
  } else {
    baseStyle = {
      ...baseStyle,
      background: 'var(--glass-surface)',
      color: 'var(--text-main)',
    };
  }

  return (
    <button
      type={type}
      onClick={disabled || loading ? undefined : onClick}
      style={baseStyle}
      className={`glass-btn ${isPrimary ? 'glass-btn-primary' : ''} ${className}`}
    >
      {loading ? (
        <span
          style={{
            width: '16px',
            height: '16px',
            border: '2px solid currentColor',
            borderTopColor: 'transparent',
            borderRadius: '50%',
            animation: 'spin 0.7s linear infinite',
            display: 'inline-block'
          }}
        />
      ) : Icon ? (
        <Icon size={size === 'sm' ? 14 : 17} />
      ) : null}
      <span>{children}</span>
    </button>
  );
};

export default GlassButton;
