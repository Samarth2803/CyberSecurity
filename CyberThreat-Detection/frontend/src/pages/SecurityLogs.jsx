import React, { useState, useEffect, useRef } from 'react';
import {
  UploadCloud,
  FileText,
  CheckCircle,
  AlertCircle,
  Search,
  Filter,
  FileCheck,
  RefreshCw,
  Download,
  Flame,
  Users,
  ShieldCheck,
  Zap,
  Trash2
} from 'lucide-react';
import GlassCard from '../components/GlassCard';
import GlassButton from '../components/GlassButton';
import GlassSearch from '../components/GlassSearch';
import GlassTable from '../components/GlassTable';
import { GlassEventStatusBadge } from '../components/GlassBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

export const SecurityLogs = () => {
  const { success, error, warning } = useToast();
  const fileInputRef = useRef(null);

  const [dragOver, setDragOver] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState(null);

  // Security logs table state
  const [logs, setLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [searchIP, setSearchIP] = useState('');
  const [searchUser, setSearchUser] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterEventType, setFilterEventType] = useState('');
  const [pageOffset, setPageOffset] = useState(0);
  const [logFiles, setLogFiles] = useState([]);
  const pageSize = 15;

  useEffect(() => {
    fetchLogs();
    fetchLogFiles();
  }, [searchIP, searchUser, filterStatus, filterEventType, pageOffset]);

  const fetchLogFiles = async () => {
    try {
      const res = await api.getLogFiles();
      setLogFiles(res.data || []);
    } catch {
      // Ignore if backend unavailable
    }
  };

  const handleDeleteFile = async (fileId, filename) => {
    try {
      await api.deleteLogFile(fileId);
      success(`Deleted '${filename}' and cascaded its events.`);
      fetchLogFiles();
      fetchLogs();
    } catch {
      error(`Failed to delete '${filename}'.`);
    }
  };

  const fetchLogs = async () => {
    try {
      setLoadingLogs(true);
      const params = {
        limit: pageSize,
        offset: pageOffset,
      };
      if (searchIP.trim()) params.ip_address = searchIP.trim();
      if (searchUser.trim()) params.username = searchUser.trim();
      if (filterStatus) params.status = filterStatus;
      if (filterEventType) params.event_type = filterEventType;

      const res = await api.getSecurityLogs(params);
      setLogs(res.data || []);
    } catch (err) {
      error('Failed to load security logs from database.');
    } finally {
      setLoadingLogs(false);
    }
  };

  const validateFile = (file) => {
    const validExtensions = ['.txt', '.log', '.csv'];
    const name = file.name.toLowerCase();
    const hasValidExt = validExtensions.some((ext) => name.endsWith(ext));
    if (!hasValidExt) {
      error(`Invalid file format. Please upload TXT, LOG, or CSV.`);
      return false;
    }
    if (file.size > 15 * 1024 * 1024) {
      error(`File size exceeds 15MB limit.`);
      return false;
    }
    return true;
  };

  const handleFileDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (validateFile(file)) {
        setSelectedFile(file);
      }
    }
  };

  const handleFileSelect = (e) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (validateFile(file)) {
        setSelectedFile(file);
      }
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) return;
    setUploading(true);
    setUploadResult(null);

    try {
      const res = await api.uploadLogFile(selectedFile, true);
      setUploadResult(res.data);
      success(
        `File parsed: ${res.data.total_valid_records} valid records, ${res.data.total_invalid_records} invalid.`
      );
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      fetchLogs(); // refresh table
      fetchLogFiles();
    } catch (err) {
      const msg = err.response?.data?.detail || 'Failed to upload and parse security log file.';
      error(msg);
    } finally {
      setUploading(false);
    }
  };

  // Quick load sample log helper
  const handleLoadSample = async () => {
    try {
      const sampleContent = `# Enterprise Security Event Log - Synthetic Test Data
2026-11-01 10:00:00 | 192.168.1.10 | username=admin | event=LOGIN | status=FAILED
2026-11-01 10:00:30 | 192.168.1.10 | username=admin | event=LOGIN | status=FAILED
2026-11-01 10:01:00 | 192.168.1.10 | username=admin | event=LOGIN | status=FAILED
2026-11-01 10:01:30 | 192.168.1.10 | username=admin | event=LOGIN | status=FAILED
2026-11-01 10:02:00 | 192.168.1.10 | username=admin | event=LOGIN | status=FAILED
2026-11-01 10:02:30 | 192.168.1.10 | username=admin | event=LOGIN | status=FAILED
2026-11-01 10:03:00 | 192.168.1.20 | username=sam | event=LOGIN | status=SUCCESS
2026-11-01 10:05:00 | 10.0.0.99 | username=root | event=LOGIN | status=FAILED
2026-11-01 10:06:10 | 10.0.0.99 | username=admin | event=LOGIN | status=FAILED
2026-11-01 10:07:20 | 10.0.0.99 | username=guest | event=LOGIN | status=FAILED`;

      const blob = new Blob([sampleContent], { type: 'text/plain' });
      const file = new File([blob], 'synthetic_sample_soc.log', { type: 'text/plain' });
      setSelectedFile(file);
      success('Sample security log loaded into upload zone. Click "Upload & Ingest Logs" to process.');
    } catch {
      error('Could not load sample file.');
    }
  };

  // Instant Attack Scenario Generator & Injector
  const handleSimulateScenario = async (scenarioType) => {
    let content = '';
    let filename = '';
    const pad = (n) => String(n).padStart(2, '0');
    const formatTime = (d) =>
      `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

    if (scenarioType === 'BRUTE_FORCE') {
      filename = `simulated_brute_force_${Date.now()}.log`;
      const lines = [];
      const baseTime = new Date(Date.now() - 3 * 60 * 1000);
      for (let i = 0; i < 6; i++) {
        const t = new Date(baseTime.getTime() + i * 25 * 1000);
        lines.push(`${formatTime(t)} | 198.51.100.99 | username=administrator | event=LOGIN | status=FAILED`);
      }
      content = lines.join('\n');
    } else if (scenarioType === 'CREDENTIAL_STUFFING') {
      filename = `simulated_credential_stuffing_${Date.now()}.log`;
      const users = ['root', 'admin', 'supervisor', 'devops', 'backup_svc', 'test'];
      const lines = [];
      const baseTime = new Date(Date.now() - 4 * 60 * 1000);
      users.forEach((u, i) => {
        const t = new Date(baseTime.getTime() + i * 30 * 1000);
        lines.push(`${formatTime(t)} | 203.0.113.88 | username=${u} | event=LOGIN | status=FAILED`);
      });
      content = lines.join('\n');
    } else {
      filename = `simulated_normal_baseline_${Date.now()}.log`;
      const lines = [
        `${formatTime(new Date(Date.now() - 5 * 60 * 1000))} | 10.0.4.15 | username=alice | event=LOGIN | status=SUCCESS`,
        `${formatTime(new Date(Date.now() - 4 * 60 * 1000))} | 10.0.4.19 | username=bob | event=LOGIN | status=FAILED`,
        `${formatTime(new Date(Date.now() - 3 * 60 * 1000))} | 10.0.4.19 | username=bob | event=LOGIN | status=SUCCESS`,
        `${formatTime(new Date(Date.now() - 2 * 60 * 1000))} | 10.0.4.22 | username=charlie | event=LOGIN | status=SUCCESS`,
        `${formatTime(new Date(Date.now() - 1 * 60 * 1000))} | 10.0.4.30 | username=elena | event=LOGIN | status=SUCCESS`
      ];
      content = lines.join('\n');
    }

    try {
      setUploading(true);
      const blob = new Blob([content], { type: 'text/plain' });
      const file = new File([blob], filename, { type: 'text/plain' });
      const res = await api.uploadLogFile(file, true);
      setUploadResult(res.data);
      success(`Scenario "${scenarioType}" injected: ${res.data.total_valid_records} events ingested!`);
      fetchLogs();
      fetchLogFiles();
    } catch (err) {
      error('Failed to inject attack scenario.');
    } finally {
      setUploading(false);
    }
  };

  const columns = [
    {
      title: 'Timestamp',
      key: 'timestamp',
      width: '180px',
      render: (val) => (
        <span style={{ fontFamily: 'ui-monospace, monospace', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
          {new Date(val).toLocaleString()}
        </span>
      ),
    },
    {
      title: 'Source IP',
      key: 'ip_address',
      width: '150px',
      render: (val) => (
        <span style={{ fontFamily: 'ui-monospace, monospace', fontWeight: 600, color: 'var(--text-main)' }}>
          {val}
        </span>
      ),
    },
    {
      title: 'Username',
      key: 'username',
      width: '140px',
      render: (val) => (
        <span style={{ color: 'var(--text-main)', fontWeight: 500 }}>
          {val}
        </span>
      ),
    },
    {
      title: 'Event Type',
      key: 'event_type',
      width: '130px',
      render: (val) => (
        <span
          style={{
            fontSize: '0.75rem',
            padding: '2px 8px',
            borderRadius: '6px',
            background: 'rgba(255, 255, 255, 0.06)',
            color: 'var(--accent-primary)',
            fontFamily: 'monospace'
          }}
        >
          {val}
        </span>
      ),
    },
    {
      title: 'Status',
      key: 'status',
      width: '120px',
      render: (val) => <GlassEventStatusBadge status={val} />,
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
      {/* Header */}
      <div>
        <h1 style={{ fontSize: '2rem', fontWeight: '800', color: 'var(--text-main)', letterSpacing: '-0.03em' }}>
          Security Log Ingestion
        </h1>
        <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
          Upload, parse, validate, and index telemetry records into the active database.
        </p>
      </div>

      {/* Drag & Drop Upload Zone */}
      <GlassCard solid style={{ padding: '28px' }}>
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleFileDrop}
          style={{
            border: `2px dashed ${dragOver ? 'var(--accent-primary)' : 'var(--glass-border-light)'}`,
            borderRadius: 'var(--radius-lg)',
            padding: '40px 20px',
            textAlign: 'center',
            backgroundColor: dragOver ? 'rgba(105, 200, 255, 0.08)' : 'rgba(255, 255, 255, 0.02)',
            transition: 'all 0.2s ease',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '14px'
          }}
        >
          <div
            style={{
              width: '64px',
              height: '64px',
              borderRadius: '20px',
              background: 'radial-gradient(circle, rgba(105, 200, 255, 0.2) 0%, rgba(105, 200, 255, 0.04) 100%)',
              border: '1px solid var(--glass-border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--accent-primary)',
              boxShadow: '0 8px 25px rgba(105, 200, 255, 0.15)'
            }}
          >
            <UploadCloud size={30} />
          </div>

          <div>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-main)' }}>
              Drag & Drop Security Log File
            </h3>
            <p style={{ fontSize: '0.825rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
              Supports <strong style={{ color: 'var(--accent-primary)' }}>.CSV</strong> and{' '}
              <strong style={{ color: 'var(--accent-primary)' }}>.TXT / .LOG</strong> pipe-delimited files up to 15MB
            </p>
          </div>

          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileSelect}
            accept=".txt,.log,.csv"
            style={{ display: 'none' }}
          />

          <div style={{ display: 'flex', gap: '12px', marginTop: '6px', flexWrap: 'wrap', justifyContent: 'center' }}>
            <GlassButton
              variant="secondary"
              onClick={() => fileInputRef.current?.click()}
            >
              Browse Local Files
            </GlassButton>
            <GlassButton
              variant="secondary"
              onClick={handleLoadSample}
              icon={FileText}
            >
              Load Sample Log
            </GlassButton>
          </div>

          {selectedFile && (
            <div
              style={{
                marginTop: '16px',
                padding: '10px 18px',
                borderRadius: '12px',
                background: 'rgba(105, 200, 255, 0.12)',
                border: '1px solid rgba(105, 200, 255, 0.3)',
                display: 'flex',
                alignItems: 'center',
                gap: '12px'
              }}
            >
              <FileCheck size={18} color="var(--accent-primary)" />
              <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-main)' }}>
                {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)
              </span>
              <GlassButton
                variant="primary"
                size="sm"
                loading={uploading}
                onClick={handleUpload}
              >
                Upload & Ingest Logs
              </GlassButton>
            </div>
          )}
        </div>

        {/* Upload Parsing Result Banner */}
        {uploadResult && (
          <div
            style={{
              marginTop: '20px',
              padding: '16px 20px',
              borderRadius: '14px',
              background: 'rgba(74, 222, 128, 0.1)',
              border: '1px solid rgba(74, 222, 128, 0.3)',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--threat-low)', fontWeight: 600 }}>
              <CheckCircle size={18} />
              <span>{uploadResult.message}</span>
            </div>
            <div style={{ fontSize: '0.825rem', color: 'var(--text-main)', display: 'flex', gap: '20px' }}>
              <span>Valid Events: <strong style={{ color: 'var(--threat-low)' }}>{uploadResult.total_valid_records}</strong></span>
              <span>Invalid Lines: <strong style={{ color: 'var(--threat-critical)' }}>{uploadResult.total_invalid_records}</strong></span>
              <span>New Threat Alerts: <strong style={{ color: 'var(--accent-primary)' }}>{uploadResult.detection_summary?.new_alerts || 0}</strong></span>
            </div>
          </div>
        )}
      </GlassCard>

      {/* 1-Click Interactive Attack Scenarios for SOC Analysts & Evaluators */}
      <div
        className="glass-panel"
        style={{
          padding: '20px 24px',
          background: 'rgba(255, 255, 255, 0.03)',
          border: '1px solid var(--glass-border)',
          borderRadius: 'var(--radius-lg)'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Zap size={18} color="var(--accent-primary)" />
            <span style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-main)' }}>
              1-Click Live Attack Scenarios & Synthetic Telemetry
            </span>
          </div>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            Instant injection into live ingestion pipeline for real-time verification
          </span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: '14px'
          }}
        >
          <button
            type="button"
            onClick={() => handleSimulateScenario('BRUTE_FORCE')}
            disabled={uploading}
            style={{
              padding: '14px 18px',
              borderRadius: '14px',
              background: 'rgba(255, 77, 103, 0.08)',
              border: '1px solid rgba(255, 77, 103, 0.3)',
              cursor: uploading ? 'not-allowed' : 'pointer',
              textAlign: 'left',
              transition: 'all 0.2s ease',
              display: 'flex',
              alignItems: 'center',
              gap: '12px'
            }}
            className="glass-panel-interactive"
          >
            <div style={{ padding: '10px', borderRadius: '10px', background: 'rgba(255, 77, 103, 0.2)', color: 'var(--threat-critical)' }}>
              <Flame size={20} />
            </div>
            <div>
              <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)' }}>
                SSH / Web Brute-Force Surge
              </div>
              <div style={{ fontSize: '0.725rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                6 rapid failures within 2.5m on admin
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleSimulateScenario('CREDENTIAL_STUFFING')}
            disabled={uploading}
            style={{
              padding: '14px 18px',
              borderRadius: '14px',
              background: 'rgba(255, 112, 67, 0.08)',
              border: '1px solid rgba(255, 112, 67, 0.3)',
              cursor: uploading ? 'not-allowed' : 'pointer',
              textAlign: 'left',
              transition: 'all 0.2s ease',
              display: 'flex',
              alignItems: 'center',
              gap: '12px'
            }}
            className="glass-panel-interactive"
          >
            <div style={{ padding: '10px', borderRadius: '10px', background: 'rgba(255, 112, 67, 0.2)', color: 'var(--threat-high)' }}>
              <Users size={20} />
            </div>
            <div>
              <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)' }}>
                Credential Stuffing Storm
              </div>
              <div style={{ fontSize: '0.725rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                Multi-user enumeration from single IP
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleSimulateScenario('NORMAL_BASELINE')}
            disabled={uploading}
            style={{
              padding: '14px 18px',
              borderRadius: '14px',
              background: 'rgba(74, 222, 128, 0.08)',
              border: '1px solid rgba(74, 222, 128, 0.3)',
              cursor: uploading ? 'not-allowed' : 'pointer',
              textAlign: 'left',
              transition: 'all 0.2s ease',
              display: 'flex',
              alignItems: 'center',
              gap: '12px'
            }}
            className="glass-panel-interactive"
          >
            <div style={{ padding: '10px', borderRadius: '10px', background: 'rgba(74, 222, 128, 0.2)', color: 'var(--threat-low)' }}>
              <ShieldCheck size={20} />
            </div>
            <div>
              <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)' }}>
                Enterprise Baseline Traffic
              </div>
              <div style={{ fontSize: '0.725rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                Legitimate corporate login telemetry
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* Uploaded Log Files History & Management */}
      <GlassCard solid style={{ padding: '22px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)' }}>
            Uploaded Log Files ({logFiles.length})
          </h3>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            Deleting a file cascades removal of its indexed events
          </span>
        </div>

        {logFiles.length === 0 ? (
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', padding: '8px 0' }}>
            No log files uploaded yet.
          </p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: '10px' }}>
            {logFiles.map((f) => (
              <div
                key={f.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  padding: '10px 14px',
                  borderRadius: '12px',
                  background: 'rgba(255, 255, 255, 0.03)',
                  border: '1px solid var(--glass-border)',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {f.filename}
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                    {f.total_events} valid · {f.invalid_events} invalid · {new Date(f.uploaded_at).toLocaleString()}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteFile(f.id, f.filename)}
                  title={`Delete ${f.filename}`}
                  aria-label={`Delete ${f.filename}`}
                  style={{
                    background: 'rgba(255, 77, 103, 0.12)',
                    border: '1px solid rgba(255, 77, 103, 0.35)',
                    color: 'var(--threat-critical)',
                    borderRadius: '8px',
                    padding: '6px',
                    cursor: 'pointer',
                    display: 'flex',
                    flexShrink: 0,
                  }}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </GlassCard>

      {/* Security Events Search & Table */}
      <GlassCard solid style={{ padding: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px', flexWrap: 'wrap', gap: '14px' }}>
          <div>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-main)' }}>
              Security Events Telemetry
            </h3>
            <p style={{ fontSize: '0.775rem', color: 'var(--text-secondary)' }}>
              Raw parsed events stored in database
            </p>
          </div>

          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
            <GlassSearch
              value={searchIP}
              onChange={setSearchIP}
              placeholder="Filter by IP..."
              style={{ maxWidth: '170px' }}
            />
            <GlassSearch
              value={searchUser}
              onChange={setSearchUser}
              placeholder="Filter user..."
              style={{ maxWidth: '170px' }}
            />

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="glass-input"
              style={{ padding: '8px 12px', fontSize: '0.825rem' }}
            >
              <option value="" style={{ background: '#111A2E' }}>All Statuses</option>
              <option value="FAILED" style={{ background: '#111A2E' }}>FAILED</option>
              <option value="SUCCESS" style={{ background: '#111A2E' }}>SUCCESS</option>
            </select>

            <GlassButton size="sm" icon={RefreshCw} onClick={fetchLogs}>
              Refresh
            </GlassButton>
          </div>
        </div>

        {loadingLogs ? (
          <LoadingSpinner message="Filtering security events..." />
        ) : (
          <>
            <GlassTable
              columns={columns}
              data={logs}
              emptyMessage="No security events found matching current criteria."
            />

            {/* Pagination Controls */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '16px', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              <span>Showing up to {pageSize} events per page</span>
              <div style={{ display: 'flex', gap: '8px' }}>
                <GlassButton
                  size="sm"
                  disabled={pageOffset === 0}
                  onClick={() => setPageOffset(Math.max(0, pageOffset - pageSize))}
                >
                  Previous
                </GlassButton>
                <GlassButton
                  size="sm"
                  disabled={logs.length < pageSize}
                  onClick={() => setPageOffset(pageOffset + pageSize)}
                >
                  Next
                </GlassButton>
              </div>
            </div>
          </>
        )}
      </GlassCard>
    </div>
  );
};

export default SecurityLogs;
