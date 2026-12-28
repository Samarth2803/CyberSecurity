import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Radio,
  FileText,
  Radar,
  AlertTriangle,
  SearchCode,
  FileBarChart,
  ScrollText,
  Settings
} from 'lucide-react';

export const FloatingTabBar = ({ alertCounts = {} }) => {
  const tabs = [
    { path: '/', label: 'Home', icon: LayoutDashboard },
    { path: '/live', label: 'Live', icon: Radio },
    { path: '/logs', label: 'Logs', icon: FileText },
    { path: '/detection', label: 'Detect', icon: Radar },
    { path: '/alerts', label: 'Alerts', icon: AlertTriangle, badge: alertCounts.total_alerts },
    { path: '/investigations', label: 'Investigate', icon: SearchCode },
    { path: '/reports', label: 'Reports', icon: FileBarChart },
    { path: '/audit', label: 'Audit', icon: ScrollText },
    { path: '/settings', label: 'Settings', icon: Settings },
  ];

  return (
    <nav
      className="mobile-only"
      style={{
        position: 'fixed',
        bottom: '16px',
        left: '16px',
        right: '16px',
        zIndex: 90,
        height: '64px',
        borderRadius: '24px',
        background: 'rgba(17, 26, 46, 0.88)',
        backdropFilter: 'var(--glass-blur-deep)',
        WebkitBackdropFilter: 'var(--glass-blur-deep)',
        border: '1px solid var(--glass-border-light)',
        boxShadow: '0 12px 40px rgba(0, 0, 0, 0.7), 0 0 20px rgba(105, 200, 255, 0.15)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-around',
        padding: '0 8px'
      }}
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        return (
          <NavLink
            key={tab.path}
            to={tab.path}
            end={tab.path === '/'}
            style={({ isActive }) => ({
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '3px',
              textDecoration: 'none',
              padding: '6px 8px',
              borderRadius: '14px',
              color: isActive ? 'var(--accent-primary)' : 'var(--text-secondary)',
              position: 'relative',
              transition: 'all 0.2s ease',
              background: isActive ? 'rgba(105, 200, 255, 0.12)' : 'transparent',
            })}
          >
            {({ isActive }) => (
              <>
                <Icon size={19} color={isActive ? 'var(--accent-primary)' : 'currentColor'} />
                <span style={{ fontSize: '0.625rem', fontWeight: isActive ? 600 : 500 }}>
                  {tab.label}
                </span>
                {tab.badge !== undefined && tab.badge > 0 && (
                  <span
                    style={{
                      position: 'absolute',
                      top: '2px',
                      right: '4px',
                      width: '6px',
                      height: '6px',
                      borderRadius: '50%',
                      backgroundColor: 'var(--threat-critical)',
                      boxShadow: '0 0 5px var(--threat-critical)'
                    }}
                  />
                )}
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
};

export default FloatingTabBar;
