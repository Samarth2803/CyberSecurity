import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Play, Clock, Search, Palette, ArrowRight, RefreshCw, LogOut, Wifi, WifiOff } from 'lucide-react';
import GlassButton from './GlassButton';
import { GlassSeverityBadge } from './GlassBadge';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

export const GlassNavbar = ({
  onOpenCommand,
  onRunDetection,
  activeAlertCount = 0,
  recentAlerts = [],
  lastSynced = null,
  theme = 'midnight',
  onToggleTheme,
  syncing = false,
  syncError = '',
  isOnline = true
}) => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { success, error } = useToast();
  const [time, setTime] = useState('');
  const [running, setRunning] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const bellRef = useRef(null);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTime(
        now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Close notification dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) {
        setShowNotifications(false);
      }
    };
    if (showNotifications) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showNotifications]);

  const handleQuickDetection = async () => {
    setRunning(true);
    try {
      const res = await api.runDetection();
      const newCount = res.data?.new_alerts_generated || 0;
      success(`Analysis complete: ${newCount} new threat alerts identified.`);
      if (onRunDetection) onRunDetection(res.data);
    } catch {
      error('Failed to execute threat analysis engine.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <header
      style={{
        margin: '18px 18px 0 18px',
        padding: '12px 22px',
        borderRadius: 'var(--radius-xl)',
        background: 'rgba(17, 26, 46, 0.72)',
        backdropFilter: 'var(--glass-blur-deep)',
        WebkitBackdropFilter: 'var(--glass-blur-deep)',
        border: '1px solid var(--glass-border)',
        boxShadow: 'var(--glass-shadow), inset 0 1px 0 rgba(255,255,255,0.08)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '16px',
        position: 'sticky',
        top: '18px',
        zIndex: 40
      }}
    >
      {/* Left: Command Palette Search Trigger & Live SOC Clock */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flex: 1, minWidth: 0 }}>
        <button
          type="button"
          onClick={onOpenCommand}
          className="glass-input"
          style={{
            width: '100%',
            maxWidth: '340px',
            height: '38px',
            borderRadius: '14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            cursor: 'pointer',
            color: 'var(--text-muted)',
            padding: '0 12px',
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis', fontSize: '0.82rem' }}>
            <Search size={15} />
            <span>Search IPs, views, actions...</span>
          </span>
          <span className="kbd-chip desktop-only">Ctrl K</span>
        </button>

        <div
          className="desktop-only tabular-nums"
          title={lastSynced ? `Last synced at ${lastSynced.toLocaleTimeString()}` : 'Waiting for telemetry sync'}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '6px 13px',
            borderRadius: '12px',
            background: 'rgba(255, 255, 255, 0.04)',
            border: '1px solid var(--glass-border)',
            fontSize: '0.75rem',
            color: 'var(--text-secondary)',
            fontFamily: 'JetBrains Mono, ui-monospace, SFMono-Regular, monospace',
            whiteSpace: 'nowrap',
          }}
        >
          <span
            className={lastSynced ? 'pulse-dot' : ''}
            style={{
              width: '7px',
              height: '7px',
              borderRadius: '50%',
              backgroundColor: lastSynced ? 'var(--threat-low)' : 'var(--text-muted)',
              boxShadow: lastSynced ? '0 0 8px var(--threat-low)' : 'none',
            }}
          />
          <Clock size={12} color="var(--accent-primary)" />
          <span>{time}</span>
        </div>

        <div
          className="desktop-only"
          title={syncError || (lastSynced ? `Last synced ${lastSynced.toLocaleTimeString()}` : 'Telemetry sync pending')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            color: !isOnline || syncError ? 'var(--threat-high)' : 'var(--threat-low)',
            fontSize: '0.72rem',
            fontWeight: 700,
            letterSpacing: '0.02em',
            whiteSpace: 'nowrap',
          }}
        >
          {isOnline && !syncError ? <Wifi size={14} /> : <WifiOff size={14} />}
          {syncing ? 'SYNCING' : isOnline ? (syncError ? 'DEGRADED' : 'LIVE') : 'OFFLINE'}
        </div>
      </div>

      {/* Right: Quick Actions, Theme Switch, Notifications, Profile */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <GlassButton
          variant="primary"
          size="sm"
          icon={Play}
          loading={running}
          onClick={handleQuickDetection}
          className="desktop-only"
        >
          Run Analysis
        </GlassButton>

        {/* Theme Switch Button */}
        <button
          type="button"
          onClick={onToggleTheme}
          title={`Switch theme (current: ${theme === 'aurora' ? 'Deep Aurora Violet' : 'Midnight Glass'})`}
          aria-label="Toggle appearance theme"
          style={{
            width: '38px',
            height: '38px',
            borderRadius: '13px',
            background: 'rgba(255, 255, 255, 0.06)',
            border: '1px solid var(--glass-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--accent-primary)',
            cursor: 'pointer',
            transition: 'all 0.2s ease',
          }}
        >
          <Palette size={17} />
        </button>

        {/* Notification Bell with Live Alert Feed */}
        <div ref={bellRef} style={{ position: 'relative' }}>
          <button
            type="button"
            onClick={() => setShowNotifications((s) => !s)}
            aria-label="Open security notifications"
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '13px',
              background: showNotifications ? 'rgba(255, 255, 255, 0.12)' : 'rgba(255, 255, 255, 0.06)',
              border: `1px solid ${showNotifications ? 'var(--glass-border-light)' : 'var(--glass-border)'}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: activeAlertCount > 0 ? 'var(--threat-high)' : 'var(--text-secondary)',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              position: 'relative'
            }}
          >
            <Bell size={17} />
            {activeAlertCount > 0 && (
              <span
                className="pulse-dot"
                style={{
                  position: 'absolute',
                  top: '7px',
                  right: '7px',
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  backgroundColor: 'var(--threat-critical)',
                  boxShadow: '0 0 8px var(--threat-critical)'
                }}
              />
            )}
          </button>

          {showNotifications && (
            <div
              className="glass-panel"
              style={{
                position: 'absolute',
                top: '48px',
                right: 0,
                width: '320px',
                padding: '14px',
                background: 'rgba(13, 20, 38, 0.96)',
                borderRadius: '18px',
                zIndex: 100,
                border: '1px solid var(--glass-border-light)',
                boxShadow: '0 20px 50px rgba(0,0,0,0.65)'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-main)' }}>
                  Security Alerts ({activeAlertCount})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShowNotifications(false);
                    if (onRunDetection) onRunDetection();
                  }}
                  title="Refresh alerts"
                  style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex' }}
                >
                  <RefreshCw size={13} />
                </button>
              </div>

              {recentAlerts.length === 0 ? (
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', padding: '12px 0', textAlign: 'center' }}>
                  All security channels clear. No active alerts.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '240px', overflowY: 'auto' }}>
                  {recentAlerts.slice(0, 5).map((alert) => (
                    <button
                      key={alert.id}
                      type="button"
                      onClick={() => {
                        setShowNotifications(false);
                        navigate(`/investigations?ip=${encodeURIComponent(alert.ip_address)}`);
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        padding: '8px 10px',
                        borderRadius: '10px',
                        background: 'rgba(255, 255, 255, 0.04)',
                        border: '1px solid var(--glass-border)',
                        cursor: 'pointer',
                        textAlign: 'left',
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '0.77rem', fontWeight: 600, color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {alert.threat_type.replace(/_/g, ' ')}
                        </div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontFamily: 'JetBrains Mono, monospace' }}>
                          {alert.ip_address}
                        </div>
                      </div>
                      <GlassSeverityBadge severity={alert.severity} />
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setShowNotifications(false);
                  navigate('/alerts');
                }}
                style={{
                  marginTop: '10px',
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '7px',
                  borderRadius: '10px',
                  background: 'rgba(105, 200, 255, 0.1)',
                  border: '1px solid var(--glass-border)',
                  color: 'var(--accent-primary)',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <span>Open Alerts Queue</span>
                <ArrowRight size={13} />
              </button>
            </div>
          )}
        </div>

        {/* User Profile Capsule + Logout */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '4px 10px 4px 5px',
            borderRadius: '15px',
            background: 'rgba(255, 255, 255, 0.05)',
            border: '1px solid var(--glass-border)'
          }}
        >
          <div
            style={{
              width: '30px',
              height: '30px',
              borderRadius: '50%',
              background: 'linear-gradient(135deg, var(--accent-primary) 0%, var(--accent-secondary) 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#080D1B',
              fontWeight: '700',
              fontSize: '0.75rem'
            }}
          >
            {user?.name ? user.name[0] : 'A'}
          </div>
          <div className="desktop-only" style={{ lineHeight: 1.15 }}>
            <div style={{ fontSize: '0.78rem', fontWeight: '600', color: 'var(--text-main)' }}>
              {user?.name || 'SOC Analyst'}
            </div>
            <div style={{ fontSize: '0.65rem', color: 'var(--accent-primary)', textTransform: 'capitalize' }}>
              {user?.role || 'analyst'}
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            title="Sign out"
            aria-label="Sign out"
            style={{
              marginLeft: '2px',
              padding: '5px',
              borderRadius: '8px',
              background: 'transparent',
              border: '1px solid transparent',
              color: 'var(--text-muted)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </header>
  );
};

export default GlassNavbar;
