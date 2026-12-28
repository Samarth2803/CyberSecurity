import axios from 'axios';

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
});

// Request interceptor to attach JWT token if stored
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('soc_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to notify app when a protected session expires (401)
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    const isAuthAttempt = url.includes('/auth/login') || url.includes('/auth/register');
    if (status === 401 && !isAuthAttempt) {
      localStorage.removeItem('soc_token');
      window.dispatchEvent(new Event('cyberglass:unauthorized'));
    }
    return Promise.reject(error);
  }
);

const triggerBlobDownload = async (endpoint, params, fallbackFilename) => {
  const response = await apiClient.get(endpoint, {
    params: { format: 'csv', ...params },
    responseType: 'blob',
  });
  const blobUrl = URL.createObjectURL(new Blob([response.data], { type: 'text/csv;charset=utf-8;' }));
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = fallbackFilename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(blobUrl);
};

export const api = {
  // Health
  checkHealth: () => apiClient.get('/'),

  // Auth
  login: (credentials) => apiClient.post('/auth/login', credentials),
  register: (userData) => apiClient.post('/auth/register', userData),
  getMe: () => apiClient.get('/auth/me'),

  // Dashboard
  getDashboardSummary: () => apiClient.get('/dashboard/summary'),
  getLoginActivity: () => apiClient.get('/dashboard/activity'),
  getThreatDistribution: () => apiClient.get('/dashboard/threat-distribution'),

  // Logs
  uploadLogFile: (file, autoDetect = true) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiClient.post(`/logs/upload?auto_detect=${autoDetect}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  getSecurityLogs: (params) => apiClient.get('/logs', { params }),
  getSecurityLogById: (id) => apiClient.get(`/logs/${id}`),
  getLogFiles: () => apiClient.get('/logs/files/list'),
  deleteLogFile: (fileId) => apiClient.delete(`/logs/files/${fileId}`),

  // Detection
  runDetection: (fileId = null) => {
    const url = fileId ? `/detection/run?file_id=${fileId}` : '/detection/run';
    return apiClient.post(url);
  },
  getDetectionOverview: () => apiClient.get('/detection/results'),

  // Alerts
  getAlerts: (params) => apiClient.get('/alerts', { params }),
  getAlertById: (id) => apiClient.get(`/alerts/${id}`),
  updateAlertStatus: (id, status) => apiClient.patch(`/alerts/${id}/status`, { status }),
  bulkUpdateAlertStatus: (alertIds, status) =>
    apiClient.post('/alerts/bulk-status', { alert_ids: alertIds, status }),
  addAlertNote: (id, note) => apiClient.post(`/alerts/${id}/notes`, { note }),

  // Reports
  getAlertsReport: (params) => apiClient.get('/reports/alerts', { params }),
  getEventsReport: (params) => apiClient.get('/reports/events', { params }),
  downloadAlertsCsv: (params = {}) =>
    triggerBlobDownload('/reports/alerts', params, 'security_alerts_report.csv'),
  downloadEventsCsv: (params = {}) =>
    triggerBlobDownload('/reports/events', params, 'security_events_report.csv'),

  // Settings & Audit Trail
  getConfig: () => apiClient.get('/settings/config'),
  updateConfig: (payload) => apiClient.post('/settings/config', payload),
  getSystemStatus: () => apiClient.get('/settings/status'),
  getAuditLogs: (params) => apiClient.get('/settings/audit', { params }),

  // Containment / IP Blocklist
  getBlockedIPs: () => apiClient.get('/blocklist'),
  blockIP: (ipAddress, reason = 'Quarantined by SOC analyst') =>
    apiClient.post('/blocklist', { ip_address: ipAddress, reason }),
  unblockIP: (ipAddress) =>
    apiClient.delete(`/blocklist/${encodeURIComponent(ipAddress)}`),

  // Live Detection & Streaming (SSE over Bearer-authenticated fetch)
  getLiveStatus: () => apiClient.get('/live/status'),
  ingestLiveEvents: (events) => apiClient.post('/live/ingest', { events }),
  startLiveSimulator: (mode = 'mixed', intervalSeconds = 1.0) =>
    apiClient.post('/live/simulator/start', { mode, interval_seconds: intervalSeconds }),
  stopLiveSimulator: () => apiClient.post('/live/simulator/stop'),
  openLiveStream: async (onEvent, signal) => {
    const token = localStorage.getItem('soc_token');
    const res = await fetch(`${API_BASE_URL}/live/stream`, {
      method: 'GET',
      headers: {
        Accept: 'text/event-stream',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      signal,
    });
    if (res.status === 401) {
      localStorage.removeItem('soc_token');
      window.dispatchEvent(new Event('cyberglass:unauthorized'));
      throw new Error('Unauthorized');
    }
    if (!res.ok || !res.body) {
      throw new Error(`Stream connection failed (${res.status})`);
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const chunks = buffer.split('\n\n');
      buffer = chunks.pop() || '';
      for (const chunk of chunks) {
        let eventName = 'message';
        let dataLines = [];
        for (const line of chunk.split('\n')) {
          if (line.startsWith('event:')) {
            eventName = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            dataLines.push(line.slice(5).trim());
          }
        }
        if (dataLines.length > 0) {
          try {
            onEvent(eventName, JSON.parse(dataLines.join('\n')));
          } catch {
            // Skip malformed SSE frame
          }
        }
      }
    }
  },
};

export default api;
