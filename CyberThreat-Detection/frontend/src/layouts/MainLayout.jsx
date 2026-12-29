import React, { useState, useEffect, useCallback } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import GlassSidebar from '../components/GlassSidebar';
import GlassNavbar from '../components/GlassNavbar';
import FloatingTabBar from '../components/FloatingTabBar';
import CommandPalette from '../components/CommandPalette';
import api from '../services/api';

const THEME_STORAGE_KEY = 'cyberglass_theme';

export const MainLayout = () => {
  const location = useLocation();
  const [dashboardData, setDashboardData] = useState(null);
  const [lastSynced, setLastSynced] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState('');
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [commandOpen, setCommandOpen] = useState(false);
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) || 'midnight';
    } catch {
      return 'midnight';
    }
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'aurora' ? 'midnight' : 'aurora'));
  }, []);

  const fetchSummary = useCallback(async () => {
    setSyncing(true);
    try {
      const res = await api.getDashboardSummary();
      setDashboardData(res.data);
      setLastSynced(new Date());
      setSyncError('');
    } catch (err) {
      setSyncError(err.response?.status === 401 ? 'Session authentication required.' : 'Live telemetry is temporarily unavailable.');
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    fetchSummary();
    const interval = setInterval(fetchSummary, 30000); // 30s background sync
    return () => clearInterval(interval);
  }, [fetchSummary]);

  // Global Ctrl+K / Cmd+K shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const alertCounts = {
    total_alerts: dashboardData?.total_alerts || 0,
    high_severity: dashboardData?.high_severity_alerts || 0,
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', position: 'relative', overflowX: 'hidden' }}>
      {/* Liquid Atmospheric Orbs + Tactical Grid */}
      <div className="liquid-ambient-container">
        <div className="liquid-ambient-orb-1" />
        <div className="liquid-ambient-orb-2" />
        <div className="liquid-ambient-orb-3" />
        <div className="liquid-grid-overlay" />
      </div>

      {/* Floating Desktop Sidebar */}
      <GlassSidebar alertCounts={alertCounts} />

      {/* Main Content Area */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          minWidth: 0,
          position: 'relative',
          zIndex: 10,
          paddingBottom: '80px', // spacing for mobile tab bar
        }}
      >
        <GlassNavbar
          onOpenCommand={() => setCommandOpen(true)}
          onRunDetection={fetchSummary}
          activeAlertCount={alertCounts.total_alerts}
          recentAlerts={dashboardData?.recent_alerts || []}
          lastSynced={lastSynced}
          theme={theme}
          onToggleTheme={toggleTheme}
          syncing={syncing}
          syncError={syncError}
          isOnline={isOnline}
        />

        <main
          key={location.pathname}
          className="page-transition"
          style={{ padding: '24px 18px', maxWidth: '1440px', width: '100%', margin: '0 auto' }}
        >
          <Outlet
            context={{
              dashboardData,
              refreshSummary: fetchSummary,
              theme,
              setTheme,
              toggleTheme,
              openCommandPalette: () => setCommandOpen(true),
              syncStatus: { syncing, syncError, lastSynced, isOnline },
            }}
          />
        </main>
      </div>

      {/* Floating Mobile Tab Bar */}
      <FloatingTabBar alertCounts={alertCounts} />

      {/* Global Command Palette (Ctrl+K / Cmd+K) */}
      <CommandPalette
        isOpen={commandOpen}
        onClose={() => setCommandOpen(false)}
        onRunDetection={fetchSummary}
        topSuspiciousIPs={dashboardData?.top_suspicious_ips || []}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    </div>
  );
};

export default MainLayout;
