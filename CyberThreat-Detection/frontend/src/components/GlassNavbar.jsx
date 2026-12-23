import React, { useState, useEffect } from 'react';
import { Bell, Play, UserCircle, Shield, Clock } from 'lucide-react';
import GlassSearch from './GlassSearch';
import GlassButton from './GlassButton';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

export const GlassNavbar = ({ onGlobalSearch, onRunDetection, activeAlertCount = 0 }) => {
  const { user } = useAuth();
  const { success, error } = useToast();
  const [time, setTime] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [running, setRunning] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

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

  const handleSearchChange = (val) => {
    setSearchQuery(val);
    if (onGlobalSearch) onGlobalSearch(val);
  };

  const handleQuickDetection = async () => {
    setRunning(true);
    try {
      const res = await api.runDetection();
      const newCount = res.data?.new_alerts_generated || 0;
      success(`Analysis complete: ${newCount} new threat alerts identified.`);
      if (onRunDetection) onRunDetection(res.data);
    } catch (err) {
      error('Failed to execute threat analysis engine.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <header
      style={{
        margin: '18px 18px 0 18px',
        padding: '12px 24px',
        borderRadius: 'var(--radius-xl)',
        background: 'rgba(17, 26, 46, 0.72)',
        backdropFilter: 'var(--glass-blur-deep)',
        WebkitBackdropFilter: 'var(--glass-blur-deep)',
        border: '1px solid var(--glass-border)',
        boxShadow: 'var(--glass-shadow)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '20px',
        position: 'sticky',
        top: '18px',
        zIndex: 40
      }}
    >
      {/* Left: Global Search & Live SOC Clock */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flex: 1 }}>
        <GlassSearch
          value={searchQuery}
          onChange={handleSearchChange}
          placeholder="Search IP, username, alert ID or event..."
        />

        <div
          className="desktop-only"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '6px 14px',
            borderRadius: '12px',
            background: 'rgba(255, 255, 255, 0.04)',
            border: '1px solid var(--glass-border)',
            fontSize: '0.775rem',
            color: 'var(--text-secondary)',
            fontFamily: 'ui-monospace, SFMono-Regular, monospace'
          }}
        >
          <Clock size={13} color="var(--accent-primary)" />
          <span>SOC LIVE: {time}</span>
        </div>
      </div>

      {/* Right: Quick Action, Notifications, Profile */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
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

        {/* Notification Bell */}
        <div style={{ position: 'relative' }}>
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '14px',
              background: 'rgba(255, 255, 255, 0.06)',
              border: '1px solid var(--glass-border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: activeAlertCount > 0 ? 'var(--threat-high)' : 'var(--text-secondary)',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              position: 'relative'
            }}
          >
            <Bell size={18} />
            {activeAlertCount > 0 && (
              <span
                style={{
                  position: 'absolute',
                  top: '7px',
                  right: '7px',
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  backgroundColor: 'var(--threat-critical)',
                  boxShadow: '0 0 6px var(--threat-critical)'
                }}
              />
            )}
          </button>

          {/* Quick Notification Dropdown */}
          {showNotifications && (
            <div
              className="glass-panel"
              style={{
                position: 'absolute',
                top: '50px',
                right: 0,
                width: '280px',
                padding: '16px',
                background: 'rgba(17, 26, 46, 0.96)',
                borderRadius: '18px',
                zIndex: 100,
                border: '1px solid var(--glass-border-light)',
                boxShadow: '0 15px 40px rgba(0,0,0,0.6)'
              }}
            >
              <div style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: '8px', color: 'var(--text-main)' }}>
                Security Notifications
              </div>
              <div style={{ fontSize: '0.775rem', color: 'var(--text-secondary)' }}>
                {activeAlertCount > 0
                  ? `${activeAlertCount} security alerts currently require investigation.`
                  : 'All security channels operating normally. No pending alerts.'}
              </div>
            </div>
          )}
        </div>

        {/* User Profile Capsule */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '5px 12px 5px 6px',
            borderRadius: '16px',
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
          <div className="desktop-only" style={{ lineHeight: 1.1 }}>
            <div style={{ fontSize: '0.8rem', fontWeight: '600', color: 'var(--text-main)' }}>
              {user?.name || 'SOC Analyst'}
            </div>
            <div style={{ fontSize: '0.675rem', color: 'var(--accent-primary)' }}>
              {user?.role || 'Lead Analyst'}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default GlassNavbar;
