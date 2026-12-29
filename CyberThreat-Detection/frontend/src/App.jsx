import React, { Component } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import MainLayout from './layouts/MainLayout';
import LoadingSpinner from './components/LoadingSpinner';

// Pages
import Login from './pages/Login';
import Overview from './pages/Overview';
import LiveMonitor from './pages/LiveMonitor';
import SecurityLogs from './pages/SecurityLogs';
import ThreatDetection from './pages/ThreatDetection';
import Alerts from './pages/Alerts';
import Investigations from './pages/Investigations';
import Reports from './pages/Reports';
import AuditLog from './pages/AuditLog';
import Settings from './pages/Settings';

class SystemErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('CYBERGLASS runtime failure:', error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '24px', background: 'var(--bg-core)' }}>
        <div className="glass-panel" style={{ maxWidth: '520px', padding: '32px', textAlign: 'center' }}>
          <h1 style={{ color: 'var(--text-main)', marginBottom: '10px' }}>SOC Console interrupted</h1>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '22px', lineHeight: 1.6 }}>
            The interface encountered an unexpected issue. Reload to restore the secure session.
          </p>
          <button
            type="button"
            className="glass-btn glass-btn-primary"
            onClick={() => window.location.reload()}
          >
            Reload SOC Console
          </button>
        </div>
      </div>
    );
  }
}

const ProtectedApp = () => {
  const { isAuthenticated, initializing } = useAuth();

  if (initializing) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <LoadingSpinner size={42} message="Verifying SOC session..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Login />;
  }

  return (
    <Routes>
      <Route path="/" element={<MainLayout />}>
        <Route index element={<Overview />} />
        <Route path="live" element={<LiveMonitor />} />
        <Route path="logs" element={<SecurityLogs />} />
        <Route path="detection" element={<ThreatDetection />} />
        <Route path="alerts" element={<Alerts />} />
        <Route path="investigations" element={<Investigations />} />
        <Route path="reports" element={<Reports />} />
        <Route path="audit" element={<AuditLog />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
};

function App() {
  return (
    <SystemErrorBoundary>
      <AuthProvider>
        <ToastProvider>
          <BrowserRouter>
            <ProtectedApp />
          </BrowserRouter>
        </ToastProvider>
      </AuthProvider>
    </SystemErrorBoundary>
  );
}

export default App;
