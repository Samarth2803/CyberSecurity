import React, { useState, useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Settings as SettingsIcon,
  User,
  Sliders,
  Database,
  Server,
  Palette,
  CheckCircle2,
  Save,
  RefreshCw,
  Lock
} from 'lucide-react';
import GlassCard from '../components/GlassCard';
import GlassButton from '../components/GlassButton';
import LoadingSpinner from '../components/LoadingSpinner';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

export const Settings = () => {
  const { user } = useAuth();
  const { success, error } = useToast();
  const { theme = 'midnight', setTheme } = useOutletContext() || {};

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [config, setConfig] = useState(null);
  const [systemStatus, setSystemStatus] = useState(null);

  // Form thresholds
  const [bfThreshold, setBfThreshold] = useState(5);
  const [bfWindowMinutes, setBfWindowMinutes] = useState(5);
  const [csUsers, setCsUsers] = useState(3);
  const [csWindowMinutes, setCsWindowMinutes] = useState(10);
  const [hrThreshold, setHrThreshold] = useState(15);
  const [hrWindowSeconds, setHrWindowSeconds] = useState(60);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      setLoading(true);
      const [cfgRes, statRes] = await Promise.all([
        api.getConfig(),
        api.getSystemStatus()
      ]);
      const cfgData = cfgRes.data;
      setConfig(cfgData);
      setSystemStatus(statRes.data);

      if (cfgData?.thresholds) {
        setBfThreshold(cfgData.thresholds.brute_force_threshold || 5);
        setBfWindowMinutes(cfgData.thresholds.brute_force_window_minutes || 5);
        setCsUsers(cfgData.thresholds.credential_stuffing_users || 3);
        setCsWindowMinutes(cfgData.thresholds.credential_stuffing_window_minutes || 10);
        setHrThreshold(cfgData.thresholds.high_rate_threshold || 15);
        setHrWindowSeconds(cfgData.thresholds.high_rate_window_seconds || 60);
      }
    } catch (err) {
      error('Failed to load system settings from backend.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveThresholds = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updateConfig({
        brute_force_threshold: Number(bfThreshold),
        brute_force_window_minutes: Number(bfWindowMinutes),
        credential_stuffing_users: Number(csUsers),
        credential_stuffing_window_minutes: Number(csWindowMinutes),
        high_rate_threshold: Number(hrThreshold),
        high_rate_window_seconds: Number(hrWindowSeconds)
      });
      success('Detection thresholds persisted to database and activated.');
      loadSettings();
    } catch (err) {
      error('Failed to update detection thresholds.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <LoadingSpinner size={40} message="Loading SOC configurations..." />;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
      {/* Header */}
      <div>
        <h1 style={{ fontSize: '2rem', fontWeight: '800', color: 'var(--text-main)', letterSpacing: '-0.03em' }}>
          System & SOC Settings
        </h1>
        <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
          Platform parameters, heuristic detection thresholds, and backend telemetry health.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '22px' }}>
        {/* Detection Engine Parameters Form */}
        <GlassCard solid style={{ padding: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
            <Sliders size={20} color="var(--accent-primary)" />
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-main)' }}>
              Detection Threshold Settings
            </h3>
          </div>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '20px' }}>
            Tune the sliding-window heuristic detection parameters used by the engine.
          </p>

          <form onSubmit={handleSaveThresholds} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-main)', display: 'block', marginBottom: '6px' }}>
                Brute-Force Attack Failure Threshold (Failed attempts)
              </label>
              <input
                type="number"
                min="2"
                max="50"
                value={bfThreshold}
                onChange={(e) => setBfThreshold(e.target.value)}
                className="glass-input"
                style={{ width: '100%' }}
              />
              <span style={{ fontSize: '0.725rem', color: 'var(--text-muted)', marginTop: '4px', display: 'block' }}>
                Default: 5 failed attempts triggers a HIGH severity alert.
              </span>
            </div>

            <div>
              <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-main)', display: 'block', marginBottom: '6px' }}>
                Brute-Force Time Window (Minutes)
              </label>
              <input
                type="number"
                min="1"
                max="60"
                value={bfWindowMinutes}
                onChange={(e) => setBfWindowMinutes(e.target.value)}
                className="glass-input"
                style={{ width: '100%' }}
              />
              <span style={{ fontSize: '0.725rem', color: 'var(--text-muted)', marginTop: '4px', display: 'block' }}>
                Default: 5-minute sliding evaluation window.
              </span>
            </div>

            <div>
              <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-main)', display: 'block', marginBottom: '6px' }}>
                Credential Stuffing Username Threshold
              </label>
              <input
                type="number"
                min="2"
                max="20"
                value={csUsers}
                onChange={(e) => setCsUsers(e.target.value)}
                className="glass-input"
                style={{ width: '100%' }}
              />
              <span style={{ fontSize: '0.725rem', color: 'var(--text-muted)', marginTop: '4px', display: 'block' }}>
                Distinct usernames attempted from single IP triggering alert (Default: 3).
              </span>
            </div>

            <div>
              <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-main)', display: 'block', marginBottom: '6px' }}>
                Credential Stuffing Window (Minutes)
              </label>
              <input
                type="number"
                min="1"
                max="60"
                value={csWindowMinutes}
                onChange={(e) => setCsWindowMinutes(e.target.value)}
                className="glass-input"
                style={{ width: '100%' }}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-main)', display: 'block', marginBottom: '6px' }}>
                  High-Rate Event Threshold
                </label>
                <input
                  type="number"
                  min="5"
                  max="500"
                  value={hrThreshold}
                  onChange={(e) => setHrThreshold(e.target.value)}
                  className="glass-input"
                  style={{ width: '100%' }}
                />
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-main)', display: 'block', marginBottom: '6px' }}>
                  High-Rate Window (Sec)
                </label>
                <input
                  type="number"
                  min="10"
                  max="600"
                  value={hrWindowSeconds}
                  onChange={(e) => setHrWindowSeconds(e.target.value)}
                  className="glass-input"
                  style={{ width: '100%' }}
                />
              </div>
            </div>
            <span style={{ fontSize: '0.72rem', color: 'var(--threat-low)', marginTop: '-6px' }}>
              {config?.persisted ? 'Settings are persisted in the database across restarts.' : 'Runtime configuration active.'}
            </span>

            <GlassButton
              variant="primary"
              type="submit"
              icon={Save}
              loading={saving}
              style={{ marginTop: '8px' }}
            >
              Update Detection Parameters
            </GlassButton>
          </form>
        </GlassCard>

        {/* Backend & Database Telemetry Health */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <GlassCard solid style={{ padding: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
              <Server size={20} color="var(--accent-secondary)" />
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-main)' }}>
                Infrastructure Telemetry
              </h3>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 14px', borderRadius: '12px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)' }}>
                <span style={{ fontSize: '0.825rem', color: 'var(--text-secondary)' }}>FastAPI Engine:</span>
                <span style={{ fontSize: '0.825rem', fontWeight: 600, color: systemStatus?.api_status === 'OPERATIONAL' ? 'var(--threat-low)' : 'var(--threat-medium)' }}>
                  {systemStatus?.api_status || 'UNKNOWN'}
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 14px', borderRadius: '12px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)' }}>
                <span style={{ fontSize: '0.825rem', color: 'var(--text-secondary)' }}>Database Engine:</span>
                <span style={{ fontSize: '0.825rem', fontWeight: 600, color: 'var(--accent-primary)' }}>
                  {config?.database_type || 'PostgreSQL'}
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 14px', borderRadius: '12px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)' }}>
                <span style={{ fontSize: '0.825rem', color: 'var(--text-secondary)' }}>Database Status:</span>
                <span style={{ fontSize: '0.825rem', fontWeight: 600, color: systemStatus?.database_connected ? 'var(--threat-low)' : 'var(--threat-critical)' }}>
                  {systemStatus?.database_connected ? 'Connected & Healthy' : 'Offline'}
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 14px', borderRadius: '12px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)' }}>
                <span style={{ fontSize: '0.825rem', color: 'var(--text-secondary)' }}>Total Database Events:</span>
                <span className="tabular-nums" style={{ fontSize: '0.825rem', fontWeight: 700, color: 'var(--text-main)' }}>
                  {systemStatus?.metrics?.total_logs || 0}
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 14px', borderRadius: '12px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)' }}>
                <span style={{ fontSize: '0.825rem', color: 'var(--text-secondary)' }}>Quarantined IPs:</span>
                <span className="tabular-nums" style={{ fontSize: '0.825rem', fontWeight: 700, color: 'var(--threat-critical)' }}>
                  {systemStatus?.metrics?.total_blocked_ips || 0}
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 14px', borderRadius: '12px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)' }}>
                <span style={{ fontSize: '0.825rem', color: 'var(--text-secondary)' }}>Audit Trail Records:</span>
                <span className="tabular-nums" style={{ fontSize: '0.825rem', fontWeight: 700, color: 'var(--accent-primary)' }}>
                  {systemStatus?.metrics?.total_audit_events || 0}
                </span>
              </div>
            </div>
          </GlassCard>

          {/* User Profile & Theme Preference */}
          <GlassCard solid style={{ padding: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
              <User size={20} color="var(--accent-primary)" />
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-main)' }}>
                Active Analyst Profile
              </h3>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '18px' }}>
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '16px',
                  background: 'linear-gradient(135deg, var(--accent-primary) 0%, var(--accent-secondary) 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#080D1B',
                  fontWeight: 800,
                  fontSize: '1.2rem'
                }}
              >
                {user?.name ? user.name[0] : 'S'}
              </div>
              <div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-main)' }}>
                  {user?.name || 'SOC Lead Analyst'}
                </div>
                <div style={{ fontSize: '0.775rem', color: 'var(--accent-primary)' }}>
                  {user?.email || 'analyst@soc.local'}
                </div>
              </div>
            </div>

            {/* Theme Preference */}
            <div>
              <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '8px' }}>
                Appearance Theme
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => {
                    if (setTheme) setTheme('midnight');
                    success('Switched to Midnight Glass theme.');
                  }}
                  style={{
                    padding: '10px',
                    borderRadius: '12px',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    background: theme === 'midnight' ? 'rgba(105, 200, 255, 0.18)' : 'rgba(255, 255, 255, 0.04)',
                    border: theme === 'midnight' ? '1px solid var(--accent-primary)' : '1px solid var(--glass-border)',
                    color: theme === 'midnight' ? 'var(--accent-primary)' : 'var(--text-secondary)'
                  }}
                >
                  Midnight Glass
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (setTheme) setTheme('aurora');
                    success('Switched to Deep Aurora Violet theme.');
                  }}
                  style={{
                    padding: '10px',
                    borderRadius: '12px',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    background: theme === 'aurora' ? 'rgba(192, 132, 252, 0.18)' : 'rgba(255, 255, 255, 0.04)',
                    border: theme === 'aurora' ? '1px solid var(--accent-primary)' : '1px solid var(--glass-border)',
                    color: theme === 'aurora' ? 'var(--accent-primary)' : 'var(--text-secondary)'
                  }}
                >
                  Deep Aurora Violet
                </button>
              </div>
            </div>
          </GlassCard>
        </div>
      </div>
    </div>
  );
};

export default Settings;
