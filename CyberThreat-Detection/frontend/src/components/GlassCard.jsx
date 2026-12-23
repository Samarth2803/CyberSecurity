import React from 'react';

export const GlassCard = ({
  children,
  className = '',
  style = {},
  interactive = false,
  solid = false,
  glowColor = null,
  onClick
}) => {
  let combinedStyle = {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: 'var(--radius-lg)',
    padding: '24px',
    background: solid ? 'var(--glass-surface-solid)' : 'var(--glass-surface)',
    backdropFilter: 'var(--glass-blur)',
    WebkitBackdropFilter: 'var(--glass-blur)',
    border: '1px solid var(--glass-border)',
    boxShadow: 'var(--glass-shadow)',
    transition: 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
    ...style
  };

  return (
    <div
      onClick={onClick}
      style={combinedStyle}
      className={`glass-panel ${interactive ? 'glass-panel-interactive' : ''} ${className}`}
    >
      {/* Subtle liquid glow if specified */}
      {glowColor && (
        <div
          style={{
            position: 'absolute',
            top: '-25px',
            right: '-25px',
            width: '120px',
            height: '120px',
            borderRadius: '50%',
            background: glowColor,
            filter: 'blur(50px)',
            opacity: 0.15,
            pointerEvents: 'none'
          }}
        />
      )}
      {children}
    </div>
  );
};

export default GlassCard;
