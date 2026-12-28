import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import {
  Radio,
  Play,
  Square,
  Pause,
  Trash2,
  Zap,
  ShieldBan,
  AlertTriangle,
  Activity,
  Users,
  Copy,
  Check,
  Send
} from 'lucide-react';
import GlassCard from '../components/GlassCard';
import GlassButton from '../components/GlassButton';
import GlassStatCard from '../components/GlassStatCard';
import { GlassSeverityBadge, GlassEventStatusBadge } from '../components/GlassBadge';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

const API_DISPLAY_URL = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');

export const LiveMonitor = () => {
  const navigate = useNavigate();
  const { refreshSummary } = useOutletContext() || {};
  const { success, error } = useToast();

  const [connState, setConnState] = useState('connecting'); // connecting | live | reconnecting
  const [events, setEvents] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [sessionEvents, setSessionEvents] = useState(0);
  const [sessionAlerts, setSessionAlerts] = useState(0);
  const [subscribers, setSubscribers] = useState(1);
  const [simulator, setSimulator] = useState({ running: false, mode: 'mixed', interval_seconds: 1.0 });
  const [simMode, setSimMode] = useState('mixed');
  const [simInterval, setSimInterval] = useState(1.0);
  const [paused, setPaused] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [copiedCurl, setCopiedCurl] = useState(false);
  const [blockedSet, setBlockedSet] = useState(new Set());

  // Manual live event injector state
  const [injectIP, setInjectIP] = useState('203.0.113.42');
  const [injectUser, setInjectUser] = useState('admin');
  const [injectType, setInjectType] = useState('LOGIN');
  const [injectStatus, setInjectStatus] = useState('FAILED');
  const [injecting, setInjecting] = useState(false);

  // Rolling timestamps for Events/Min KPI
  const arrivalTimesRef = useRef([]);
  const [eventsPerMin, setEventsPerMin] = useState(0);
  const pausedRef = useRef(false);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  // Refresh events/min ticker every 2s
  useEffect(() => {
    const timer = setInterval(() => {
      const cutoff = Date.now() - 60_000;
      arrivalTimesRef.current = arrivalTimesRef.current.filter((t) => t >= cutoff);
      setEventsPerMin(arrivalTimesRef.current.length);
    }, 2000);
    return () => clearInterval(timer);
  }, []);

  // Load initial blocked IPs
  const loadBlocked = useCallback(async () => {
    try {
      const res = await api.getBlockedIPs();
      setBlockedSet(new Set((res.data || []).map((b) => b.ip_address)));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadBlocked();
  }, [loadBlocked]);

  // Establish resilient SSE stream
  useEffect(() => {
    let active = true;
    let controller = null;
    let retryTimer = null;

    const connect = async () => {
      if (!active) return;
      controller = new AbortController();
      setConnState((prev) => (prev === 'live' ? 'reconnecting' : 'connecting'));

      try {
        await api.openLiveStream((eventName, data) => {
          if (!active) return;
          setConnState('live');

          if (eventName === 'snapshot') {
            setEvents((data.events || []).slice().reverse());
            setAlerts((data.alerts || []).slice().reverse());
            setSessionEvents(data.session_events || 0);
            setSessionAlerts(data.session_alerts || 0);
            setSubscribers(data.subscribers || 1);
            if (data.simulator) setSimulator(data.simulator);
          } else if (eventName === 'log') {
            setSessionEvents((n) => n + 1);
            arrivalTimesRef.current.push(Date.now());
            setEventsPerMin(arrivalTimesRef.current.filter((t) => t >= Date.now() - 60_000).length);
            if (!pausedRef.current) {
              setEvents((prev) => [data, ...prev].slice(0, 80));
            }
          } else if (eventName === 'alert') {
            setSessionAlerts((n) => n + 1);
            setAlerts((prev) => [data, ...prev].slice(0, 40));
            if (refreshSummary) refreshSummary();
          } else if (eventName === 'simulator') {
            setSimulator(data);
          } else if (eventName === 'heartbeat' && data.simulator) {
            setSimulator(data.simulator);
          }
        }, controller.signal);
      } catch (err) {
        if (!active || err?.message === 'Unauthorized') return;
        setConnState('reconnecting');
      }

      if (active) {
        retryTimer = setTimeout(connect, 2500);
      }
    };

    connect();
    return () => {
      active = false;
      if (retryTimer) clearTimeout(retryTimer);
      if (controller) controller.abort();
    };
  }, [refreshSummary]);

  const handleToggleSimulator = async () => {
    setToggling(true);
    try {
      if (simulator.running) {
        const res = await api.stopLiveSimulator();
        setSimulator(res.data.simulator);
        success('Live traffic simulator stopped.');
      } else {
        const res = await api.startLiveSimulator(simMode, Number(simInterval));
        setSimulator(res.data.simulator);
        success(`Live traffic simulator started (${simMode}, every ${simInterval}s).`);
      }
    } catch (err) {
      error(err.response?.data?.detail || 'Failed to toggle live traffic simulator.');
    } finally {
      setToggling(false);
    }
  };

  const handleInjectEvent = async (e) => {
    e.preventDefault();
    if (!injectIP.trim() || !injectUser.trim()) return;
    setInjecting(true);
    try {
      const res = await api.ingestLiveEvents([{
        ip_address: injectIP.trim(),
        username: injectUser.trim(),
        event_type: injectType,
        status: injectStatus,
      }]);
      const alertCount = res.data?.new_alerts_count || 0;
      if (alertCount > 0) {
        success(`Event ingested — ${alertCount} threat alert(s) triggered immediately!`);
      } else {
        success(`Ingested ${injectStatus} ${injectType} from ${injectIP.trim()}.`);
      }
    } catch (err) {
      error(err.response?.data?.detail || 'Failed to ingest live event.');
    } finally {
      setInjecting(false);
    }
  };

  const handleQuickBlock = async (ip, alertId) => {
    try {
      await api.blockIP(ip, `Blocked from Live Monitor (Alert #${alertId})`);
      setBlockedSet((prev) => new Set([...prev, ip]));
      success(`Quarantined IP ${ip}.`);
      if (refreshSummary) refreshSummary();
    } catch (err) {
      error(err.response?.data?.detail || `Failed to block ${ip}.`);
    }
  };

  const curlSnippet = `curl -X POST "${API_DISPLAY_URL}/live/ingest" \\
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{"events":[{"ip_address":"203.0.113.55","username":"admin","event_type":"LOGIN","status":"FAILED"}]}'`;

  const handleCopyCurl = async () => {
    try {
      await navigator.clipboard.writeText(curlSnippet);
      setCopiedCurl(true);
      setTimeout(() => setCopiedCurl(false), 1800);
    } catch {
      // Ignore clipboard restrictions
    }
  };

  const connColor = connState === 'live' ? 'var(--threat-low)' : connState === 'reconnecting' ? 'var(--threat-medium)' : 'var(--text-muted)';
  const connLabel = connState === 'live' ? 'STREAMING LIVE' : connState === 'reconnecting' ? 'RECONNECTING...' : 'CONNECTING...';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Header + Connection Pill */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '2rem', fontWeight: '800', color: 'var(--text-main)', letterSpacing: '-0.03em' }}>
            Live Threat Detection
          </h1>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Real-time SSE event ingestion, instant sliding-window detection, and live alert streaming.
          </p>
        </div>

        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 16px',
            borderRadius: '20px',
            background: 'rgba(255, 255, 255, 0.05)',
            border: `1px solid ${connColor}`,
            fontSize: '0.75rem',
            fontWeight: 700,
            letterSpacing: '0.07em',
            color: connColor,
          }}
        >
          <span
            className={connState === 'live' ? 'pulse-dot' : ''}
            style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              backgroundColor: connColor,
              boxShadow: `0 0 8px ${connColor}`,
            }}
          />
          <span>{connLabel}</span>
        </div>
      </div>

      {/* Live KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
        <GlassStatCard
          title="Events / Min"
          value={eventsPerMin}
          icon={Activity}
          accentColor="var(--accent-primary)"
          subtitle="Rolling 60-second rate"
        />
        <GlassStatCard
          title="Session Events"
          value={sessionEvents}
          icon={Radio}
          accentColor="var(--accent-secondary)"
          subtitle="Ingested via live stream"
        />
        <GlassStatCard
          title="Live Alerts Fired"
          value={sessionAlerts}
          icon={AlertTriangle}
          accentColor="var(--threat-critical)"
          subtitle="Real-time rule triggers"
        />
        <GlassStatCard
          title="Active Listeners"
          value={subscribers}
          icon={Users}
          accentColor="var(--threat-low)"
          subtitle="Connected SSE monitors"
        />
      </div>

      {/* Traffic Simulator & Manual Live Event Injector */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '18px' }}>
        {/* Simulator Controls */}
        <GlassCard solid style={{ padding: '22px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Zap size={18} color="var(--accent-primary)" />
              <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)' }}>
                Live Traffic Simulator
              </h3>
            </div>
            <span
              style={{
                fontSize: '0.66rem',
                fontWeight: 700,
                padding: '3px 8px',
                borderRadius: '8px',
                background: simulator.running ? 'var(--threat-low-bg)' : 'rgba(255,255,255,0.06)',
                color: simulator.running ? 'var(--threat-low)' : 'var(--text-muted)',
                border: `1px solid ${simulator.running ? 'var(--threat-low-border)' : 'var(--glass-border)'}`,
              }}
            >
              {simulator.running ? 'RUNNING' : 'IDLE'}
            </span>
          </div>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: '14px' }}>
            Optional synthetic traffic generator feeding the real database &amp; detector pipeline for live verification.
          </p>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
            <select
              value={simMode}
              onChange={(e) => setSimMode(e.target.value)}
              disabled={simulator.running}
              className="glass-input"
              style={{ flex: 1, minWidth: '150px', fontSize: '0.82rem' }}
            >
              <option value="mixed" style={{ background: '#111A2E' }}>Mixed SOC Traffic</option>
              <option value="brute_force" style={{ background: '#111A2E' }}>Brute-Force Surge</option>
              <option value="credential_stuffing" style={{ background: '#111A2E' }}>Credential Stuffing</option>
              <option value="high_rate" style={{ background: '#111A2E' }}>High-Rate Probe</option>
              <option value="normal" style={{ background: '#111A2E' }}>Normal Baseline</option>
            </select>

            <select
              value={simInterval}
              onChange={(e) => setSimInterval(e.target.value)}
              disabled={simulator.running}
              className="glass-input"
              style={{ width: '96px', fontSize: '0.82rem' }}
            >
              <option value="0.5" style={{ background: '#111A2E' }}>0.5s</option>
              <option value="1" style={{ background: '#111A2E' }}>1.0s</option>
              <option value="2" style={{ background: '#111A2E' }}>2.0s</option>
              <option value="3" style={{ background: '#111A2E' }}>3.0s</option>
            </select>

            <GlassButton
              variant={simulator.running ? 'secondary' : 'primary'}
              icon={simulator.running ? Square : Play}
              loading={toggling}
              onClick={handleToggleSimulator}
            >
              {simulator.running ? 'Stop' : 'Start Stream'}
            </GlassButton>
          </div>
        </GlassCard>

        {/* Manual Event Injector */}
        <GlassCard solid style={{ padding: '22px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
            <Send size={17} color="var(--accent-secondary)" />
            <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)' }}>
              Inject Live Event (POST /live/ingest)
            </h3>
          </div>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: '14px' }}>
            Send a single event directly through the real ingestion &amp; sliding-window engine.
          </p>

          <form onSubmit={handleInjectEvent} style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              type="text"
              value={injectIP}
              onChange={(e) => setInjectIP(e.target.value)}
              placeholder="Source IP"
              className="glass-input"
              style={{ width: '132px', fontSize: '0.8rem', fontFamily: 'JetBrains Mono, monospace' }}
              required
            />
            <input
              type="text"
              value={injectUser}
              onChange={(e) => setInjectUser(e.target.value)}
              placeholder="Username"
              className="glass-input"
              style={{ width: '105px', fontSize: '0.8rem' }}
              required
            />
            <select
              value={injectType}
              onChange={(e) => setInjectType(e.target.value)}
              className="glass-input"
              style={{ fontSize: '0.8rem' }}
            >
              <option value="LOGIN" style={{ background: '#111A2E' }}>LOGIN</option>
              <option value="FILE_ACCESS" style={{ background: '#111A2E' }}>FILE_ACCESS</option>
            </select>
            <select
              value={injectStatus}
              onChange={(e) => setInjectStatus(e.target.value)}
              className="glass-input"
              style={{ fontSize: '0.8rem' }}
            >
              <option value="FAILED" style={{ background: '#111A2E' }}>FAILED</option>
              <option value="SUCCESS" style={{ background: '#111A2E' }}>SUCCESS</option>
            </select>
            <GlassButton variant="primary" size="sm" type="submit" loading={injecting}>
              Send
            </GlassButton>
          </form>
        </GlassCard>
      </div>

      {/* Live Events Stream + Live Alerts Feed */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', gap: '20px' }}>
        {/* Live Events Terminal */}
        <GlassCard solid style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)' }}>
              Live Telemetry Feed ({events.length})
            </h3>
            <div style={{ display: 'flex', gap: '8px' }}>
              <GlassButton size="sm" variant="secondary" icon={paused ? Play : Pause} onClick={() => setPaused((p) => !p)}>
                {paused ? 'Resume' : 'Pause'}
              </GlassButton>
              <GlassButton size="sm" variant="secondary" icon={Trash2} onClick={() => setEvents([])}>
                Clear View
              </GlassButton>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '420px', overflowY: 'auto' }}>
            {events.length === 0 ? (
              <div style={{ padding: '40px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                Waiting for live events — start the simulator, inject an event, or POST to <code>/live/ingest</code>.
              </div>
            ) : (
              events.map((ev, i) => (
                <div
                  key={`${ev.id || i}-${ev.timestamp}`}
                  className={i === 0 ? 'live-row-enter' : ''}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    padding: '9px 12px',
                    borderRadius: '10px',
                    background: 'rgba(255, 255, 255, 0.03)',
                    border: '1px solid var(--glass-border)',
                    fontFamily: 'JetBrains Mono, ui-monospace, monospace',
                    fontSize: '0.76rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flexWrap: 'wrap' }}>
                    <span className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      {new Date(ev.timestamp).toLocaleTimeString()}
                    </span>
                    <button
                      type="button"
                      onClick={() => navigate(`/investigations?ip=${encodeURIComponent(ev.ip_address)}`)}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        fontFamily: 'inherit',
                        fontSize: 'inherit',
                        fontWeight: 700,
                        color: 'var(--accent-primary)',
                        cursor: 'pointer',
                      }}
                    >
                      {ev.ip_address}
                    </button>
                    <span style={{ color: 'var(--text-main)' }}>{ev.username}</span>
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>{ev.event_type}</span>
                  </div>
                  <GlassEventStatusBadge status={ev.status} />
                </div>
              ))
            )}
          </div>
        </GlassCard>

        {/* Real-Time Alerts Feed */}
        <GlassCard solid style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertTriangle size={18} color="var(--threat-critical)" />
              <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)' }}>
                Real-Time Triggered Alerts ({alerts.length})
              </h3>
            </div>
            <GlassButton size="sm" variant="secondary" onClick={() => navigate('/alerts')}>
              Triage Queue
            </GlassButton>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '420px', overflowY: 'auto' }}>
            {alerts.length === 0 ? (
              <div style={{ padding: '40px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                No alerts fired yet in this session. Send 5+ failed logins within 5 min to trigger a live <code>BRUTE_FORCE</code> alert.
              </div>
            ) : (
              alerts.map((al, i) => {
                const isBlocked = blockedSet.has(al.ip_address);
                return (
                  <div
                    key={`${al.id}-${i}`}
                    className={i === 0 ? 'live-alert-enter' : ''}
                    style={{
                      padding: '12px 14px',
                      borderRadius: '12px',
                      background: 'rgba(255, 77, 103, 0.08)',
                      border: '1px solid rgba(255, 77, 103, 0.3)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <GlassSeverityBadge severity={al.severity} />
                        <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)' }}>
                          {al.threat_type.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontFamily: 'JetBrains Mono, monospace' }}>
                        {al.ip_address}
                      </span>
                    </div>
                    <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', lineHeight: 1.35 }}>
                      {al.description}
                    </p>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '2px' }}>
                      <GlassButton
                        size="sm"
                        variant="secondary"
                        onClick={() => navigate(`/investigations?ip=${encodeURIComponent(al.ip_address)}`)}
                      >
                        Investigate
                      </GlassButton>
                      <GlassButton
                        size="sm"
                        variant={isBlocked ? 'secondary' : 'primary'}
                        icon={ShieldBan}
                        disabled={isBlocked}
                        onClick={() => handleQuickBlock(al.ip_address, al.id)}
                      >
                        {isBlocked ? 'Blocked' : 'Block IP'}
                      </GlassButton>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </GlassCard>
      </div>

      {/* External Log Shipper Snippet */}
      <GlassCard solid style={{ padding: '18px 22px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)' }}>
            Stream Real External Logs via REST API
          </span>
          <GlassButton size="sm" variant="secondary" icon={copiedCurl ? Check : Copy} onClick={handleCopyCurl}>
            {copiedCurl ? 'Copied' : 'Copy cURL'}
          </GlassButton>
        </div>
        <pre
          style={{
            margin: 0,
            padding: '12px 14px',
            borderRadius: '12px',
            background: 'rgba(6, 10, 22, 0.85)',
            border: '1px solid var(--glass-border)',
            color: 'var(--accent-primary)',
            fontFamily: 'JetBrains Mono, ui-monospace, monospace',
            fontSize: '0.74rem',
            overflowX: 'auto',
          }}
        >
          {curlSnippet}
        </pre>
      </GlassCard>
    </div>
  );
};

export default LiveMonitor;
