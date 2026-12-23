import React from 'react';

export const GlassSeverityBadge = ({ severity }) => {
  const s = (severity || 'LOW').toUpperCase();
  let bg = 'var(--threat-low-bg)';
  let border = 'var(--threat-low-border)';
  let color = 'var(--threat-low)';

  if (s === 'CRITICAL') {
    bg = 'var(--threat-critical-bg)';
    border = 'var(--threat-critical-border)';
    color = 'var(--threat-critical)';
  } else if (s === 'HIGH') {
    bg = 'var(--threat-high-bg)';
    border = 'var(--threat-high-border)';
    color = 'var(--threat-high)';
  } else if (s === 'MEDIUM' || s === 'WARN') {
    bg = 'var(--threat-medium-bg)';
    border = 'var(--threat-medium-border)';
    color = 'var(--threat-medium)';
  }

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '5px',
        padding: '4px 10px',
        borderRadius: '20px',
        fontSize: '0.725rem',
        fontWeight: '700',
        letterSpacing: '0.04em',
        backgroundColor: bg,
        border: `1px solid ${border}`,
        color: color,
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        textTransform: 'uppercase',
      }}
    >
      <span
        style={{
          width: '6px',
          height: '6px',
          borderRadius: '50%',
          backgroundColor: color,
          boxShadow: `0 0 6px ${color}`,
        }}
      />
      {s}
    </span>
  );
};

export const GlassStatusBadge = ({ status }) => {
  const st = (status || 'OPEN').toUpperCase();
  let bg = 'rgba(255, 77, 103, 0.16)';
  let border = 'rgba(255, 77, 103, 0.4)';
  let color = 'var(--threat-critical)';

  if (st === 'INVESTIGATING') {
    bg = 'rgba(105, 200, 255, 0.16)';
    border = 'rgba(105, 200, 255, 0.4)';
    color = 'var(--accent-primary)';
  } else if (st === 'RESOLVED') {
    bg = 'rgba(74, 222, 128, 0.16)';
    border = 'rgba(74, 222, 128, 0.4)';
    color = 'var(--threat-low)';
  }

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '3px 10px',
        borderRadius: '20px',
        fontSize: '0.725rem',
        fontWeight: '600',
        backgroundColor: bg,
        border: `1px solid ${border}`,
        color: color,
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        textTransform: 'uppercase',
      }}
    >
      {st}
    </span>
  );
};

export const GlassEventStatusBadge = ({ status }) => {
  const isSuccess = (status || '').toUpperCase() === 'SUCCESS';
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '3px 9px',
        borderRadius: '14px',
        fontSize: '0.725rem',
        fontWeight: '600',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
        backgroundColor: isSuccess ? 'rgba(74, 222, 128, 0.14)' : 'rgba(255, 77, 103, 0.14)',
        color: isSuccess ? 'var(--threat-low)' : 'var(--threat-critical)',
        border: `1px solid ${isSuccess ? 'rgba(74, 222, 128, 0.35)' : 'rgba(255, 77, 103, 0.35)'}`,
      }}
    >
      {status}
    </span>
  );
};

export default GlassSeverityBadge;
