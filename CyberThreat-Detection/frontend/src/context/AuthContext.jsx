import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem('soc_token'));
  const [initializing, setInitializing] = useState(true);
  const [loading, setLoading] = useState(false);

  const clearSession = useCallback(() => {
    localStorage.removeItem('soc_token');
    setToken(null);
    setUser(null);
  }, []);

  // Verify any existing JWT session on initial load
  useEffect(() => {
    let active = true;
    const verifySession = async () => {
      const savedToken = localStorage.getItem('soc_token');
      if (!savedToken) {
        if (active) setInitializing(false);
        return;
      }
      try {
        const res = await api.getMe();
        if (active && res.data) {
          setUser(res.data);
          setToken(savedToken);
        }
      } catch {
        if (active) clearSession();
      } finally {
        if (active) setInitializing(false);
      }
    };
    verifySession();
    return () => {
      active = false;
    };
  }, [clearSession]);

  // Listen for global 401 expiry events dispatched by Axios interceptor
  useEffect(() => {
    const onUnauthorized = () => clearSession();
    window.addEventListener('cyberglass:unauthorized', onUnauthorized);
    return () => window.removeEventListener('cyberglass:unauthorized', onUnauthorized);
  }, [clearSession]);

  const login = async (email, password) => {
    setLoading(true);
    try {
      const res = await api.login({ email, password });
      if (res.data?.access_token) {
        localStorage.setItem('soc_token', res.data.access_token);
        setToken(res.data.access_token);
        setUser(res.data.user || null);
      }
      return { success: true };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.detail || 'Invalid email or password.',
      };
    } finally {
      setLoading(false);
    }
  };

  const register = async (name, email, password) => {
    setLoading(true);
    try {
      await api.register({ name, email, password });
      // Automatically sign in after successful registration
      const loginRes = await api.login({ email, password });
      if (loginRes.data?.access_token) {
        localStorage.setItem('soc_token', loginRes.data.access_token);
        setToken(loginRes.data.access_token);
        setUser(loginRes.data.user || null);
      }
      return { success: true };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.detail || 'Registration failed. Please check your details.',
      };
    } finally {
      setLoading(false);
    }
  };

  const logout = useCallback(() => {
    clearSession();
  }, [clearSession]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        initializing,
        isAuthenticated: Boolean(token && user),
        login,
        register,
        logout,
        loading,
      }}
    >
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
