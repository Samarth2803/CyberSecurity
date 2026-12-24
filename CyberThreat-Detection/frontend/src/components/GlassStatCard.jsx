import React from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

export const GlassStatCard = ({
  title,
  value,
  subtitle,
  icon: Icon,
  accentColor = 'var(--accent-primary)',
  trend = null, // e.g., { value: '+12%', isPositive: false, label: 'vs last window' }
  onClick
}) => {
  return (
    <div
      onClick={onClick}
      className="glass-panel glass-panel-interactive"
      style={{
        padding: '22px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        cursor: onClick ? 'pointer' : 'default',
        position: 'relative',
        overflow: 'hidden',
        minHeight: '140px',
        border: '1px solid var(--glass-border)',
      }}
    >
      {/* Top Accent Hairline */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: '16px',
          right: '16px',
          height: '2px',
          borderRadius: '0 0 2px 2px',
          background: `linear-gradient(90deg, transparent, ${accentColor}, transparent)`,
          opacity: 0.65,
          pointerEvents: 'none',
        }}
      />

      {/* Top Header: Title & Icon */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span
            style={{
              fontSize: '0.775rem',
              fontWeight: '600',
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              color: 'var(--text-secondary)',
            }}
          >
            {title}
          </span>
          <div
            className="tabular-nums"
            style={{
              fontSize: '2.25rem',
              fontWeight: '700',
              color: 'var(--text-main)',
              letterSpacing: '-0.03em',
              fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif',
              marginTop: '4px',
              lineHeight: 1.1
            }}
          >
            {typeof value === 'number' ? value.toLocaleString() : value ?? '0'}
          </div>
        </div>

        {Icon && (
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '16px',
              background: `radial-gradient(circle, ${accentColor}25 0%, ${accentColor}08 100%)`,
              border: `1px solid ${accentColor}40`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: accentColor,
              boxShadow: `0 4px 15px ${accentColor}20`,
            }}
          >
            <Icon size={20} />
          </div>
        )}
      </div>

      {/* Bottom Footer: Trend & Subtitle */}
      <div
        style={{
          marginTop: '16px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          fontSize: '0.775rem',
        }}
      >
        {trend && (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '3px',
              padding: '2px 8px',
              borderRadius: '12px',
              fontWeight: '600',
              backgroundColor: trend.isAlert
                ? 'var(--threat-critical-bg)'
                : trend.isPositive
                ? 'var(--threat-low-bg)'
                : 'rgba(255, 255, 255, 0.08)',
              color: trend.isAlert
                ? 'var(--threat-critical)'
                : trend.isPositive
                ? 'var(--threat-low)'
                : 'var(--text-secondary)',
              border: `1px solid ${
                trend.isAlert
                  ? 'var(--threat-critical-border)'
                  : trend.isPositive
                  ? 'var(--threat-low-border)'
                  : 'var(--glass-border)'
              }`,
            }}
          >
            {trend.isAlert || !trend.isPositive ? (
              <TrendingUp size={12} />
            ) : trend.isPositive ? (
              <TrendingDown size={12} />
            ) : (
              <Minus size={12} />
            )}
            <span>{trend.value}</span>
          </div>
        )}

        <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
          {subtitle || (trend?.label ? trend.label : 'Active SOC telemetry')}
        </span>
      </div>

      {/* Ambient Liquid Sheen */}
      <div
        style={{
          position: 'absolute',
          bottom: '-30px',
          right: '-30px',
          width: '100px',
          height: '100px',
          borderRadius: '50%',
          background: accentColor,
          filter: 'blur(45px)',
          opacity: 0.12,
          pointerEvents: 'none',
        }}
      />
    </div>
  );
};

export default GlassStatCard;
