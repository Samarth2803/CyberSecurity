import React, { useState, useEffect } from 'react';
import { ShieldAlert, Mail, Lock, User, Eye, EyeOff, AlertCircle, ArrowRight, CheckCircle2 } from 'lucide-react';
import GlassCard from '../components/GlassCard';
import GlassButton from '../components/GlassButton';
import { useAuth } from '../context/AuthContext';

const REMEMBERED_EMAIL_KEY = 'cyberglass_remembered_email';

export const Login = () => {
  const { login, register, loading, sessionNotice } = useAuth();
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [name, setName] = useState('');
  const [email, setEmail] = useState(() => {
    try {
      return localStorage.getItem(REMEMBERED_EMAIL_KEY) || '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [rememberEmail, setRememberEmail] = useState(() => {
    try {
      return Boolean(localStorage.getItem(REMEMBERED_EMAIL_KEY));
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem('cyberglass_theme') || 'midnight';
      document.documentElement.dataset.theme = saved;
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      setErrorMsg('Please enter your email and password.');
      return;
    }

    if (mode === 'register') {
      if (name.trim().length < 2) {
        setErrorMsg('Name must be at least 2 characters.');
        return;
      }
      if (password.length < 6) {
        setErrorMsg('Password must be at least 6 characters.');
        return;
      }
      const res = await register(name.trim(), cleanEmail, password);
      if (!res.success) setErrorMsg(res.message);
    } else {
      try {
        if (rememberEmail) localStorage.setItem(REMEMBERED_EMAIL_KEY, cleanEmail);
        else localStorage.removeItem(REMEMBERED_EMAIL_KEY);
      } catch {
        // Continue without persistence when browser storage is unavailable.
      }
      const res = await login(cleanEmail, password);
      if (!res.success) setErrorMsg(res.message);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        padding: '24px',
        overflow: 'hidden',
      }}
    >
      {/* Ambient Liquid Background */}
      <div className="liquid-ambient-container">
        <div className="liquid-ambient-orb-1" />
        <div className="liquid-ambient-orb-2" />
        <div className="liquid-ambient-orb-3" />
        <div className="liquid-grid-overlay" />
      </div>

      <div className="page-transition" style={{ position: 'relative', zIndex: 10, width: '100%', maxWidth: '440px' }}>
        {/* Brand Header */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: '26px', textAlign: 'center' }}>
          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '18px',
              background: 'linear-gradient(135deg, var(--accent-primary) 0%, var(--accent-secondary) 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#080D1B',
              boxShadow: '0 0 32px var(--accent-primary-glow)',
              marginBottom: '14px',
            }}
          >
            <ShieldAlert size={30} strokeWidth={2.4} />
          </div>
          <h1 style={{ fontSize: '2rem', fontWeight: 800, letterSpacing: '-0.03em', color: 'var(--text-main)' }}>
            CYBER<span style={{ color: 'var(--accent-primary)' }}>GLASS</span>
          </h1>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Security Operations Center &amp; Threat Detection Platform
          </p>
        </div>

        <GlassCard solid style={{ padding: '28px', borderRadius: '24px' }}>
          {/* Mode Switch Tabs */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '6px',
              padding: '4px',
              borderRadius: '14px',
              background: 'rgba(255, 255, 255, 0.04)',
              border: '1px solid var(--glass-border)',
              marginBottom: '22px',
            }}
          >
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg('');
              }}
              style={{
                padding: '9px 12px',
                borderRadius: '10px',
                border: 'none',
                cursor: 'pointer',
                fontSize: '0.85rem',
                fontWeight: 600,
                background: mode === 'login' ? 'linear-gradient(135deg, rgba(105,200,255,0.22), rgba(167,139,250,0.2))' : 'transparent',
                color: mode === 'login' ? 'var(--text-main)' : 'var(--text-muted)',
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorMsg('');
              }}
              style={{
                padding: '9px 12px',
                borderRadius: '10px',
                border: 'none',
                cursor: 'pointer',
                fontSize: '0.85rem',
                fontWeight: 600,
                background: mode === 'register' ? 'linear-gradient(135deg, rgba(105,200,255,0.22), rgba(167,139,250,0.2))' : 'transparent',
                color: mode === 'register' ? 'var(--text-main)' : 'var(--text-muted)',
              }}
            >
              Create Account
            </button>
          </div>

          {errorMsg && (
            <div
              role="alert"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 12px',
                borderRadius: '12px',
                background: 'var(--threat-critical-bg)',
                border: '1px solid var(--threat-critical-border)',
                color: 'var(--threat-critical)',
                fontSize: '0.8rem',
                marginBottom: '16px',
              }}
            >
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>{errorMsg}</span>
            </div>
          )}

          {!errorMsg && sessionNotice && (
            <div
              role="status"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 12px',
                borderRadius: '12px',
                background: 'var(--threat-medium-bg)',
                border: '1px solid var(--threat-medium-border)',
                color: 'var(--threat-medium)',
                fontSize: '0.8rem',
                marginBottom: '16px',
              }}
            >
              <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
              <span>{sessionNotice}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            {mode === 'register' && (
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                  Full Name
                </label>
                <div style={{ position: 'relative' }}>
                  <User size={15} color="var(--text-muted)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Morgan"
                    disabled={loading}
                    required
                    className="glass-input"
                    style={{ width: '100%', paddingLeft: '36px' }}
                  />
                </div>
              </div>
            )}

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                Email Address
              </label>
              <div style={{ position: 'relative' }}>
                <Mail size={15} color="var(--text-muted)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="analyst@example.com"
                  autoComplete="email"
                  disabled={loading}
                  required
                  className="glass-input"
                  style={{ width: '100%', paddingLeft: '36px' }}
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                Password
              </label>
              <div style={{ position: 'relative' }}>
                <Lock size={15} color="var(--text-muted)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'Minimum 6 characters' : 'Enter password'}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  disabled={loading}
                  required
                  className="glass-input"
                  style={{ width: '100%', paddingLeft: '36px', paddingRight: '38px' }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  style={{
                    position: 'absolute',
                    right: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    display: 'flex',
                  }}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {mode === 'login' && (
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  width: 'fit-content',
                  fontSize: '0.78rem',
                  color: 'var(--text-secondary)',
                  cursor: loading ? 'wait' : 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={rememberEmail}
                  onChange={(e) => setRememberEmail(e.target.checked)}
                  disabled={loading}
                  style={{ accentColor: 'var(--accent-primary)' }}
                />
                Remember email on this device
              </label>
            )}

            <GlassButton
              variant="primary"
              type="submit"
              loading={loading}
              disabled={loading}
              icon={ArrowRight}
              style={{ width: '100%', marginTop: '6px', padding: '12px' }}
            >
              {mode === 'login' ? 'Sign In to SOC Console' : 'Create Analyst Account'}
            </GlassButton>
          </form>

          <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textAlign: 'center', marginTop: '16px', lineHeight: 1.45 }}>
            {mode === 'register'
              ? 'The first registered account is assigned the admin role; subsequent sign-ups receive the analyst role.'
              : 'Protected by HS256 JWT authentication and bcrypt password hashing.'}
          </p>
        </GlassCard>
      </div>
    </div>
  );
};

export default Login;
