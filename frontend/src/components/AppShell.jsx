import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from './Toast';

const ROLE_HOME = {
  Donor: '/donor',
  NGO: '/ngo',
  Admin: '/admin',
  WarehouseOperator: '/warehouse',
};

const ROLE_LABEL = {
  Donor: 'Donor',
  NGO: 'NGO',
  Admin: 'Admin',
  WarehouseOperator: 'Warehouse operator',
};

export default function AppShell() {
  const { role, demoSession, localMockMode, startDemoSession, signOut } = useAuth();
  const roleOptions = Object.entries(ROLE_LABEL)
    .filter(([value]) => value !== 'WarehouseOperator' || localMockMode);
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem('ws-theme') === 'dark';
    } catch {
      return false;
    }
  });
  const reducedMotion = useReducedMotion();
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : '');
    try {
      localStorage.setItem('ws-theme', dark ? 'dark' : 'light');
    } catch {
      return;
    }
  }, [dark]);

  const handleSignOut = async () => {
    try {
      await signOut();
      navigate('/login', { replace: true });
    } catch {
      toast('Sign out failed. Please try again.', 'error');
    }
  };

  const handleDemoRole = async event => {
    const nextRole = event.target.value;
    try {
      await startDemoSession(nextRole);
      navigate(ROLE_HOME[nextRole], { replace: true });
    } catch (error) {
      toast(error.message || 'Demo role could not be changed.', 'error');
    }
  };

  return (
    <div className="ws-app-shell">
      <header className="ws-topbar">
        <Link className="ws-brand" to={ROLE_HOME[role] ?? '/'} aria-label="Warm Share home">
          <span className="ws-brand__mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" fill="none">
              <path d="M5 10.5 16 5l11 5.5v13L16 29 5 23.5v-13Z" />
              <path d="M5.5 11 16 16l10.5-5M16 16v12M10 8l11 5.5" />
              <path d="M11 20c1.7-2 3.4-2 5 0 1.7-2 3.4-2 5 0" />
            </svg>
          </span>
          <span>Warm Share</span>
        </Link>

        <div className="ws-topbar__actions">
          {demoSession?.demo && (
            <label className="ws-mock-switch">
              <span className="ws-sr-only">Demo role</span>
              <select value={role} onChange={handleDemoRole} aria-label="Switch demo role">
                {roleOptions.map(([value, label]) => (
                  <option value={value} key={value}>{label}</option>
                ))}
              </select>
            </label>
          )}
          <span className="ws-role-chip">{ROLE_LABEL[role] ?? role}</span>
          <button
            type="button"
            className="ws-icon-button"
            onClick={() => setDark(value => !value)}
            aria-label={`Switch to ${dark ? 'light' : 'dark'} theme`}
          >
            {dark ? '☼' : '◐'}
          </button>
          <button type="button" className="ws-button ws-button--quiet" onClick={handleSignOut}>
            Sign out
          </button>
        </div>
      </header>

      <main className="ws-main">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={location.pathname}
            className="ws-page-transition"
            initial={reducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: -5 }}
            transition={{ duration: reducedMotion ? 0 : 0.22 }}
          >
            <Outlet />
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
