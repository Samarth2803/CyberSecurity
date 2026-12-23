import React, { useState, useEffect } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import GlassSidebar from '../components/GlassSidebar';
import GlassNavbar from '../components/GlassNavbar';
import FloatingTabBar from '../components/FloatingTabBar';
import api from '../services/api';

export const MainLayout = () => {
  const [dashboardData, setDashboardData] = useState(null);
  const [globalSearch, setGlobalSearch] = useState('');
  const navigate = useNavigate();

  const fetchSummary = async () => {
    try {
      const res = await api.getDashboardSummary();
      setDashboardData(res.data);
    } catch (err) {
      // Backend not yet populated or offline
    }
  };

  useEffect(() => {
    fetchSummary();
    const interval = setInterval(fetchSummary, 30000); // 30s background sync
    return () => clearInterval(interval);
  }, []);

  const handleRunDetection = () => {
    fetchSummary();
  };

  const handleGlobalSearch = (query) => {
    setGlobalSearch(query);
  };

  const alertCounts = {
    total_alerts: dashboardData?.total_alerts || 0,
    high_severity: dashboardData?.high_severity_alerts || 0,
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', position: 'relative', overflowX: 'hidden' }}>
      {/* Liquid Atmospheric Orbs */}
      <div className="liquid-ambient-container">
        <div className="liquid-ambient-orb-1" />
        <div className="liquid-ambient-orb-2" />
        <div className="liquid-ambient-orb-3" />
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
          onGlobalSearch={handleGlobalSearch}
          onRunDetection={handleRunDetection}
          activeAlertCount={alertCounts.total_alerts}
        />

        <main style={{ padding: '24px 18px', maxWidth: '1440px', width: '100%', margin: '0 auto' }}>
          <Outlet context={{ dashboardData, refreshSummary: fetchSummary, globalSearch }} />
        </main>
      </div>

      {/* Floating Mobile Tab Bar */}
      <FloatingTabBar alertCounts={alertCounts} />
    </div>
  );
};

export default MainLayout;
