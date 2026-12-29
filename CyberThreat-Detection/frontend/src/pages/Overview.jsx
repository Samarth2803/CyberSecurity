import React, { useState, useEffect } from 'react';
import { useOutletContext, useNavigate } from 'react-router-dom';
import {
  Shield,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  Activity,
  ArrowRight,
  ExternalLink,
  Flame,
  User,
  Clock,
  RefreshCw
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import GlassStatCard from '../components/GlassStatCard';
import GlassCard from '../components/GlassCard';
import GlassButton from '../components/GlassButton';
import { GlassSeverityBadge, GlassStatusBadge, GlassEventStatusBadge } from '../components/GlassBadge';
import GlassDrawer from '../components/GlassDrawer';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import api from '../services/api';

const SEVERITY_COLORS = {
  HIGH: '#FF7043',
  CRITICAL: '#FF4D67',
  MEDIUM: '#FFCA65',
  LOW: '#4ADE80',
};

export const Overview = () => {
  const { dashboardData, refreshSummary, syncStatus = {} } = useOutletContext();
  const navigate = useNavigate();
  const { syncing = false, syncError = '', lastSynced = null, isOnline = true } = syncStatus;

  const [loading, setLoading] = useState(!dashboardData);
  const [activityData, setActivityData] = useState([]);
  const [threatDistribution, setThreatDistribution] = useState([]);
  const [recentEvents, setRecentEvents] = useState([]);
  const [resolvedCount, setResolvedCount] = useState(0);
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [newNote, setNewNote] = useState('');
  const [submittingNote, setSubmittingNote] = useState(false);

  useEffect(() => {
    loadOverviewTelemetry();
  }, []);

  const loadOverviewTelemetry = async () => {
    try {
      setLoading(true);
      const [actRes, threatRes, eventsRes, resolvedRes] = await Promise.all([
        api.getLoginActivity(),
        api.getThreatDistribution(),
        api.getSecurityLogs({ limit: 6 }),
        api.getAlerts({ status: 'RESOLVED', limit: 500 })
      ]);
      setActivityData(actRes.data || []);
      setThreatDistribution(threatRes.data || []);
      setRecentEvents(eventsRes.data || []);
      setResolvedCount((resolvedRes.data || []).length);
    } catch (err) {
      console.error('Failed to load dashboard telemetry:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenAlertDrawer = async (alert) => {
    try {
      const res = await api.getAlertById(alert.id);
      setSelectedAlert(res.data);
    } catch {
      setSelectedAlert(alert);
    }
    setIsDrawerOpen(true);
  };

  const handleUpdateStatus = async (status) => {
    if (!selectedAlert) return;
    try {
      const res = await api.updateAlertStatus(selectedAlert.id, status);
      setSelectedAlert(res.data);
      refreshSummary();
      loadOverviewTelemetry();
    } catch (err) {
      console.error('Failed to update alert status:', err);
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!newNote.trim() || !selectedAlert) return;
    setSubmittingNote(true);
    try {
      await api.addAlertNote(selectedAlert.id, newNote);
      setNewNote('');
      const updated = await api.getAlertById(selectedAlert.id);
      setSelectedAlert(updated.data);
      refreshSummary();
    } catch (err) {
      console.error('Failed to add note:', err);
    } finally {
      setSubmittingNote(false);
    }
  };

  const summary = dashboardData || {
    total_events: 0,
    total_failed_logins: 0,
    total_successful_logins: 0,
    total_alerts: 0,
    high_severity_alerts: 0,
    medium_severity_alerts: 0,
    low_severity_alerts: 0,
    top_suspicious_ips: [],
    recent_alerts: []
  };

  const donutData = threatDistribution.map((item) => ({
    name: item.threat_type.replace(/_/g, ' '),
    value: item.count,
    color: SEVERITY_COLORS[item.severity] || '#69C8FF'
  }));

  if (loading && !dashboardData) {
    return <LoadingSpinner size={40} message="Synthesizing SOC Intelligence Overview..." />;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
      {/* Page Heading */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1
            style={{
              fontSize: '2rem',
              fontWeight: '800',
              color: 'var(--text-main)',
              letterSpacing: '-0.03em',
              lineHeight: 1.15
            }}
          >
            Security Overview
          </h1>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Real-time visibility into your security environment.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '12px' }}>
          <GlassButton
            variant="secondary"
            icon={Activity}
            loading={syncing}
            onClick={() => {
              loadOverviewTelemetry();
              refreshSummary();
            }}
          >
            {syncing ? 'Syncing Telemetry' : 'Refresh Data'}
          </GlassButton>
          <GlassButton
            variant="primary"
            onClick={() => navigate('/detection')}
          >
            Threat Analysis Center
          </GlassButton>
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          padding: '9px 14px',
          borderRadius: '12px',
          background: syncError || !isOnline ? 'var(--threat-high-bg)' : 'rgba(255,255,255,0.035)',
          border: `1px solid ${syncError || !isOnline ? 'var(--threat-high-border)' : 'var(--glass-border)'}`,
          color: syncError || !isOnline ? 'var(--threat-high)' : 'var(--text-secondary)',
          fontSize: '0.75rem',
        }}
      >
        <span>
          {!isOnline
            ? 'Browser is offline. Cached telemetry remains visible.'
            : syncError
            ? syncError
            : `Telemetry operational${lastSynced ? ` • updated ${lastSynced.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}` : ''}`}
        </span>
        {syncing && <RefreshCw size={14} className="spin-icon" />}
      </div>

      {/* Dynamic DEFCON / SOC Posture Banner */}
      <div
        className="glass-panel"
        style={{
          padding: '18px 24px',
          borderRadius: '20px',
          background: summary.high_severity_alerts > 0
            ? 'linear-gradient(135deg, rgba(255, 77, 103, 0.16) 0%, rgba(17, 26, 46, 0.8) 100%)'
            : summary.medium_severity_alerts > 0
            ? 'linear-gradient(135deg, rgba(255, 202, 101, 0.14) 0%, rgba(17, 26, 46, 0.8) 100%)'
            : 'linear-gradient(135deg, rgba(74, 222, 128, 0.12) 0%, rgba(17, 26, 46, 0.8) 100%)',
          border: `1px solid ${
            summary.high_severity_alerts > 0
              ? 'rgba(255, 77, 103, 0.5)'
              : summary.medium_severity_alerts > 0
              ? 'rgba(255, 202, 101, 0.4)'
              : 'rgba(74, 222, 128, 0.4)'
          }`,
          boxShadow: summary.high_severity_alerts > 0
            ? '0 0 25px rgba(255, 77, 103, 0.25)'
            : '0 8px 32px rgba(0, 0, 0, 0.35)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '16px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: summary.high_severity_alerts > 0
                ? 'rgba(255, 77, 103, 0.25)'
                : summary.medium_severity_alerts > 0
                ? 'rgba(255, 202, 101, 0.25)'
                : 'rgba(74, 222, 128, 0.25)',
              border: `1px solid ${
                summary.high_severity_alerts > 0
                  ? 'var(--threat-critical)'
                  : summary.medium_severity_alerts > 0
                  ? 'var(--threat-medium)'
                  : 'var(--threat-low)'
              }`,
              animation: summary.high_severity_alerts > 0 ? 'pulseGlow 2s infinite ease-in-out' : 'none'
            }}
          >
            {summary.high_severity_alerts > 0 ? (
              <Flame size={26} color="var(--threat-critical)" />
            ) : summary.medium_severity_alerts > 0 ? (
              <AlertTriangle size={24} color="var(--threat-medium)" />
            ) : (
              <Shield size={24} color="var(--threat-low)" />
            )}
          </div>

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 800,
                  letterSpacing: '0.08em',
                  padding: '3px 8px',
                  borderRadius: '6px',
                  background: summary.high_severity_alerts > 0
                    ? 'rgba(255, 77, 103, 0.3)'
                    : summary.medium_severity_alerts > 0
                    ? 'rgba(255, 202, 101, 0.3)'
                    : 'rgba(74, 222, 128, 0.3)',
                  color: summary.high_severity_alerts > 0
                    ? 'var(--threat-critical)'
                    : summary.medium_severity_alerts > 0
                    ? 'var(--threat-medium)'
                    : 'var(--threat-low)'
                }}
              >
                {summary.high_severity_alerts > 0
                  ? 'DEFCON 2 • ACTIVE THREAT DETECTED'
                  : summary.medium_severity_alerts > 0
                  ? 'DEFCON 3 • ELEVATED SURVEILLANCE'
                  : 'DEFCON 5 • POSTURE NORMAL'}
              </span>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                HEURISTIC SLIDING CORRELATION ENGINE
              </span>
            </div>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-main)', marginTop: '4px', fontWeight: 500 }}>
              {summary.high_severity_alerts > 0
                ? `${summary.high_severity_alerts} High-severity brute-force attack vectors detected. Immediate triage recommended.`
                : summary.medium_severity_alerts > 0
                ? `${summary.medium_severity_alerts} Medium-priority heuristics flagged for analyst inspection.`
                : 'Zero anomalous login bursts. System integrity verified across all log ingesters.'}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '0.75rem',
              color: 'var(--threat-low)',
              background: 'rgba(74, 222, 128, 0.1)',
              padding: '6px 12px',
              borderRadius: '20px',
              border: '1px solid rgba(74, 222, 128, 0.25)'
            }}
          >
            <span style={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: 'var(--threat-low)' }} />
            <span>FastAPI Core: ONLINE</span>
          </div>

          <GlassButton
            size="sm"
            variant={summary.high_severity_alerts > 0 ? 'primary' : 'secondary'}
            onClick={() => navigate('/alerts')}
            icon={ArrowRight}
          >
            Triage Active Incidents
          </GlassButton>
        </div>
      </div>

      {/* 4 Glass Stat Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: '18px'
        }}
      >
        <GlassStatCard
          title="Total Events"
          value={summary.total_events}
          icon={Shield}
          accentColor="var(--accent-primary)"
          trend={{ value: 'Real-time', isPositive: true, label: 'Ingested logs' }}
          subtitle="Processed in database"
          onClick={() => navigate('/logs')}
        />

        <GlassStatCard
          title="Failed Logins"
          value={summary.total_failed_logins}
          icon={ShieldAlert}
          accentColor="var(--threat-high)"
          trend={{
            value: summary.total_failed_logins > 0 ? `${summary.total_failed_logins} failed` : '0',
            isAlert: summary.total_failed_logins > 5,
            label: 'Authentication failures'
          }}
          subtitle="Anomaly detection target"
          onClick={() => navigate('/logs')}
        />

        <GlassStatCard
          title="Active Threats"
          value={summary.total_alerts}
          icon={AlertTriangle}
          accentColor="var(--threat-critical)"
          trend={{
            value: `${summary.high_severity_alerts} High`,
            isAlert: summary.high_severity_alerts > 0,
            label: 'Priority escalations'
          }}
          subtitle={`${summary.medium_severity_alerts} Medium, ${summary.low_severity_alerts} Low`}
          onClick={() => navigate('/alerts')}
        />

        <GlassStatCard
          title="Resolved Alerts"
          value={resolvedCount}
          icon={CheckCircle2}
          accentColor="var(--threat-low)"
          trend={{ value: 'Mitigated', isPositive: true, label: 'Remediated incidents' }}
          subtitle="Verified closed alerts"
          onClick={() => navigate('/alerts')}
        />
      </div>

      {/* Charts Row: Login Activity Timeline & Threat Distribution Donut */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
          gap: '20px'
        }}
      >
        {/* Area Chart: Login Activity */}
        <GlassCard style={{ minHeight: '340px', display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: '700', color: 'var(--text-main)' }}>
                Login Activity Dynamics
              </h3>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                Timeline of successful vs. failed authentication attempts
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', fontSize: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--threat-critical)' }} />
                <span style={{ color: 'var(--text-secondary)' }}>Failed</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--accent-primary)' }} />
                <span style={{ color: 'var(--text-secondary)' }}>Success</span>
              </div>
            </div>
          </div>

          <div style={{ flex: 1, width: '100%', minHeight: '220px' }}>
            {activityData.length === 0 ? (
              <EmptyState title="No Activity Telemetry" description="Upload security logs to generate timeline telemetry." />
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={activityData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="failedGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#FF4D67" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#FF4D67" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="successGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#69C8FF" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#69C8FF" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="time_label"
                    stroke="#62728D"
                    fontSize={11}
                    tickLine={false}
                    tickFormatter={(val) => val.split(' ')[1] || val}
                  />
                  <YAxis stroke="#62728D" fontSize={11} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'rgba(17, 26, 46, 0.95)',
                      backdropFilter: 'blur(16px)',
                      border: '1px solid var(--glass-border-light)',
                      borderRadius: '12px',
                      color: '#F5F7FF',
                      fontSize: '0.8rem',
                      boxShadow: '0 8px 30px rgba(0,0,0,0.6)'
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="failed_logins"
                    stroke="#FF4D67"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#failedGradient)"
                    name="Failed Logins"
                  />
                  <Area
                    type="monotone"
                    dataKey="successful_logins"
                    stroke="#69C8FF"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#successGradient)"
                    name="Successful Logins"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </GlassCard>

        {/* Donut Chart: Threat Distribution */}
        <GlassCard style={{ minHeight: '340px', display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: '700', color: 'var(--text-main)' }}>
                Threat Distribution
              </h3>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                Active threats categorized by vector and severity
              </p>
            </div>
            <span
              style={{
                fontSize: '0.75rem',
                color: 'var(--accent-primary)',
                fontWeight: 600,
                background: 'rgba(105, 200, 255, 0.12)',
                padding: '3px 8px',
                borderRadius: '8px'
              }}
            >
              {summary.total_alerts} Total Alerts
            </span>
          </div>

          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {donutData.length === 0 ? (
              <EmptyState title="No Threat Detections" description="No security alerts active in the system." />
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', width: '100%', justifyContent: 'space-around', flexWrap: 'wrap' }}>
                <ResponsiveContainer width={180} height={180}>
                  <PieChart>
                    <Pie
                      data={donutData}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={75}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {donutData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} stroke="rgba(255,255,255,0.1)" />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'rgba(17, 26, 46, 0.95)',
                        borderRadius: '10px',
                        border: '1px solid var(--glass-border)',
                        color: '#fff',
                        fontSize: '0.75rem'
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', minWidth: '150px' }}>
                  {donutData.map((d, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: d.color }} />
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'capitalize' }}>
                          {d.name.toLowerCase()}
                        </span>
                      </div>
                      <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-main)' }}>
                        {d.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </GlassCard>
      </div>

      {/* Row: Top Suspicious IP Addresses & Recent Alerts */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))',
          gap: '20px'
        }}
      >
        {/* Top Suspicious IPs */}
        <GlassCard solid style={{ padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Flame size={18} color="var(--threat-high)" />
              <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)' }}>
                Top Suspicious IP Addresses
              </h3>
            </div>
            <GlassButton
              size="sm"
              variant="secondary"
              onClick={() => navigate('/investigations')}
            >
              Investigate
            </GlassButton>
          </div>

          {summary.top_suspicious_ips?.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.825rem', textAlign: 'center', padding: '30px' }}>
              No suspicious IP anomalies identified yet.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {summary.top_suspicious_ips.slice(0, 5).map((ipItem, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 14px',
                    borderRadius: '12px',
                    background: 'rgba(255, 255, 255, 0.03)',
                    border: '1px solid var(--glass-border)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div
                      style={{
                        fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                        fontSize: '0.85rem',
                        fontWeight: 700,
                        color: 'var(--text-main)'
                      }}
                    >
                      {ipItem.ip_address}
                    </div>
                    {ipItem.threat_types?.slice(0, 1).map((t, ti) => (
                      <GlassSeverityBadge key={ti} severity={t.includes('BRUTE') ? 'HIGH' : 'MEDIUM'} />
                    ))}
                    {ipItem.is_blocked && (
                      <span style={{ fontSize: '0.62rem', fontWeight: 700, padding: '2px 6px', borderRadius: '6px', background: 'var(--threat-critical-bg)', color: 'var(--threat-critical)', border: '1px solid var(--threat-critical-border)' }}>
                        BLOCKED
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                    {typeof ipItem.risk_score === 'number' && (
                      <span
                        className="tabular-nums"
                        title="Deterministic risk score (0–100)"
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: '8px',
                          background: 'rgba(255,255,255,0.05)',
                          color: ipItem.risk_score >= 70 ? 'var(--threat-critical)' : ipItem.risk_score >= 40 ? 'var(--threat-high)' : 'var(--threat-low)',
                          border: '1px solid var(--glass-border)',
                        }}
                      >
                        Risk {ipItem.risk_score}
                      </span>
                    )}
                    <div style={{ textAlign: 'right' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--threat-critical)' }}>
                        {ipItem.failed_count}
                      </span>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}> failures</span>
                    </div>
                    <button
                      onClick={() => navigate(`/investigations?ip=${encodeURIComponent(ipItem.ip_address)}`)}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--accent-primary)',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center'
                      }}
                    >
                      <ExternalLink size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </GlassCard>

        {/* Recent Alerts Feed */}
        <GlassCard solid style={{ padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertTriangle size={18} color="var(--threat-critical)" />
              <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)' }}>
                Recent Security Alerts
              </h3>
            </div>
            <GlassButton
              size="sm"
              variant="secondary"
              onClick={() => navigate('/alerts')}
            >
              View All Alerts
            </GlassButton>
          </div>

          {summary.recent_alerts?.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.825rem', textAlign: 'center', padding: '30px' }}>
              No recent alerts recorded.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {summary.recent_alerts.slice(0, 5).map((alert) => (
                <div
                  key={alert.id}
                  onClick={() => handleOpenAlertDrawer(alert)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 14px',
                    borderRadius: '12px',
                    background: 'rgba(255, 255, 255, 0.03)',
                    border: '1px solid var(--glass-border)',
                    cursor: 'pointer',
                    transition: 'background 0.15s ease'
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.07)')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)')}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <GlassSeverityBadge severity={alert.severity} />
                    <div>
                      <div style={{ fontSize: '0.825rem', fontWeight: 600, color: 'var(--text-main)' }}>
                        {alert.threat_type}
                      </div>
                      <div style={{ fontSize: '0.725rem', color: 'var(--text-secondary)', fontFamily: 'monospace' }}>
                        IP: {alert.ip_address}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <GlassStatusBadge status={alert.status} />
                    <ArrowRight size={14} color="var(--text-muted)" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      </div>

      {/* Alert Investigation Drawer */}
      <GlassDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        title={selectedAlert ? `Alert #${selectedAlert.id} Forensics` : 'Alert Investigation'}
        subtitle={selectedAlert?.threat_type}
      >
        {selectedAlert && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {/* Status Control */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '12px 16px',
                borderRadius: '14px',
                background: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid var(--glass-border)'
              }}
            >
              <span style={{ fontSize: '0.825rem', color: 'var(--text-secondary)' }}>Status:</span>
              <div style={{ display: 'flex', gap: '6px' }}>
                {['OPEN', 'INVESTIGATING', 'RESOLVED'].map((st) => (
                  <button
                    key={st}
                    onClick={() => handleUpdateStatus(st)}
                    style={{
                      padding: '4px 10px',
                      borderRadius: '8px',
                      fontSize: '0.725rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      border: selectedAlert.status === st ? '1px solid var(--accent-primary)' : '1px solid var(--glass-border)',
                      background: selectedAlert.status === st ? 'rgba(105, 200, 255, 0.2)' : 'transparent',
                      color: selectedAlert.status === st ? 'var(--accent-primary)' : 'var(--text-secondary)'
                    }}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {/* Forensics Specs */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div style={{ padding: '12px', borderRadius: '12px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)' }}>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Source IP</span>
                <div style={{ fontSize: '0.9rem', fontWeight: 700, fontFamily: 'monospace', color: 'var(--text-main)', marginTop: '2px' }}>
                  {selectedAlert.ip_address}
                </div>
              </div>
              <div style={{ padding: '12px', borderRadius: '12px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)' }}>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Target Account</span>
                <div style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-main)', marginTop: '2px' }}>
                  {selectedAlert.username || 'Multiple'}
                </div>
              </div>
              <div style={{ padding: '12px', borderRadius: '12px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)' }}>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Failed Attempts</span>
                <div style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--threat-critical)', marginTop: '2px' }}>
                  {selectedAlert.failed_attempts} Attempts
                </div>
              </div>
              <div style={{ padding: '12px', borderRadius: '12px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)' }}>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Severity</span>
                <div style={{ marginTop: '2px' }}>
                  <GlassSeverityBadge severity={selectedAlert.severity} />
                </div>
              </div>
            </div>

            {/* Forensic Description */}
            <div style={{ padding: '14px', borderRadius: '12px', background: 'rgba(255, 77, 103, 0.08)', border: '1px solid rgba(255, 77, 103, 0.25)' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--threat-critical)', textTransform: 'uppercase' }}>
                Forensic Analysis Narrative
              </span>
              <p style={{ fontSize: '0.825rem', color: 'var(--text-main)', marginTop: '6px', lineHeight: 1.4 }}>
                {selectedAlert.description}
              </p>
            </div>

            {/* Analyst Notes */}
            <div>
              <h4 style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-main)', marginBottom: '10px' }}>
                SOC Analyst Notes ({selectedAlert.notes?.length || 0})
              </h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '180px', overflowY: 'auto', marginBottom: '14px' }}>
                {selectedAlert.notes?.length === 0 ? (
                  <p style={{ fontSize: '0.775rem', color: 'var(--text-muted)' }}>No investigation notes added yet.</p>
                ) : (
                  selectedAlert.notes?.map((n) => (
                    <div key={n.id} style={{ padding: '10px', borderRadius: '10px', background: 'rgba(255,255,255,0.04)', border: '1px solid var(--glass-border)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: 'var(--accent-primary)', marginBottom: '4px' }}>
                        <span>{n.author_name}</span>
                        <span>{new Date(n.created_at).toLocaleTimeString()}</span>
                      </div>
                      <p style={{ fontSize: '0.8rem', color: 'var(--text-main)' }}>{n.note}</p>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleAddNote} style={{ display: 'flex', gap: '8px' }}>
                <input
                  type="text"
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="Add analyst note..."
                  className="glass-input"
                  style={{ flex: 1, fontSize: '0.8rem' }}
                />
                <GlassButton variant="primary" size="sm" type="submit" loading={submittingNote}>
                  Post Note
                </GlassButton>
              </form>
            </div>
          </div>
        )}
      </GlassDrawer>
    </div>
  );
};

export default Overview;
