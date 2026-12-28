import React, { useState, useEffect, useCallback } from 'react';
import {
  ScrollText,
  RefreshCw,
  ShieldBan,
  ShieldCheck,
  Upload,
  Radar,
  Sliders,
  AlertTriangle,
  User,
  Download
} from 'lucide-react';
import GlassCard from '../components/GlassCard';
import GlassButton from '../components/GlassButton';
import GlassSearch from '../components/GlassSearch';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

const classifyAction = (action = '') => {
  const lower = action.toLowerCase();
  if (lower.startsWith('blocked ip')) return { label: 'CONTAINMENT', color: 'var(--threat-critical)', icon: ShieldBan };
  if (lower.startsWith('unblocked ip')) return { label: 'UNBLOCK', color: 'var(--threat-low)', icon: ShieldCheck };
  if (lower.includes('config')) return { label: 'CONFIG', color: 'var(--accent-secondary)', icon: Sliders };
  if (lower.includes('upload') || lower.includes('deleted log file')) return { label: 'LOGS', color: 'var(--accent-primary)', icon: Upload };
  if (lower.includes('detection')) return { label: 'DETECTION', color: 'var(--threat-medium)', icon: Radar };
  if (lower.includes('alert')) return { label: 'TRIAGE', color: 'var(--threat-high)', icon: AlertTriangle };
  return { label: 'AUTH', color: 'var(--text-secondary)', icon: User };
};

export const AuditLog = () => {
  const { success, error } = useToast();
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [blockedIPs, setBlockedIPs] = useState([]);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [auditRes, blockRes] = await Promise.all([
        api.getAuditLogs({ search: search.trim() || undefined, limit: 200 }),
        api.getBlockedIPs(),
      ]);
      setEntries(auditRes.data || []);
      setBlockedIPs(blockRes.data || []);
    } catch {
      error('Failed to load SOC audit trail.');
    } finally {
      setLoading(false);
    }
  }, [search, error]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleUnblock = async (ip) => {
    try {
      await api.unblockIP(ip);
      success(`Removed ${ip} from containment blocklist.`);
      fetchData();
    } catch {
      error(`Failed to unblock ${ip}.`);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(filteredEntries, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cyberglass_audit_trail.json';
    a.click();
    URL.revokeObjectURL(url);
    success('Audit trail exported as JSON.');
  };

  const filteredEntries = categoryFilter
    ? entries.filter((e) => classifyAction(e.action).label === categoryFilter)
    : entries;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '2rem', fontWeight: '800', color: 'var(--text-main)', letterSpacing: '-0.03em' }}>
            Audit Trail &amp; Containment
          </h1>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Immutable history of SOC analyst actions and active IP quarantine blocklist.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px' }}>
          <GlassButton variant="secondary" icon={Download} onClick={handleExportJson} disabled={filteredEntries.length === 0}>
            Export JSON
          </GlassButton>
          <GlassButton variant="primary" icon={RefreshCw} onClick={fetchData}>
            Refresh
          </GlassButton>
        </div>
      </div>

      {/* Active Containment Blocklist */}
      <GlassCard solid style={{ padding: '22px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <ShieldBan size={20} color="var(--threat-critical)" />
            <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)' }}>
              Active IP Blocklist ({blockedIPs.length})
            </h3>
          </div>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            Manage quarantined hosts from Investigations or Alerts
          </span>
        </div>

        {blockedIPs.length === 0 ? (
          <p style={{ fontSize: '0.825rem', color: 'var(--text-muted)', padding: '12px 0' }}>
            No IP addresses are currently quarantined.
          </p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: '12px' }}>
            {blockedIPs.map((item) => (
              <div
                key={item.id}
                style={{
                  padding: '14px 16px',
                  borderRadius: '14px',
                  background: 'rgba(255, 77, 103, 0.08)',
                  border: '1px solid rgba(255, 77, 103, 0.3)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontFamily: 'JetBrains Mono, monospace', fontWeight: 700, color: 'var(--text-main)', fontSize: '0.95rem' }}>
                    {item.ip_address}
                  </span>
                  <GlassButton size="sm" variant="secondary" onClick={() => handleUnblock(item.ip_address)}>
                    Unblock
                  </GlassButton>
                </div>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.35 }}>
                  {item.reason}
                </p>
                <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
                  <span>By: {item.blocked_by}</span>
                  <span>{new Date(item.created_at).toLocaleString()}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </GlassCard>

      {/* Audit Trail Log Feed */}
      <GlassCard solid style={{ padding: '22px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <ScrollText size={20} color="var(--accent-primary)" />
            <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)' }}>
              Activity Audit Log ({filteredEntries.length})
            </h3>
          </div>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
            <GlassSearch
              value={search}
              onChange={setSearch}
              placeholder="Search audit actions..."
              style={{ maxWidth: '240px' }}
            />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="glass-input"
              style={{ padding: '8px 12px', fontSize: '0.82rem' }}
            >
              <option value="" style={{ background: '#111A2E' }}>All Categories</option>
              <option value="CONTAINMENT" style={{ background: '#111A2E' }}>Containment</option>
              <option value="UNBLOCK" style={{ background: '#111A2E' }}>Unblock</option>
              <option value="TRIAGE" style={{ background: '#111A2E' }}>Triage</option>
              <option value="DETECTION" style={{ background: '#111A2E' }}>Detection</option>
              <option value="LOGS" style={{ background: '#111A2E' }}>Logs</option>
              <option value="CONFIG" style={{ background: '#111A2E' }}>Config</option>
              <option value="AUTH" style={{ background: '#111A2E' }}>Auth</option>
            </select>
          </div>
        </div>

        {loading ? (
          <LoadingSpinner message="Loading SOC audit events..." />
        ) : filteredEntries.length === 0 ? (
          <EmptyState
            icon={ScrollText}
            title="No Audit Events Found"
            description="Actions such as log uploads, detection runs, alert updates, and IP blocks are recorded here."
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '520px', overflowY: 'auto' }}>
            {filteredEntries.map((entry) => {
              const meta = classifyAction(entry.action);
              const Icon = meta.icon;
              return (
                <div
                  key={entry.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '14px',
                    padding: '12px 16px',
                    borderRadius: '12px',
                    background: 'rgba(255, 255, 255, 0.03)',
                    border: '1px solid var(--glass-border)',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: '240px' }}>
                    <div
                      style={{
                        width: '34px',
                        height: '34px',
                        borderRadius: '10px',
                        background: 'rgba(255, 255, 255, 0.05)',
                        border: '1px solid var(--glass-border)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: meta.color,
                        flexShrink: 0,
                      }}
                    >
                      <Icon size={16} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.85rem', color: 'var(--text-main)', fontWeight: 500 }}>
                        {entry.action}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                        Actor: <strong style={{ color: 'var(--text-secondary)' }}>{entry.actor_name}</strong>
                        {entry.actor_email ? ` (${entry.actor_email})` : ''}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span
                      style={{
                        fontSize: '0.66rem',
                        fontWeight: 700,
                        letterSpacing: '0.06em',
                        padding: '3px 8px',
                        borderRadius: '8px',
                        border: `1px solid ${meta.color}`,
                        color: meta.color,
                        background: 'rgba(255, 255, 255, 0.04)',
                      }}
                    >
                      {meta.label}
                    </span>
                    <span className="tabular-nums" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontFamily: 'JetBrains Mono, monospace', whiteSpace: 'nowrap' }}>
                      {new Date(entry.created_at).toLocaleString()}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </GlassCard>
    </div>
  );
};

export default AuditLog;
