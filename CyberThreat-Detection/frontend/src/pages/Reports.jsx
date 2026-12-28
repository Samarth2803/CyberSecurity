import React, { useState, useEffect } from 'react';
import {
  FileBarChart,
  Download,
  FileSpreadsheet,
  CheckCircle,
  AlertTriangle,
  Flame,
  Shield,
  Activity,
  Calendar
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import GlassCard from '../components/GlassCard';
import GlassButton from '../components/GlassButton';
import { GlassSeverityBadge } from '../components/GlassBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

const SEVERITY_COLORS = ['#FF4D67', '#FF7043', '#FFCA65', '#4ADE80'];

export const Reports = () => {
  const { success, error } = useToast();
  const [loading, setLoading] = useState(true);
  const [alertsReport, setAlertsReport] = useState(null);
  const [eventsReport, setEventsReport] = useState(null);
  const [activityData, setActivityData] = useState([]);

  useEffect(() => {
    loadReports();
  }, []);

  const loadReports = async () => {
    try {
      setLoading(true);
      const [alRes, evRes, actRes] = await Promise.all([
        api.getAlertsReport({ format: 'json' }),
        api.getEventsReport({ format: 'json' }),
        api.getLoginActivity()
      ]);
      setAlertsReport(alRes.data);
      setEventsReport(evRes.data);
      setActivityData(actRes.data || []);
    } catch (err) {
      error('Failed to generate security analytics reports.');
    } finally {
      setLoading(false);
    }
  };

  const handleExportAlertsCsv = async () => {
    try {
      await api.downloadAlertsCsv();
      success('Alerts CSV report download initiated.');
    } catch {
      error('Failed to export alerts CSV report.');
    }
  };

  const handleExportEventsCsv = async () => {
    try {
      await api.downloadEventsCsv();
      success('Security Events CSV report download initiated.');
    } catch {
      error('Failed to export security events CSV report.');
    }
  };

  if (loading) {
    return <LoadingSpinner size={40} message="Aggregating SOC Intelligence Reports..." />;
  }

  const severityEntries = Object.entries(alertsReport?.breakdown_by_severity || {}).map(([k, v]) => ({
    name: k,
    count: v
  }));

  const statusEntries = Object.entries(eventsReport?.status_distribution || {}).map(([k, v]) => ({
    name: k,
    count: v
  }));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '2rem', fontWeight: '800', color: 'var(--text-main)', letterSpacing: '-0.03em' }}>
            Security Intelligence Reports
          </h1>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Auditable executive summaries, threat distributions, and CSV data exports.
          </p>
        </div>

        {/* Working CSV Export Buttons */}
        <div style={{ display: 'flex', gap: '12px' }}>
          <GlassButton
            variant="secondary"
            icon={Download}
            onClick={handleExportAlertsCsv}
          >
            Export Alerts CSV
          </GlassButton>
          <GlassButton
            variant="primary"
            icon={FileSpreadsheet}
            onClick={handleExportEventsCsv}
          >
            Export Security Logs CSV
          </GlassButton>
        </div>
      </div>

      {/* Summary KPI Badges */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '16px'
        }}
      >
        <div className="glass-panel" style={{ padding: '20px' }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>TOTAL ALERTS AUDITED</span>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--text-main)', marginTop: '4px' }}>
            {alertsReport?.total_alerts || 0}
          </div>
          <span style={{ fontSize: '0.75rem', color: 'var(--threat-high)' }}>
            High: {alertsReport?.breakdown_by_severity?.HIGH || 0} • Critical: {alertsReport?.breakdown_by_severity?.CRITICAL || 0}
          </span>
        </div>

        <div className="glass-panel" style={{ padding: '20px' }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>INDEXED EVENTS</span>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--accent-primary)', marginTop: '4px' }}>
            {eventsReport?.total_events_exported || 0}
          </div>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
            Indexed in Active Database
          </span>
        </div>

        <div className="glass-panel" style={{ padding: '20px' }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>FAILED AUTHENTICATIONS</span>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--threat-critical)', marginTop: '4px' }}>
            {eventsReport?.status_distribution?.FAILED || 0}
          </div>
          <span style={{ fontSize: '0.75rem', color: 'var(--threat-critical)' }}>
            Target of Brute-Force Monitoring
          </span>
        </div>

        <div className="glass-panel" style={{ padding: '20px' }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>SUCCESSFUL AUTHENTICATIONS</span>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--threat-low)', marginTop: '4px' }}>
            {eventsReport?.status_distribution?.SUCCESS || 0}
          </div>
          <span style={{ fontSize: '0.75rem', color: 'var(--threat-low)' }}>
            Normal Legitimate Logins
          </span>
        </div>
      </div>

      {/* Analytics Charts Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
          gap: '20px'
        }}
      >
        {/* Daily / Timeline Login Activity Bar Chart */}
        <GlassCard solid style={{ padding: '22px', minHeight: '320px', display: 'flex', flexDirection: 'column' }}>
          <div style={{ marginBottom: '16px' }}>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)' }}>
              Authentication Volume History
            </h3>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
              Comparative breakdown of failed vs. successful attempts
            </p>
          </div>

          <div style={{ flex: 1, minHeight: '220px' }}>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={activityData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <XAxis dataKey="time_label" stroke="#62728D" fontSize={11} tickFormatter={(v) => v.split(' ')[1] || v} />
                <YAxis stroke="#62728D" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'rgba(17, 26, 46, 0.95)',
                    borderRadius: '12px',
                    border: '1px solid var(--glass-border-light)',
                    color: '#F5F7FF',
                    fontSize: '0.75rem'
                  }}
                />
                <Bar dataKey="failed_logins" fill="#FF4D67" name="Failed" radius={[4, 4, 0, 0]} />
                <Bar dataKey="successful_logins" fill="#69C8FF" name="Successful" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        {/* Severity Distribution Chart */}
        <GlassCard solid style={{ padding: '22px', minHeight: '320px', display: 'flex', flexDirection: 'column' }}>
          <div style={{ marginBottom: '16px' }}>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)' }}>
              Threat Severity Breakdown
            </h3>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
              Distribution of incidents across priority tiers
            </p>
          </div>

          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {severityEntries.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>No severity data available.</p>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', width: '100%', justifyContent: 'space-around', flexWrap: 'wrap' }}>
                <ResponsiveContainer width={170} height={170}>
                  <PieChart>
                    <Pie data={severityEntries} cx="50%" cy="50%" outerRadius={70} dataKey="count">
                      {severityEntries.map((e, idx) => (
                        <Cell key={`cell-${idx}`} fill={SEVERITY_COLORS[idx % SEVERITY_COLORS.length]} />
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

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {severityEntries.map((s, idx) => (
                    <div key={s.name} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: SEVERITY_COLORS[idx % SEVERITY_COLORS.length] }} />
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{s.name}:</span>
                      <strong style={{ fontSize: '0.85rem', color: 'var(--text-main)' }}>{s.count}</strong>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </GlassCard>
      </div>
    </div>
  );
};

export default Reports;
