import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useState, useRef, useEffect } from 'react';

// Inline SVG icons — no external dependency
const Icons = {
  dashboard: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/>
      <rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>
    </svg>
  ),
  marketplace: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/>
      <line x1="3" y1="6" x2="21" y2="6"/>
      <path d="M16 10a4 4 0 01-8 0"/>
    </svg>
  ),
  allocation: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
    </svg>
  ),
  deliveries: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="1" y="3" width="15" height="13"/>
      <polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/>
      <circle cx="5.5" cy="18.5" r="2.5"/>
      <circle cx="18.5" cy="18.5" r="2.5"/>
    </svg>
  ),
  map: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/>
      <line x1="8" y1="2" x2="8" y2="18"/>
      <line x1="16" y1="6" x2="16" y2="22"/>
    </svg>
  ),
  sun: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="5"/>
      <line x1="12" y1="1" x2="12" y2="3"/>
      <line x1="12" y1="21" x2="12" y2="23"/>
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/>
      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
      <line x1="1" y1="12" x2="3" y2="12"/>
      <line x1="21" y1="12" x2="23" y2="12"/>
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/>
      <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
    </svg>
  ),
  moon: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/>
    </svg>
  ),
  menu: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="3" y1="12" x2="21" y2="12"/>
      <line x1="3" y1="6" x2="21" y2="6"/>
      <line x1="3" y1="18" x2="21" y2="18"/>
    </svg>
  ),
};

const ChevronIcon = ({ open }) => (
  <svg
    width="14" height="14" viewBox="0 0 24 24"
    fill="none" stroke="currentColor" strokeWidth="2.5"
    style={{ transition: 'transform 0.2s ease', transform: open ? 'rotate(180deg)' : 'rotate(0deg)', flexShrink: 0 }}
  >
    <polyline points="6 9 12 15 18 9" />
  </svg>
);

const ROLES = [
  {
    value: 'donor',
    label: 'Donor',
    color: '#f59e0b',
    bg: 'rgba(245,158,11,0.12)',
    icon: '🤲',
    desc: 'Pledge and track donations',
  },
  {
    value: 'ngo',
    label: 'NGO',
    color: '#3b82f6',
    bg: 'rgba(59,130,246,0.12)',
    icon: '🏥',
    desc: 'Request resources, view allocations',
  },
  {
    value: 'admin',
    label: 'Admin',
    color: '#10b981',
    bg: 'rgba(16,185,129,0.12)',
    icon: '⚙️',
    desc: 'Manage the full platform',
  },
];

const ROLE_COLORS = { donor: '#f59e0b', ngo: '#3b82f6', admin: '#10b981' };

const NAV_ITEMS = [
  { path: '/',           label: 'Dashboard',  icon: 'dashboard',   roles: ['donor', 'ngo', 'admin'] },
  { path: '/marketplace',label: 'Marketplace',icon: 'marketplace', roles: ['donor', 'ngo', 'admin'] },
  { path: '/allocation', label: 'Allocation', icon: 'allocation',  roles: ['ngo', 'admin'] },
  { path: '/deliveries', label: 'Deliveries', icon: 'deliveries',  roles: ['donor', 'ngo', 'admin'] },
  { path: '/map',        label: 'Relief Map', icon: 'map',         roles: ['donor', 'ngo', 'admin'] },
];

export default function Layout() {
  const { role, setRole } = useAuth();
  const [dark, setDark] = useState(false);
  const [open, setOpen] = useState(false);
  const [roleOpen, setRoleOpen] = useState(false);
  const roleRef = useRef(null);

  // Close role dropdown on outside click
  useEffect(() => {
    const handler = (e) => {
      if (roleRef.current && !roleRef.current.contains(e.target)) {
        setRoleOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const toggleDark = () => {
    setDark(d => {
      document.documentElement.setAttribute('data-theme', d ? '' : 'dark');
      return !d;
    });
  };

  const currentRole = ROLES.find(r => r.value === role);
  const items = NAV_ITEMS.filter(n => n.roles.includes(role));

  return (
    <div className={`shell ${open ? 'shell--open' : ''}`}>
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar__logo">
          <span className="sidebar__logo-icon">❄️</span>
          <span className="sidebar__logo-text">Warm Share</span>
        </div>

        {/* Custom role switcher */}
        <div className="role-switcher" ref={roleRef}>
          <button
            className={`role-trigger ${roleOpen ? 'role-trigger--open' : ''}`}
            onClick={() => setRoleOpen(o => !o)}
            style={{ '--role-color': currentRole.color, '--role-bg': currentRole.bg }}
          >
            <span className="role-trigger__icon">{currentRole.icon}</span>
            <div className="role-trigger__text">
              <span className="role-trigger__label">Viewing as</span>
              <span className="role-trigger__name">{currentRole.label}</span>
            </div>
            <ChevronIcon open={roleOpen} />
          </button>

          {roleOpen && (
            <div className="role-dropdown">
              <div className="role-dropdown__header">Switch role</div>
              {ROLES.map(r => (
                <button
                  key={r.value}
                  className={`role-option ${role === r.value ? 'role-option--active' : ''}`}
                  style={{ '--role-color': r.color, '--role-bg': r.bg }}
                  onClick={() => { setRole(r.value); setRoleOpen(false); setOpen(false); }}
                >
                  <span className="role-option__icon">{r.icon}</span>
                  <div className="role-option__text">
                    <span className="role-option__name">{r.label}</span>
                    <span className="role-option__desc">{r.desc}</span>
                  </div>
                  {role === r.value && (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" style={{ flexShrink: 0, color: r.color }}>
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        <nav className="sidebar__nav">
          {items.map(item => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) =>
                `sidebar__link ${isActive ? 'sidebar__link--active' : ''}`
              }
              onClick={() => setOpen(false)}
            >
              <span className="sidebar__link-icon">{Icons[item.icon]}</span>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <button
          className="sidebar__theme-btn"
          onClick={toggleDark}
          title="Toggle theme"
        >
          {dark ? Icons.sun : Icons.moon}
          <span>{dark ? 'Light mode' : 'Dark mode'}</span>
        </button>
      </aside>

      {/* Overlay for mobile */}
      {open && <div className="sidebar-overlay" onClick={() => setOpen(false)} />}

      {/* Main */}
      <div className="shell__main">
        <header className="topbar">
          <button
            className="topbar__menu-btn"
            onClick={() => setOpen(o => !o)}
          >
            {Icons.menu}
          </button>
          <div className="topbar__breadcrumb" />
        </header>
        <main className="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
