import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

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

  // Direct CSV Export URLs
  getAlertsExportUrl: (params = {}) => {
    const query = new URLSearchParams({ format: 'csv', ...params }).toString();
    return `${API_BASE_URL}/reports/alerts?${query}`;
  },
  getEventsExportUrl: (params = {}) => {
    const query = new URLSearchParams({ format: 'csv', ...params }).toString();
    return `${API_BASE_URL}/reports/events?${query}`;
  },
};

export default api;
