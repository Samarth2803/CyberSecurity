import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  SearchCode,
  ShieldAlert,
  Flame,
  User,
  Clock,
  CheckCircle2,
  AlertTriangle,
  History,
  Send,
  Calendar,
  Layers,
  ShieldBan,
  ShieldCheck,
  Gauge
} from 'lucide-react';
import GlassCard from '../components/GlassCard';
import GlassButton from '../components/GlassButton';
import GlassSearch from '../components/GlassSearch';
import { GlassSeverityBadge, GlassStatusBadge, GlassEventStatusBadge } from '../components/GlassBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

export const Investigations = () => {
  const [searchParams] = useSearchParams();
  const initialIP = searchParams.get('ip') || '';
  const { success, error } = useToast();

  const [targetIP, setTargetIP] = useState(initialIP);
  const [ipInput, setIpInput] = useState(initialIP);
  const [loading, setLoading] = useState(false);
  const [ipEvents, setIpEvents] = useState([]);
  const [ipAlerts, setIpAlerts] = useState([]);
  const [suggestedIPs, setSuggestedIPs] = useState([]);
  const [isBlocked, setIsBlocked] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [newNote, setNewNote] = useState('');
  const [submittingNote, setSubmittingNote] = useState(false);

  useEffect(() => {
    // Load top suspicious IPs for quick selection buttons
    api.getDashboardSummary().then((res) => {
      if (res.data?.top_suspicious_ips) {
        setSuggestedIPs(res.data.top_suspicious_ips);
        if (!targetIP && res.data.top_suspicious_ips.length > 0) {
          setTargetIP(res.data.top_suspicious_ips[0].ip_address);
          setIpInput(res.data.top_suspicious_ips[0].ip_address);
        }
      }
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (targetIP) {
      loadDossier(targetIP);
    }
  }, [targetIP]);

  const loadDossier = async (ip) => {
    setLoading(true);
    try {
      const [eventsRes, alertsRes, blockRes] = await Promise.all([
        api.getSecurityLogs({ ip_address: ip, limit: 100 }),
        api.getAlerts({ ip_address: ip }),
        api.getBlockedIPs()
      ]);
      setIpEvents(eventsRes.data || []);
      setIpAlerts(alertsRes.data || []);
      setIsBlocked((blockRes.data || []).some((b) => b.ip_address === ip));
    } catch (err) {
      error(`Failed to load investigation telemetry for IP ${ip}`);
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (ipInput.trim()) {
      setTargetIP(ipInput.trim());
    }
  };

  const handleAddDossierNote = async (e) => {
    e.preventDefault();
    if (!newNote.trim()) return;
    if (ipAlerts.length === 0) {
      error('No alert exists for this IP yet to attach a persisted note.');
      return;
    }
    try {
      setSubmittingNote(true);
      await api.addAlertNote(ipAlerts[0].id, newNote.trim());
      setNewNote('');
      success(`Note saved to Alert #${ipAlerts[0].id}.`);
      loadDossier(targetIP);
    } catch {
      error('Failed to save investigation note.');
    } finally {
      setSubmittingNote(false);
    }
  };

  const handleToggleBlock = async () => {
    if (!targetIP) return;
    setBlocking(true);
    try {
      if (isBlocked) {
        await api.unblockIP(targetIP);
        setIsBlocked(false);
        success(`Removed ${targetIP} from containment blocklist.`);
      } else {
        await api.blockIP(targetIP, `Quarantined from Investigation Workspace (Risk score: ${riskScore}/100)`);
        setIsBlocked(true);
        success(`IP ${targetIP} added to containment blocklist.`);
      }
    } catch (err) {
      error(err.response?.data?.detail || `Failed to update containment for ${targetIP}.`);
    } finally {
      setBlocking(false);
    }
  };

  // Stats calculation & transparent risk score (mirrors ThreatDetector.calculate_ip_risk_score)
  const totalEvents = ipEvents.length;
  const failedEvents = ipEvents.filter((e) => e.status === 'FAILED').length;
  const failureRate = totalEvents > 0 ? Math.round((failedEvents / totalEvents) * 100) : 0;
  const uniqueUsers = Array.from(new Set(ipEvents.map((e) => e.username))).filter(Boolean);

  const sevWeights = { CRITICAL: 30, HIGH: 25, MEDIUM: 15, LOW: 8 };
  const rawScore =
    (totalEvents > 0 ? Math.min(20, Math.floor((failedEvents / totalEvents) * 20)) : 0) +
    Math.min(15, failedEvents * 3) +
    (uniqueUsers.length >= 2 ? Math.min(20, uniqueUsers.length * 5) : 0) +
    Math.min(45, ipAlerts.reduce((acc, a) => acc + (sevWeights[(a.severity || '').toUpperCase()] || 5), 0)) +
    (isBlocked ? 10 : 0);
  const riskScore = Math.min(100, Math.max(0, rawScore));
  const riskColor = riskScore >= 70 ? 'var(--threat-critical)' : riskScore >= 40 ? 'var(--threat-high)' : 'var(--threat-low)';

  const persistedNotes = ipAlerts
    .flatMap((a) => (a.notes || []).map((n) => ({ ...n, alertId: a.id })))
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
      {/* Header */}
      <div>
        <h1 style={{ fontSize: '2rem', fontWeight: '800', color: 'var(--text-main)', letterSpacing: '-0.03em' }}>
          Investigation Workspace
        </h1>
        <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
          Deep-dive forensic dossier and event timeline analysis per suspicious IP address.
        </p>
      </div>

      {/* Target IP Search & Quick Select */}
      <GlassCard solid style={{ padding: '20px' }}>
        <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
          <GlassSearch
            value={ipInput}
            onChange={setIpInput}
            placeholder="Enter IP address to investigate..."
            style={{ maxWidth: '300px' }}
          />
          <GlassButton variant="primary" type="submit">
            Inspect IP Dossier
          </GlassButton>

          {suggestedIPs.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: 'auto', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Detected Targets:</span>
              {suggestedIPs.slice(0, 4).map((s) => (
                <button
                  key={s.ip_address}
                  type="button"
                  onClick={() => {
                    setTargetIP(s.ip_address);
                    setIpInput(s.ip_address);
                  }}
                  style={{
                    padding: '4px 10px',
                    borderRadius: '8px',
                    fontSize: '0.75rem',
                    fontFamily: 'monospace',
                    cursor: 'pointer',
                    background: targetIP === s.ip_address ? 'rgba(105, 200, 255, 0.25)' : 'rgba(255, 255, 255, 0.05)',
                    border: targetIP === s.ip_address ? '1px solid var(--accent-primary)' : '1px solid var(--glass-border)',
                    color: targetIP === s.ip_address ? 'var(--accent-primary)' : 'var(--text-secondary)'
                  }}
                >
                  {s.ip_address}
                </button>
              ))}
            </div>
          )}
        </form>
      </GlassCard>

      {!targetIP ? (
        <EmptyState
          icon={SearchCode}
          title="Select Target IP for Forensic Review"
          description="Enter an IP address above or pick one of the detected suspicious targets."
        />
      ) : loading ? (
        <LoadingSpinner message={`Compiling forensic dossier for IP: ${targetIP}...`} />
      ) : (
        <>
          {/* IP Dossier Stats Overview */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '16px'
            }}
          >
            <div className="glass-panel" style={{ padding: '18px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>TARGET IP</span>
                {isBlocked && (
                  <span style={{ fontSize: '0.62rem', fontWeight: 700, padding: '2px 6px', borderRadius: '6px', background: 'var(--threat-critical-bg)', color: 'var(--threat-critical)', border: '1px solid var(--threat-critical-border)' }}>
                    BLOCKED
                  </span>
                )}
              </div>
              <div style={{ fontSize: '1.3rem', fontWeight: 800, fontFamily: 'monospace', color: 'var(--accent-primary)', marginTop: '4px' }}>
                {targetIP}
              </div>
              <div style={{ marginTop: '8px' }}>
                <GlassButton
                  size="sm"
                  variant={isBlocked ? 'secondary' : 'primary'}
                  icon={isBlocked ? ShieldCheck : ShieldBan}
                  loading={blocking}
                  onClick={handleToggleBlock}
                >
                  {isBlocked ? 'Unblock Host' : 'Quarantine IP'}
                </GlassButton>
              </div>
            </div>

            <div className="glass-panel" style={{ padding: '18px' }} title="Deterministic score: failure ratio/volume (35), distinct accounts (20), alert severities (45), block status (+10)">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>RISK SCORE</span>
                <Gauge size={14} color={riskColor} />
              </div>
              <div className="tabular-nums" style={{ fontSize: '1.5rem', fontWeight: 800, color: riskColor, marginTop: '4px' }}>
                {riskScore} <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>/ 100</span>
              </div>
              <div style={{ marginTop: '8px', height: '6px', borderRadius: '6px', background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
                <div style={{ width: `${riskScore}%`, height: '100%', background: riskColor, borderRadius: '6px', transition: 'width 0.3s ease' }} />
              </div>
            </div>

            <div className="glass-panel" style={{ padding: '18px' }}>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>ATTEMPT METRICS</span>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--threat-critical)', marginTop: '4px' }}>
                {failedEvents} <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>/ {totalEvents}</span>
              </div>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '6px', display: 'block' }}>
                Failure Rate: <strong style={{ color: failureRate > 50 ? 'var(--threat-critical)' : 'var(--threat-low)' }}>{failureRate}%</strong>
              </span>
            </div>

            <div className="glass-panel" style={{ padding: '18px' }}>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>TARGETED USERNAMES</span>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-main)', marginTop: '4px' }}>
                {uniqueUsers.length} <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Accounts</span>
              </div>
              <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginTop: '6px' }}>
                {uniqueUsers.slice(0, 4).map((u) => (
                  <span key={u} style={{ fontSize: '0.7rem', padding: '2px 6px', borderRadius: '4px', background: 'rgba(255,255,255,0.06)', color: 'var(--text-secondary)' }}>
                    {u}
                  </span>
                ))}
              </div>
            </div>

            <div className="glass-panel" style={{ padding: '18px' }}>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>TRIGGERED ALERTS</span>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--threat-high)', marginTop: '4px' }}>
                {ipAlerts.length} <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Incidents</span>
              </div>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '6px', display: 'block' }}>
                Active Heuristic Detections
              </span>
            </div>
          </div>

          {/* Chronological Event Timeline */}
          <GlassCard solid style={{ padding: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <History size={18} color="var(--accent-primary)" />
                <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-main)' }}>
                  Chronological Event Timeline
                </h3>
              </div>
              <span style={{ fontSize: '0.775rem', color: 'var(--text-secondary)' }}>
                {ipEvents.length} recorded events
              </span>
            </div>

            {ipEvents.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', textAlign: 'center', padding: '30px' }}>
                No events recorded for IP {targetIP}.
              </p>
            ) : (
              <div style={{ position: 'relative', paddingLeft: '24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {/* Timeline vertical bar */}
                <div
                  style={{
                    position: 'absolute',
                    left: '7px',
                    top: '8px',
                    bottom: '8px',
                    width: '2px',
                    background: 'rgba(255, 255, 255, 0.12)'
                  }}
                />

                {ipEvents.map((evt, idx) => {
                  const isSuccess = evt.status === 'SUCCESS';
                  return (
                    <div
                      key={evt.id || idx}
                      style={{
                        position: 'relative',
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '14px',
                        padding: '10px 14px',
                        borderRadius: '12px',
                        background: 'rgba(255, 255, 255, 0.03)',
                        border: '1px solid var(--glass-border)'
                      }}
                    >
                      {/* Timeline dot */}
                      <span
                        style={{
                          position: 'absolute',
                          left: '-21px',
                          top: '16px',
                          width: '10px',
                          height: '10px',
                          borderRadius: '50%',
                          backgroundColor: isSuccess ? 'var(--threat-low)' : 'var(--threat-critical)',
                          boxShadow: `0 0 8px ${isSuccess ? 'var(--threat-low)' : 'var(--threat-critical)'}`,
                          border: '2px solid #080D1B'
                        }}
                      />

                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                          <span style={{ fontFamily: 'monospace', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                            {new Date(evt.timestamp).toLocaleString()}
                          </span>
                          <GlassEventStatusBadge status={evt.status} />
                        </div>
                        <div style={{ fontSize: '0.85rem', color: 'var(--text-main)', fontWeight: 500 }}>
                          {evt.event_type} attempt on username <strong style={{ color: 'var(--accent-primary)' }}>{evt.username}</strong>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </GlassCard>

          {/* Associated Alerts & Analyst Case Notes */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '20px' }}>
            {/* Associated Alerts */}
            <GlassCard solid style={{ padding: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
                <AlertTriangle size={18} color="var(--threat-critical)" />
                <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)' }}>
                  Associated Incidents ({ipAlerts.length})
                </h3>
              </div>

              {ipAlerts.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', padding: '20px 0' }}>
                  No automated alerts triggered for this IP.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {ipAlerts.map((a) => (
                    <div
                      key={a.id}
                      style={{
                        padding: '12px',
                        borderRadius: '12px',
                        background: 'rgba(255, 77, 103, 0.08)',
                        border: '1px solid rgba(255, 77, 103, 0.25)'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                        <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)' }}>
                          Alert #{a.id} • {a.threat_type}
                        </span>
                        <GlassSeverityBadge severity={a.severity} />
                      </div>
                      <p style={{ fontSize: '0.775rem', color: 'var(--text-secondary)' }}>
                        {a.description}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </GlassCard>

            {/* Case Dossier Notes */}
            <GlassCard solid style={{ padding: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
                <Layers size={18} color="var(--accent-secondary)" />
                <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)' }}>
                  Investigator Case Notes
                </h3>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '180px', overflowY: 'auto', marginBottom: '14px' }}>
                {persistedNotes.length === 0 ? (
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                    No persisted investigation notes yet for this IP.
                  </p>
                ) : (
                  persistedNotes.map((n) => (
                    <div
                      key={n.id}
                      style={{
                        padding: '10px 14px',
                        borderRadius: '10px',
                        background: 'rgba(255, 255, 255, 0.04)',
                        border: '1px solid var(--glass-border)'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: 'var(--accent-secondary)', marginBottom: '3px' }}>
                        <span>{n.author_name || 'Security Analyst'} (Alert #{n.alertId})</span>
                        <span>{new Date(n.created_at).toLocaleString()}</span>
                      </div>
                      <p style={{ fontSize: '0.825rem', color: 'var(--text-main)' }}>{n.note}</p>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleAddDossierNote} style={{ display: 'flex', gap: '8px' }}>
                <input
                  type="text"
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder={ipAlerts.length > 0 ? `Add note to Alert #${ipAlerts[0].id}...` : 'No linked alert yet'}
                  disabled={ipAlerts.length === 0}
                  className="glass-input"
                  style={{ flex: 1, fontSize: '0.825rem' }}
                />
                <GlassButton variant="primary" size="sm" type="submit" icon={Send} loading={submittingNote} disabled={ipAlerts.length === 0}>
                  Save
                </GlassButton>
              </form>
            </GlassCard>
          </div>
        </>
      )}
    </div>
  );
};

export default Investigations;
