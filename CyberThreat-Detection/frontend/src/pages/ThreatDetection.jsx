import React, { useState, useEffect } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import {
  Radar,
  Play,
  ShieldAlert,
  Flame,
  CheckCircle,
  AlertTriangle,
  Info,
  Clock,
  Sparkles,
  ArrowRight
} from 'lucide-react';
import GlassCard from '../components/GlassCard';
import GlassButton from '../components/GlassButton';
import GlassStatCard from '../components/GlassStatCard';
import { GlassSeverityBadge, GlassStatusBadge } from '../components/GlassBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

export const ThreatDetection = () => {
  const { dashboardData, refreshSummary } = useOutletContext();
  const navigate = useNavigate();
  const { success, error } = useToast();

  const [loadingOverview, setLoadingOverview] = useState(true);
  const [running, setRunning] = useState(false);
  const [overviewData, setOverviewData] = useState(null);
  const [analysisResult, setAnalysisResult] = useState(null);

  useEffect(() => {
    fetchDetectionOverview();
  }, []);

  const fetchDetectionOverview = async () => {
    try {
      setLoadingOverview(true);
      const res = await api.getDetectionOverview();
      setOverviewData(res.data);
    } catch (err) {
      error('Failed to connect to Threat Detection Engine.');
    } finally {
      setLoadingOverview(false);
    }
  };

  const handleRunAnalysis = async () => {
    setRunning(true);
    setAnalysisResult(null);
    try {
      const res = await api.runDetection();
      setAnalysisResult(res.data);
      success(
        `Analysis Complete: Scanned ${res.data.total_scanned_events} events. Generated ${res.data.new_alerts_generated} new alerts.`
      );
      fetchDetectionOverview();
      refreshSummary();
    } catch (err) {
      error('Threat analysis execution failed.');
    } finally {
      setRunning(false);
    }
  };

  if (loadingOverview && !overviewData) {
    return <LoadingSpinner size={40} message="Connecting to CyberGlass Detection Engine..." />;
  }

  const rules = overviewData?.rules || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '2rem', fontWeight: '800', color: 'var(--text-main)', letterSpacing: '-0.03em' }}>
            Threat Detection Control Center
          </h1>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Multi-rule heuristic & sliding-window behavioral analysis engine.
          </p>
        </div>

        {/* Prominent Glass Button: "Run Threat Analysis" */}
        <GlassButton
          variant="primary"
          size="lg"
          icon={Play}
          loading={running}
          onClick={handleRunAnalysis}
          style={{
            boxShadow: '0 8px 30px rgba(105, 200, 255, 0.45)',
            fontSize: '1rem',
            padding: '12px 28px'
          }}
        >
          Run Threat Analysis
        </GlassButton>
      </div>

      {/* Engine Status & Metrics */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '18px'
        }}
      >
        <GlassStatCard
          title="Engine Status"
          value={overviewData?.engine_status || 'ONLINE'}
          icon={Radar}
          accentColor="var(--threat-low)"
          subtitle="Heuristic Engine Active"
        />

        <GlassStatCard
          title="Analyzed Events"
          value={overviewData?.total_events_in_db || 0}
          icon={ShieldAlert}
          accentColor="var(--accent-primary)"
          subtitle="Total telemetry records"
        />

        <GlassStatCard
          title="Generated Alerts"
          value={overviewData?.total_generated_alerts || 0}
          icon={AlertTriangle}
          accentColor="var(--threat-high)"
          subtitle="Total security incidents"
        />

        <GlassStatCard
          title="Open Investigations"
          value={overviewData?.open_investigations || 0}
          icon={Flame}
          accentColor="var(--threat-critical)"
          subtitle="Pending analyst triage"
        />
      </div>

      {/* Holographic Cyber Threat Radar & Heuristic Engine HUD */}
      <GlassCard
        solid
        style={{
          padding: '24px 28px',
          background: 'linear-gradient(135deg, rgba(17, 26, 46, 0.95) 0%, rgba(8, 13, 27, 0.95) 100%)',
          border: '1px solid var(--glass-border-light)',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: '24px',
          alignItems: 'center'
        }}
      >
        {/* Radar Scanner Viewport */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <div
            style={{
              position: 'relative',
              width: '220px',
              height: '220px',
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(105, 200, 255, 0.08) 0%, rgba(8, 13, 27, 0.9) 80%)',
              border: '2px solid rgba(105, 200, 255, 0.35)',
              boxShadow: '0 0 35px rgba(105, 200, 255, 0.2), inset 0 0 25px rgba(105, 200, 255, 0.1)',
              overflow: 'hidden'
            }}
          >
            {/* Concentric Range Rings */}
            <div
              style={{
                position: 'absolute',
                inset: '25%',
                borderRadius: '50%',
                border: '1px dashed rgba(105, 200, 255, 0.25)'
              }}
            />
            <div
              style={{
                position: 'absolute',
                inset: '50%',
                borderRadius: '50%',
                border: '1px solid rgba(105, 200, 255, 0.2)'
              }}
            />
            <div
              style={{
                position: 'absolute',
                inset: '75%',
                borderRadius: '50%',
                border: '1px dashed rgba(105, 200, 255, 0.15)'
              }}
            />

            {/* Crosshairs */}
            <div
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: '50%',
                width: '1px',
                background: 'rgba(105, 200, 255, 0.25)'
              }}
            />
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: '50%',
                height: '1px',
                background: 'rgba(105, 200, 255, 0.25)'
              }}
            />

            {/* Sweep Beam & Sweep Cone */}
            <div className="radar-sweep-cone" />
            <div className="radar-sweep-beam" />

            {/* Dynamic Threat Blips bound to live suspicious IPs */}
            {(dashboardData?.top_suspicious_ips || []).slice(0, 3).map((ip, idx) => {
              const positions = [
                { top: '30%', left: '66%', color: 'var(--threat-critical)', size: 11 },
                { top: '65%', left: '30%', color: 'var(--threat-high)', size: 9 },
                { top: '40%', left: '24%', color: 'var(--accent-primary)', size: 8 },
              ];
              const p = positions[idx];
              return (
                <button
                  key={ip.ip_address}
                  type="button"
                  onClick={() => navigate(`/investigations?ip=${encodeURIComponent(ip.ip_address)}`)}
                  title={`${ip.ip_address} · Risk ${ip.risk_score || 0}/100 (${ip.failed_count} failed)`}
                  aria-label={`Inspect ${ip.ip_address}`}
                  style={{
                    position: 'absolute',
                    top: p.top,
                    left: p.left,
                    width: `${p.size}px`,
                    height: `${p.size}px`,
                    borderRadius: '50%',
                    border: 'none',
                    padding: 0,
                    cursor: 'pointer',
                    background: p.color,
                    boxShadow: `0 0 12px ${p.color}`,
                    animation: 'pulseGlow 1.9s infinite'
                  }}
                />
              );
            })}

            {/* Center Anchor */}
            <div
              style={{
                position: 'absolute',
                top: 'calc(50% - 4px)',
                left: 'calc(50% - 4px)',
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                background: 'var(--accent-primary)',
                boxShadow: '0 0 12px var(--accent-primary)'
              }}
            />
          </div>
          <div style={{ marginTop: '12px', fontSize: '0.75rem', color: 'var(--accent-primary)', fontWeight: 700, letterSpacing: '0.08em' }}>
            {running ? 'ACTIVE RADAR SWEEP IN PROGRESS...' : 'SURVEILLANCE RADAR: SYNCHRONIZED'}
          </div>
        </div>

        {/* Live Heuristic Engine Telemetry */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--threat-low)', animation: 'pulseGlow 1.5s infinite' }} />
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)' }}>
                Sliding-Window Behavioral Correlation
              </h3>
            </div>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '4px', lineHeight: 1.4 }}>
              The detection engine evaluates multi-parameter event intervals across individual IP addresses and usernames. Sliding 300-second windows correlate repeated failed authentications to identify active brute-force vectors and credential stuffing.
            </p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
              gap: '10px'
            }}
          >
            <div style={{ padding: '10px 14px', borderRadius: '10px', background: 'rgba(255, 255, 255, 0.03)', border: '1px solid var(--glass-border)' }}>
              <span style={{ fontSize: '0.675rem', color: 'var(--text-muted)' }}>BRUTE-FORCE WINDOW</span>
              <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)', marginTop: '2px' }}>
                {(overviewData?.thresholds?.brute_force_window_minutes || 5) * 60} Seconds
              </div>
            </div>

            <div style={{ padding: '10px 14px', borderRadius: '10px', background: 'rgba(255, 255, 255, 0.03)', border: '1px solid var(--glass-border)' }}>
              <span style={{ fontSize: '0.675rem', color: 'var(--text-muted)' }}>BRUTE-FORCE CUTOFF</span>
              <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--threat-critical)', marginTop: '2px' }}>
                ≥ {overviewData?.thresholds?.brute_force_threshold || 5} Failures
              </div>
            </div>

            <div style={{ padding: '10px 14px', borderRadius: '10px', background: 'rgba(255, 255, 255, 0.03)', border: '1px solid var(--glass-border)' }}>
              <span style={{ fontSize: '0.675rem', color: 'var(--text-muted)' }}>STUFFING CUTOFF</span>
              <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--threat-medium)', marginTop: '2px' }}>
                ≥ {overviewData?.thresholds?.credential_stuffing_users || 3} Users
              </div>
            </div>

            <div style={{ padding: '10px 14px', borderRadius: '10px', background: 'rgba(255, 255, 255, 0.03)', border: '1px solid var(--glass-border)' }}>
              <span style={{ fontSize: '0.675rem', color: 'var(--text-muted)' }}>HIGH-RATE CUTOFF</span>
              <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--accent-primary)', marginTop: '2px' }}>
                &gt; {overviewData?.thresholds?.high_rate_threshold || 15} / {overviewData?.thresholds?.high_rate_window_seconds || 60}s
              </div>
            </div>
          </div>
        </div>
      </GlassCard>

      {/* SOC Investigation Disclaimer Notice */}
      <div
        style={{
          padding: '16px 20px',
          borderRadius: '16px',
          background: 'rgba(105, 200, 255, 0.08)',
          border: '1px solid rgba(105, 200, 255, 0.25)',
          display: 'flex',
          alignItems: 'center',
          gap: '14px',
          backdropFilter: 'blur(12px)'
        }}
      >
        <div style={{ color: 'var(--accent-primary)' }}>
          <Info size={22} />
        </div>
        <div style={{ fontSize: '0.825rem', color: 'var(--text-main)', lineHeight: 1.4 }}>
          <strong>SOC Advisory Notice:</strong> Threat detections represent suspicious anomalies
          identified by heuristic correlation (e.g. repeated brute-force failures within sliding 5-minute
          windows). All generated alerts indicate potential unauthorized activity and require SOC analyst
          forensic review.
        </div>
      </div>

      {/* Latest Execution Results Banner */}
      {analysisResult && (
        <GlassCard solid style={{ padding: '24px', border: '1px solid var(--accent-primary-glow)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <CheckCircle size={20} color="var(--threat-low)" />
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-main)' }}>
                Analysis Run Summary
              </h3>
            </div>
            <GlassButton size="sm" variant="secondary" onClick={() => navigate('/alerts')}>
              View All in Alerts Manager
            </GlassButton>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: '12px',
              marginBottom: '20px'
            }}
          >
            <div style={{ padding: '12px', borderRadius: '12px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)' }}>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>SCANNED EVENTS</span>
              <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--text-main)', marginTop: '2px' }}>
                {analysisResult.total_scanned_events}
              </div>
            </div>

            <div style={{ padding: '12px', borderRadius: '12px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)' }}>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>NEW ALERTS CREATED</span>
              <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--threat-critical)', marginTop: '2px' }}>
                {analysisResult.new_alerts_generated}
              </div>
            </div>

            <div style={{ padding: '12px', borderRadius: '12px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)' }}>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>DUPLICATES SKIPPED</span>
              <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--text-secondary)', marginTop: '2px' }}>
                {analysisResult.duplicate_alerts_skipped}
              </div>
            </div>
          </div>

          {analysisResult.alerts?.length > 0 && (
            <div>
              <h4 style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-main)', marginBottom: '10px' }}>
                Newly Flagged Threat Alerts ({analysisResult.alerts.length})
              </h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {analysisResult.alerts.map((alert) => (
                  <div
                    key={alert.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '12px 16px',
                      borderRadius: '12px',
                      background: 'rgba(255, 77, 103, 0.08)',
                      border: '1px solid rgba(255, 77, 103, 0.25)'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <GlassSeverityBadge severity={alert.severity} />
                      <div>
                        <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-main)' }}>
                          {alert.threat_type}: {alert.ip_address}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                          {alert.description.substring(0, 95)}...
                        </div>
                      </div>
                    </div>
                    <GlassButton size="sm" onClick={() => navigate('/alerts')}>
                      Investigate
                    </GlassButton>
                  </div>
                ))}
              </div>
            </div>
          )}
        </GlassCard>
      )}

      {/* Active Detection Rules Grid */}
      <GlassCard solid style={{ padding: '24px' }}>
        <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '16px' }}>
          Configured Heuristic Detection Rules
        </h3>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
            gap: '16px'
          }}
        >
          {rules.map((rule) => (
            <div
              key={rule.id}
              className="glass-panel"
              style={{
                padding: '18px',
                borderRadius: '16px',
                background: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid var(--glass-border)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '12px'
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span style={{ fontSize: '0.7rem', fontFamily: 'monospace', color: 'var(--accent-primary)' }}>
                    {rule.id} • {rule.category}
                  </span>
                  <GlassSeverityBadge severity={rule.severity} />
                </div>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-main)' }}>
                  {rule.name}
                </h4>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '6px', lineHeight: 1.35 }}>
                  {rule.condition}
                </p>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '10px' }}>
                <span style={{ color: 'var(--text-muted)' }}>Status: Active</span>
                <span style={{ color: 'var(--threat-low)', fontWeight: 600 }}>MONITORING</span>
              </div>
            </div>
          ))}
        </div>
      </GlassCard>
    </div>
  );
};

export default ThreatDetection;
