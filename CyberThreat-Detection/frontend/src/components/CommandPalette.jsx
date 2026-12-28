import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  LayoutDashboard,
  Radio,
  FileText,
  Radar,
  AlertTriangle,
  SearchCode,
  FileBarChart,
  ScrollText,
  Settings,
  Play,
  Download,
  Palette,
  Flame,
  ArrowRight,
  LogOut
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const IPV4_REGEX = /^(?:\d{1,3}\.){3}\d{1,3}$/;

export const CommandPalette = ({
  isOpen,
  onClose,
  onRunDetection,
  topSuspiciousIPs = [],
  theme,
  onToggleTheme
}) => {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { success, error } = useToast();
  const inputRef = useRef(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  const items = useMemo(() => {
    const trimmed = query.trim();
    const list = [];

    if (IPV4_REGEX.test(trimmed)) {
      list.push({
        id: `inspect-${trimmed}`,
        group: 'Forensic Lookup',
        label: `Inspect IP Dossier: ${trimmed}`,
        hint: 'Investigations',
        icon: SearchCode,
        action: () => navigate(`/investigations?ip=${encodeURIComponent(trimmed)}`),
      });
    }

    const nav = [
      { id: 'nav-overview', group: 'Navigate', label: 'Security Overview', hint: '/', icon: LayoutDashboard, action: () => navigate('/') },
      { id: 'nav-live', group: 'Navigate', label: 'Live Threat Detection', hint: '/live', icon: Radio, action: () => navigate('/live') },
      { id: 'nav-logs', group: 'Navigate', label: 'Security Logs & Upload', hint: '/logs', icon: FileText, action: () => navigate('/logs') },
      { id: 'nav-detection', group: 'Navigate', label: 'Threat Detection Engine', hint: '/detection', icon: Radar, action: () => navigate('/detection') },
      { id: 'nav-alerts', group: 'Navigate', label: 'Alerts Triage Queue', hint: '/alerts', icon: AlertTriangle, action: () => navigate('/alerts') },
      { id: 'nav-investigations', group: 'Navigate', label: 'IP Investigations', hint: '/investigations', icon: SearchCode, action: () => navigate('/investigations') },
      { id: 'nav-reports', group: 'Navigate', label: 'Reports & CSV Exports', hint: '/reports', icon: FileBarChart, action: () => navigate('/reports') },
      { id: 'nav-audit', group: 'Navigate', label: 'Audit Trail & IP Blocklist', hint: '/audit', icon: ScrollText, action: () => navigate('/audit') },
      { id: 'nav-settings', group: 'Navigate', label: 'System & Threshold Settings', hint: '/settings', icon: Settings, action: () => navigate('/settings') },
    ];

    const actions = [
      {
        id: 'act-live-start',
        group: 'Quick Actions',
        label: 'Start Live Traffic Simulator',
        hint: 'POST /live/simulator/start',
        icon: Radio,
        action: async () => {
          try {
            await api.startLiveSimulator('mixed', 1.0);
            success('Live traffic simulator started.');
            navigate('/live');
          } catch {
            error('Failed to start live simulator.');
          }
        },
      },
      {
        id: 'act-live-stop',
        group: 'Quick Actions',
        label: 'Stop Live Traffic Simulator',
        hint: 'POST /live/simulator/stop',
        icon: Radio,
        action: async () => {
          try {
            await api.stopLiveSimulator();
            success('Live traffic simulator stopped.');
          } catch {
            error('Failed to stop live simulator.');
          }
        },
      },
      {
        id: 'act-detect',
        group: 'Quick Actions',
        label: 'Run Threat Analysis Now',
        hint: 'POST /detection/run',
        icon: Play,
        action: async () => {
          try {
            const res = await api.runDetection();
            success(`Analysis complete: ${res.data?.new_alerts_generated || 0} new alerts generated.`);
            if (onRunDetection) onRunDetection(res.data);
          } catch {
            error('Failed to execute threat analysis.');
          }
        },
      },
      {
        id: 'act-theme',
        group: 'Quick Actions',
        label: `Switch Theme to ${theme === 'aurora' ? 'Midnight Glass' : 'Deep Aurora Violet'}`,
        hint: 'Appearance',
        icon: Palette,
        action: () => onToggleTheme && onToggleTheme(),
      },
      {
        id: 'act-export-alerts',
        group: 'Quick Actions',
        label: 'Export Alerts CSV Report',
        hint: 'CSV',
        icon: Download,
        action: async () => {
          try {
            await api.downloadAlertsCsv();
            success('Alerts CSV download started.');
          } catch {
            error('Failed to export alerts CSV.');
          }
        },
      },
      {
        id: 'act-export-events',
        group: 'Quick Actions',
        label: 'Export Security Events CSV',
        hint: 'CSV',
        icon: Download,
        action: async () => {
          try {
            await api.downloadEventsCsv();
            success('Security events CSV download started.');
          } catch {
            error('Failed to export events CSV.');
          }
        },
      },
      {
        id: 'act-logout',
        group: 'Quick Actions',
        label: 'Sign Out',
        hint: 'Auth',
        icon: LogOut,
        action: () => logout(),
      },
    ];

    const ipTargets = (topSuspiciousIPs || []).slice(0, 4).map((ip) => ({
      id: `ip-${ip.ip_address}`,
      group: 'Suspicious IPs',
      label: `Investigate ${ip.ip_address}`,
      hint: `${ip.failed_count} failures`,
      icon: Flame,
      action: () => navigate(`/investigations?ip=${encodeURIComponent(ip.ip_address)}`),
    }));

    const all = [...list, ...actions, ...nav, ...ipTargets];
    if (!trimmed) return all;

    const q = trimmed.toLowerCase();
    return all.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.hint && item.hint.toLowerCase().includes(q))
    );
  }, [query, topSuspiciousIPs, theme, navigate, onRunDetection, onToggleTheme, success, error]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const executeItem = (item) => {
    if (!item) return;
    onClose();
    item.action();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev - 1 + items.length) % items.length : 0));
    } else if (e.key === 'Enter' && items[activeIndex]) {
      e.preventDefault();
      executeItem(items[activeIndex]);
    }
  };

  if (!isOpen) return null;

  // Group items while preserving overall index
  const grouped = [];
  let cursor = 0;
  items.forEach((item) => {
    let grp = grouped.find((g) => g.name === item.group);
    if (!grp) {
      grp = { name: item.group, entries: [] };
      grouped.push(grp);
    }
    grp.entries.push({ item, index: cursor++ });
  });

  return (
    <div className="command-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="SOC Command Palette">
      <div className="command-modal" onClick={(e) => e.stopPropagation()} onKeyDown={handleKeyDown}>
        {/* Search Input */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            padding: '16px 18px',
            borderBottom: '1px solid var(--glass-border)',
          }}
        >
          <Search size={18} color="var(--accent-primary)" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a view, run detection, switch theme, or paste an IP..."
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: 'var(--text-main)',
              fontSize: '0.925rem',
            }}
          />
          <span className="kbd-chip">ESC</span>
        </div>

        {/* Results */}
        <div style={{ maxHeight: '360px', overflowY: 'auto', padding: '10px' }}>
          {items.length === 0 ? (
            <div style={{ padding: '28px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
              No matching commands or views for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            grouped.map((group) => (
              <div key={group.name} style={{ marginBottom: '10px' }}>
                <div
                  style={{
                    fontSize: '0.65rem',
                    fontWeight: 700,
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    color: 'var(--text-muted)',
                    padding: '6px 12px 4px',
                  }}
                >
                  {group.name}
                </div>
                {group.entries.map(({ item, index }) => {
                  const Icon = item.icon;
                  const isActive = index === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`command-item ${isActive ? 'command-item-active' : ''}`}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => executeItem(item)}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <Icon size={16} color={isActive ? 'var(--accent-primary)' : 'var(--text-secondary)'} />
                        <span>{item.label}</span>
                      </span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', fontSize: '0.72rem', fontFamily: 'ui-monospace, monospace' }}>
                        <span>{item.hint}</span>
                        {isActive && <ArrowRight size={13} color="var(--accent-primary)" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {/* Footer hints */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '10px 16px',
            borderTop: '1px solid var(--glass-border)',
            background: 'rgba(255, 255, 255, 0.02)',
            fontSize: '0.72rem',
            color: 'var(--text-muted)',
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span className="kbd-chip">&uarr;&darr;</span> Navigate
            <span className="kbd-chip">&crarr;</span> Run
          </span>
          <span>CYBERGLASS Command Center</span>
        </div>
      </div>
    </div>
  );
};

export default CommandPalette;
