import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  ShieldAlert,
  LayoutDashboard,
  Radio,
  FileText,
  Radar,
  AlertTriangle,
  SearchCode,
  FileBarChart,
  ScrollText,
  Settings,
  Sparkles
} from 'lucide-react';

export const GlassSidebar = ({ alertCounts = {} }) => {
  const navItems = [
    { path: '/', label: 'Overview', icon: LayoutDashboard },
    { path: '/live', label: 'Live Detection', icon: Radio, pill: 'LIVE' },
    { path: '/logs', label: 'Security Logs', icon: FileText },
    { path: '/detection', label: 'Threat Detection', icon: Radar },
    { path: '/alerts', label: 'Alerts', icon: AlertTriangle, badge: alertCounts.total_alerts },
    { path: '/investigations', label: 'Investigations', icon: SearchCode },
    { path: '/reports', label: 'Reports', icon: FileBarChart },
    { path: '/audit', label: 'Audit & Blocks', icon: ScrollText },
    { path: '/settings', label: 'Settings', icon: Settings },
  ];

  return (
    <aside
      className="desktop-only"
      style={{
        width: '260px',
        minWidth: '260px',
        margin: '18px 0 18px 18px',
        height: 'calc(100vh - 36px)',
        position: 'sticky',
        top: '18px',
        zIndex: 50,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        borderRadius: 'var(--radius-xl)',
        background: 'rgba(17, 26, 46, 0.72)',
        backdropFilter: 'var(--glass-blur-deep)',
        WebkitBackdropFilter: 'var(--glass-blur-deep)',
        border: '1px solid var(--glass-border)',
        boxShadow: 'var(--glass-shadow)',
      }}
    >
      <div>
        {/* Glowing Shield CYBERGLASS Brand Header */}
        <div
          style={{
            padding: '24px 20px 20px 20px',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)'
          }}
        >
          <div
            style={{
              position: 'relative',
              width: '42px',
              height: '42px',
              borderRadius: '14px',
              background: 'linear-gradient(135deg, #69C8FF 0%, #A78BFA 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#080D1B',
              boxShadow: '0 0 25px rgba(105, 200, 255, 0.5)',
            }}
          >
            <ShieldAlert size={24} strokeWidth={2.4} />
            <div
              style={{
                position: 'absolute',
                inset: '-2px',
                borderRadius: '16px',
                background: 'linear-gradient(135deg, rgba(255,255,255,0.6), transparent)',
                pointerEvents: 'none',
              }}
            />
          </div>

          <div>
            <div
              style={{
                fontSize: '1.25rem',
                fontWeight: '800',
                letterSpacing: '-0.02em',
                color: 'var(--text-main)',
                display: 'flex',
                alignItems: 'center',
                gap: '4px'
              }}
            >
              CYBER<span style={{ color: 'var(--accent-primary)' }}>GLASS</span>
            </div>
              <div
                style={{
                  fontSize: '0.675rem',
                  color: 'var(--text-secondary)',
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  fontWeight: '600'
                }}
              >
                SOC Defense Platform
              </div>
          </div>
        </div>

        {/* Navigation list */}
        <nav style={{ padding: '18px 12px' }}>
          <div
            style={{
              fontSize: '0.675rem',
              fontWeight: '700',
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              color: 'var(--text-muted)',
              padding: '0 12px 10px 12px'
            }}
          >
            Intelligence Operations
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.path === '/'}
                  style={({ isActive }) => ({
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '11px 14px',
                    borderRadius: '14px',
                    textDecoration: 'none',
                    fontSize: '0.875rem',
                    fontWeight: isActive ? '600' : '500',
                    transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                    background: isActive
                      ? 'linear-gradient(135deg, rgba(105, 200, 255, 0.18) 0%, rgba(167, 139, 250, 0.12) 100%)'
                      : 'transparent',
                    border: isActive
                      ? '1px solid rgba(105, 200, 255, 0.35)'
                      : '1px solid transparent',
                    color: isActive ? 'var(--text-main)' : 'var(--text-secondary)',
                    boxShadow: isActive ? '0 4px 20px rgba(105, 200, 255, 0.12)' : 'none',
                  })}
                >
                  {({ isActive }) => (
                    <>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <Icon
                          size={18}
                          color={isActive ? 'var(--accent-primary)' : 'var(--text-secondary)'}
                        />
                        <span>{item.label}</span>
                      </div>

                      {item.pill && (
                        <span
                          style={{
                            padding: '2px 7px',
                            borderRadius: '10px',
                            fontSize: '0.62rem',
                            fontWeight: '700',
                            letterSpacing: '0.06em',
                            backgroundColor: 'var(--threat-low-bg)',
                            color: 'var(--threat-low)',
                            border: '1px solid var(--threat-low-border)',
                          }}
                        >
                          {item.pill}
                        </span>
                      )}

                      {item.badge !== undefined && item.badge > 0 && (
                        <span
                          style={{
                            padding: '2px 8px',
                            borderRadius: '12px',
                            fontSize: '0.7rem',
                            fontWeight: '700',
                            backgroundColor: 'var(--threat-critical-bg)',
                            color: 'var(--threat-critical)',
                            border: '1px solid var(--threat-critical-border)',
                          }}
                        >
                          {item.badge}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Floating System Glass Footer Badge */}
      <div
        style={{
          margin: '14px',
          padding: '14px 16px',
          borderRadius: '16px',
          background: 'rgba(255, 255, 255, 0.04)',
          border: '1px solid var(--glass-border)',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span
              className="pulse-dot"
              style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                backgroundColor: 'var(--threat-low)',
                boxShadow: '0 0 8px var(--threat-low)',
              }}
            />
            <span style={{ fontSize: '0.75rem', fontWeight: '700', color: 'var(--text-main)' }}>
              SOC ENGINE
            </span>
          </div>
          <span
            style={{
              fontSize: '0.675rem',
              fontWeight: '600',
              padding: '2px 6px',
              borderRadius: '8px',
              backgroundColor: 'rgba(74, 222, 128, 0.15)',
              color: 'var(--threat-low)'
            }}
          >
            ACTIVE
          </span>
        </div>
        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
          Heuristic Rules: 4 Active<br />
          High Priority: {alertCounts.high_severity || 0} Alerts
        </div>
      </div>
    </aside>
  );
};

export default GlassSidebar;
