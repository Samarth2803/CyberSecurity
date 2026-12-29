import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);
const TOKEN_KEY = 'soc_token';

const readStoredToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};

const storeToken = (value) => {
  try {
    if (value) localStorage.setItem(TOKEN_KEY, value);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Authentication still works for the current page when storage is unavailable.
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(readStoredToken);
  const [initializing, setInitializing] = useState(true);
  const [loading, setLoading] = useState(false);
  const [sessionNotice, setSessionNotice] = useState('');

  const clearSession = useCallback((message = '') => {
    storeToken(null);
    setToken(null);
    setUser(null);
    setSessionNotice(message);
  }, []);

  // Verify any existing JWT session on initial load
  useEffect(() => {
    let active = true;
    const verifySession = async () => {
      const savedToken = readStoredToken();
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
    const onUnauthorized = () => {
      clearSession('Your SOC session expired. Please sign in again to continue.');
    };
    window.addEventListener('cyberglass:unauthorized', onUnauthorized);
    return () => window.removeEventListener('cyberglass:unauthorized', onUnauthorized);
  }, [clearSession]);

  const login = async (email, password) => {
    setLoading(true);
    setSessionNotice('');
    try {
      const res = await api.login({ email, password });
      if (res.data?.access_token) {
        storeToken(res.data.access_token);
        setToken(res.data.access_token);
        setUser(res.data.user || null);
      }
      return { success: true };
    } catch (err) {
      const status = err.response?.status;
      const message =
        err.response?.data?.detail ||
        (status === 401
          ? 'Invalid email or password.'
          : 'Unable to reach the SOC server. Check your connection and try again.');
      return {
        success: false,
        message,
      };
    } finally {
      setLoading(false);
    }
  };

  const register = async (name, email, password) => {
    setLoading(true);
    setSessionNotice('');
    try {
      await api.register({ name, email, password });
      // Automatically sign in after successful registration
      const loginRes = await api.login({ email, password });
      if (loginRes.data?.access_token) {
        storeToken(loginRes.data.access_token);
        setToken(loginRes.data.access_token);
        setUser(loginRes.data.user || null);
      }
      return { success: true };
    } catch (err) {
      const status = err.response?.status;
      const message =
        err.response?.data?.detail ||
        (status === 400
          ? 'Registration failed. Please review your details.'
          : 'Unable to reach the SOC server. Please try again.');
      return {
        success: false,
        message,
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
        sessionNotice,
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
