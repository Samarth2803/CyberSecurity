import React, { useState, useEffect } from 'react';
import { useOutletContext, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  ArrowRight,
  ExternalLink,
  MessageSquare,
  RefreshCw,
  Send,
  ShieldBan,
  ShieldCheck
} from 'lucide-react';
import GlassCard from '../components/GlassCard';
import GlassButton from '../components/GlassButton';
import GlassSearch from '../components/GlassSearch';
import GlassTable from '../components/GlassTable';
import { GlassSeverityBadge, GlassStatusBadge } from '../components/GlassBadge';
import GlassDrawer from '../components/GlassDrawer';
import LoadingSpinner from '../components/LoadingSpinner';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

export const Alerts = () => {
  const { refreshSummary } = useOutletContext();
  const { success, error } = useToast();
  const navigate = useNavigate();

  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchIP, setSearchIP] = useState('');
  const [filterSeverity, setFilterSeverity] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [blockedSet, setBlockedSet] = useState(new Set());

  // Drawer state
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [newNote, setNewNote] = useState('');
  const [submittingNote, setSubmittingNote] = useState(false);

  useEffect(() => {
    fetchAlerts();
  }, [searchIP, filterSeverity, filterStatus]);

  const fetchAlerts = async () => {
    try {
      setLoading(true);
      const params = {};
      if (searchIP.trim()) params.ip_address = searchIP.trim();
      if (filterSeverity) params.severity = filterSeverity;
      if (filterStatus) params.status = filterStatus;

      const [res, blockRes] = await Promise.all([
        api.getAlerts(params),
        api.getBlockedIPs()
      ]);
      setAlerts(res.data || []);
      setBlockedSet(new Set((blockRes.data || []).map((b) => b.ip_address)));
      setSelectedIds([]);
    } catch (err) {
      error('Failed to load alerts from backend.');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDrawer = async (alert) => {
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
      success(`Alert #${selectedAlert.id} status updated to ${status}.`);
      fetchAlerts();
      refreshSummary();
    } catch (err) {
      error('Failed to update alert status.');
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!newNote.trim() || !selectedAlert) return;
    setSubmittingNote(true);
    try {
      await api.addAlertNote(selectedAlert.id, newNote);
      setNewNote('');
      success('Investigation note saved.');
      const res = await api.getAlertById(selectedAlert.id);
      setSelectedAlert(res.data);
      fetchAlerts();
      refreshSummary();
    } catch (err) {
      error('Failed to save investigation note.');
    } finally {
      setSubmittingNote(false);
    }
  };

  const toggleSelectId = (id, e) => {
    e.stopPropagation();
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBulkStatus = async (status) => {
    if (selectedIds.length === 0) return;
    try {
      const res = await api.bulkUpdateAlertStatus(selectedIds, status);
      success(`Updated ${res.data?.updated_count || selectedIds.length} alert(s) to ${status}.`);
      fetchAlerts();
      refreshSummary();
    } catch {
      error('Failed to bulk update alert statuses.');
    }
  };

  const handleToggleBlockIP = async (ip) => {
    const isBlocked = blockedSet.has(ip);
    try {
      if (isBlocked) {
        await api.unblockIP(ip);
        success(`Unblocked IP ${ip}.`);
      } else {
        await api.blockIP(ip, `Blocked during triage of Alert #${selectedAlert?.id || ''}`);
        success(`Quarantined IP ${ip}.`);
      }
      fetchAlerts();
      refreshSummary();
    } catch (err) {
      error(err.response?.data?.detail || `Failed to update block status for ${ip}.`);
    }
  };

  const columns = [
    {
      title: 'Sel',
      key: 'select',
      width: '48px',
      align: 'center',
      render: (_, row) => (
        <input
          type="checkbox"
          checked={selectedIds.includes(row.id)}
          onClick={(e) => toggleSelectId(row.id, e)}
          onChange={() => {}}
          aria-label={`Select alert ${row.id}`}
          style={{ cursor: 'pointer', accentColor: 'var(--accent-primary)' }}
        />
      ),
    },
    {
      title: 'Alert ID',
      key: 'id',
      width: '90px',
      render: (val) => (
        <span style={{ fontFamily: 'ui-monospace, monospace', fontWeight: 700, color: 'var(--accent-primary)' }}>
          #{val}
        </span>
      ),
    },
    {
      title: 'Source IP',
      key: 'ip_address',
      width: '140px',
      render: (val) => (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontFamily: 'ui-monospace, monospace', fontWeight: 600, color: 'var(--text-main)' }}>
          <span>{val}</span>
          {blockedSet.has(val) && (
            <span style={{ fontSize: '0.6rem', padding: '1px 5px', borderRadius: '5px', background: 'var(--threat-critical-bg)', color: 'var(--threat-critical)', border: '1px solid var(--threat-critical-border)' }}>
              BLOCKED
            </span>
          )}
        </span>
      ),
    },
    {
      title: 'Threat Type',
      key: 'threat_type',
      width: '180px',
      render: (val) => (
        <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>
          {val}
        </span>
      ),
    },
    {
      title: 'Severity',
      key: 'severity',
      width: '110px',
      render: (val) => <GlassSeverityBadge severity={val} />,
    },
    {
      title: 'Failed Attempts',
      key: 'failed_attempts',
      width: '120px',
      align: 'center',
      render: (val) => (
        <span
          style={{
            fontFamily: 'ui-monospace, monospace',
            fontWeight: 700,
            color: val >= 5 ? 'var(--threat-critical)' : 'var(--text-main)',
          }}
        >
          {val}
        </span>
      ),
    },
    {
      title: 'Detection Time',
      key: 'created_at',
      width: '170px',
      render: (val) => (
        <span style={{ fontSize: '0.775rem', color: 'var(--text-secondary)' }}>
          {new Date(val).toLocaleString()}
        </span>
      ),
    },
    {
      title: 'Status',
      key: 'status',
      width: '120px',
      render: (val) => <GlassStatusBadge status={val} />,
    },
    {
      title: 'Action',
      key: 'action',
      width: '100px',
      render: (_, row) => (
        <GlassButton
          size="sm"
          variant="secondary"
          onClick={(e) => {
            e.stopPropagation();
            handleOpenDrawer(row);
          }}
        >
          Review
        </GlassButton>
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
      {/* Header */}
      <div>
        <h1 style={{ fontSize: '2rem', fontWeight: '800', color: 'var(--text-main)', letterSpacing: '-0.03em' }}>
          Alerts Management
        </h1>
        <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
          Triage, forensic analysis, status lifecycle updates and SOC investigator notes.
        </p>
      </div>

      {/* Filter and Search Controls */}
      <GlassCard solid style={{ padding: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px' }}>
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
            <GlassSearch
              value={searchIP}
              onChange={setSearchIP}
              placeholder="Search source IP..."
              style={{ maxWidth: '200px' }}
            />

            <select
              value={filterSeverity}
              onChange={(e) => setFilterSeverity(e.target.value)}
              className="glass-input"
              style={{ padding: '8px 14px', fontSize: '0.825rem' }}
            >
              <option value="" style={{ background: '#111A2E' }}>All Severities</option>
              <option value="CRITICAL" style={{ background: '#111A2E' }}>Critical</option>
              <option value="HIGH" style={{ background: '#111A2E' }}>High</option>
              <option value="MEDIUM" style={{ background: '#111A2E' }}>Medium</option>
              <option value="LOW" style={{ background: '#111A2E' }}>Low</option>
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="glass-input"
              style={{ padding: '8px 14px', fontSize: '0.825rem' }}
            >
              <option value="" style={{ background: '#111A2E' }}>All Statuses</option>
              <option value="OPEN" style={{ background: '#111A2E' }}>OPEN</option>
              <option value="INVESTIGATING" style={{ background: '#111A2E' }}>INVESTIGATING</option>
              <option value="RESOLVED" style={{ background: '#111A2E' }}>RESOLVED</option>
            </select>

            <GlassButton size="sm" icon={RefreshCw} onClick={fetchAlerts}>
              Refresh
            </GlassButton>
          </div>

          <div style={{ fontSize: '0.825rem', color: 'var(--text-secondary)' }}>
            Total Incidents: <strong style={{ color: 'var(--text-main)' }}>{alerts.length}</strong>
          </div>
        </div>

        {/* Bulk Action Bar */}
        {selectedIds.length > 0 && (
          <div
            style={{
              marginTop: '14px',
              padding: '10px 14px',
              borderRadius: '12px',
              background: 'rgba(105, 200, 255, 0.1)',
              border: '1px solid rgba(105, 200, 255, 0.3)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '10px',
            }}
          >
            <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)' }}>
              {selectedIds.length} alert(s) selected
            </span>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <GlassButton size="sm" variant="secondary" onClick={() => handleBulkStatus('OPEN')}>
                Reopen
              </GlassButton>
              <GlassButton size="sm" variant="secondary" onClick={() => handleBulkStatus('INVESTIGATING')}>
                Mark Investigating
              </GlassButton>
              <GlassButton size="sm" variant="primary" onClick={() => handleBulkStatus('RESOLVED')}>
                Mark Resolved
              </GlassButton>
              <GlassButton size="sm" variant="secondary" onClick={() => setSelectedIds([])}>
                Clear
              </GlassButton>
            </div>
          </div>
        )}

        {/* Alerts Table */}
        <div style={{ marginTop: '16px' }}>
          {loading ? (
            <LoadingSpinner message="Querying active threat alerts..." />
          ) : (
            <GlassTable
              columns={columns}
              data={alerts}
              onRowClick={handleOpenDrawer}
              emptyMessage="No threat alerts found matching current filter criteria."
            />
          )}
        </div>
      </GlassCard>

      {/* Forensic Drawer */}
      <GlassDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        title={selectedAlert ? `Alert #${selectedAlert.id} Incident Dossier` : 'Alert Investigation'}
        subtitle={selectedAlert?.threat_type}
        width="560px"
      >
        {selectedAlert && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
            {/* Status Switcher */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '14px 18px',
                borderRadius: '16px',
                background: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid var(--glass-border)'
              }}
            >
              <span style={{ fontSize: '0.825rem', color: 'var(--text-secondary)' }}>Incident Status:</span>
              <div style={{ display: 'flex', gap: '6px' }}>
                {['OPEN', 'INVESTIGATING', 'RESOLVED'].map((st) => (
                  <button
                    key={st}
                    onClick={() => handleUpdateStatus(st)}
                    style={{
                      padding: '5px 12px',
                      borderRadius: '10px',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      border: selectedAlert.status === st ? '1px solid var(--accent-primary)' : '1px solid var(--glass-border)',
                      background: selectedAlert.status === st ? 'rgba(105, 200, 255, 0.22)' : 'transparent',
                      color: selectedAlert.status === st ? 'var(--accent-primary)' : 'var(--text-secondary)'
                    }}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Containment & Investigation Actions */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '10px' }}>
              <GlassButton
                variant="secondary"
                icon={ExternalLink}
                onClick={() => {
                  setIsDrawerOpen(false);
                  navigate(`/investigations?ip=${encodeURIComponent(selectedAlert.ip_address)}`);
                }}
              >
                Open Full IP Dossier
              </GlassButton>

              <GlassButton
                variant={blockedSet.has(selectedAlert.ip_address) ? 'secondary' : 'primary'}
                icon={blockedSet.has(selectedAlert.ip_address) ? ShieldCheck : ShieldBan}
                onClick={() => handleToggleBlockIP(selectedAlert.ip_address)}
              >
                {blockedSet.has(selectedAlert.ip_address) ? 'Unblock IP' : 'Block IP'}
              </GlassButton>
            </div>

            {/* Metrics Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div style={{ padding: '12px', borderRadius: '12px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)' }}>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>SOURCE IP</span>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, fontFamily: 'monospace', color: 'var(--text-main)', marginTop: '2px' }}>
                  {selectedAlert.ip_address}
                </div>
              </div>

              <div style={{ padding: '12px', borderRadius: '12px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)' }}>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>TARGET USER</span>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-main)', marginTop: '2px' }}>
                  {selectedAlert.username || 'System Admin'}
                </div>
              </div>

              <div style={{ padding: '12px', borderRadius: '12px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)' }}>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>SEVERITY</span>
                <div style={{ marginTop: '4px' }}>
                  <GlassSeverityBadge severity={selectedAlert.severity} />
                </div>
              </div>

              <div style={{ padding: '12px', borderRadius: '12px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)' }}>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>FAILED ATTEMPTS</span>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--threat-critical)', marginTop: '2px' }}>
                  {selectedAlert.failed_attempts} Attempts
                </div>
              </div>
            </div>

            {/* Description Narrative */}
            <div style={{ padding: '16px', borderRadius: '14px', background: 'rgba(255, 77, 103, 0.08)', border: '1px solid rgba(255, 77, 103, 0.25)' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--threat-critical)', textTransform: 'uppercase' }}>
                Forensic Analysis Narrative
              </span>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-main)', marginTop: '6px', lineHeight: 1.45 }}>
                {selectedAlert.description}
              </p>
            </div>

            {/* Investigation Notes Thread */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <MessageSquare size={16} color="var(--accent-primary)" />
                <h4 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-main)' }}>
                  SOC Analyst Investigation Notes ({selectedAlert.notes?.length || 0})
                </h4>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '200px', overflowY: 'auto', marginBottom: '14px' }}>
                {selectedAlert.notes?.length === 0 ? (
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                    No analyst notes logged for this incident yet.
                  </p>
                ) : (
                  selectedAlert.notes?.map((n) => (
                    <div key={n.id} style={{ padding: '10px 14px', borderRadius: '12px', background: 'rgba(255,255,255,0.04)', border: '1px solid var(--glass-border)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.725rem', color: 'var(--accent-primary)', marginBottom: '4px' }}>
                        <span>{n.author_name}</span>
                        <span>{new Date(n.created_at).toLocaleString()}</span>
                      </div>
                      <p style={{ fontSize: '0.825rem', color: 'var(--text-main)' }}>{n.note}</p>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleAddNote} style={{ display: 'flex', gap: '8px' }}>
                <input
                  type="text"
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="Record investigation note..."
                  className="glass-input"
                  style={{ flex: 1, fontSize: '0.825rem' }}
                />
                <GlassButton variant="primary" size="sm" type="submit" loading={submittingNote} icon={Send}>
                  Save
                </GlassButton>
              </form>
            </div>
          </div>
        )}
      </GlassDrawer>
    </div>
  );
};

export default Alerts;
