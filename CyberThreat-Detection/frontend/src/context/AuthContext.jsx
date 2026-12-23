import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState({
    id: 1,
    name: 'SOC Lead Analyst',
    email: 'analyst@soc.local',
    role: 'Senior Cyber Defense Specialist'
  });
  const [token, setToken] = useState(localStorage.getItem('soc_token'));
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Attempt auto-login with default analyst credentials if no token exists yet
    if (!token) {
      api.login({ email: 'analyst@soc.local', password: 'Analyst@2026' })
        .then((res) => {
          if (res.data?.access_token) {
            localStorage.setItem('soc_token', res.data.access_token);
            setToken(res.data.access_token);
            if (res.data.user) {
              setUser(res.data.user);
            }
          }
        })
        .catch(() => {
          // If login fails or backend starts fresh, keep default mock profile for display
        });
    } else {
      // Check current profile
      api.getMe()
        .then((res) => {
          if (res.data) setUser(res.data);
        })
        .catch(() => {
          // Keep current state
        });
    }
  }, [token]);

  const login = async (email, password) => {
    setLoading(true);
    try {
      const res = await api.login({ email, password });
      if (res.data?.access_token) {
        localStorage.setItem('soc_token', res.data.access_token);
        setToken(res.data.access_token);
        if (res.data.user) setUser(res.data.user);
      }
      return { success: true };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.detail || 'Failed to authenticate with SOC backend'
      };
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem('soc_token');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, isAuthenticated: !!token || !!user, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
