import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  FileText,
  Gauge,
  KeyRound,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  Newspaper,
  Sun,
  Users,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { initialsOf } from '../lib/format';
import { PERMISSIONS } from './permissions';

interface NavEntry {
  to: string;
  label: string;
  icon: typeof Gauge;
  /** Permission needed to see this item; several means "any of". */
  permission: string | string[] | null;
}

const NAV: NavEntry[] = [
  { to: '/admin', label: 'Overview', icon: Gauge, permission: PERMISSIONS.DASHBOARD_VIEW },
  { to: '/admin/services', label: 'Manage Applications', icon: LayoutGrid, permission: PERMISSIONS.SERVICES_VIEW },
  { to: '/admin/content', label: 'Manage Documents', icon: FileText, permission: PERMISSIONS.CONTENT_VIEW },
  { to: '/admin/news', label: 'Manage News', icon: Newspaper, permission: PERMISSIONS.NEWS_VIEW },
  { to: '/admin/users', label: 'User Master', icon: Users, permission: PERMISSIONS.USERS_VIEW },
  { to: '/admin/settings', label: 'Change Password', icon: KeyRound, permission: null },
];

/**
 * Admin chrome: sidebar, top bar and theme switch.
 *
 * Navigation is filtered by the signed-in user's permissions, so an Editor
 * never sees User Management — and if they navigate to it directly, the route
 * guard and then the API both refuse.
 */
export function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, signOut, can, canAny } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(
    () => (document.documentElement.dataset.theme as 'light' | 'dark') || 'dark',
  );

  function applyTheme(next: 'light' | 'dark') {
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('urbaser-theme', next);
    } catch {
      /* ignore */
    }
  }

  const visible = NAV.filter((entry) => {
    if (!entry.permission) return true;
    return Array.isArray(entry.permission) ? canAny(...entry.permission) : can(entry.permission);
  });

  return (
    <div className={menuOpen ? 'admin-shell menu-open' : 'admin-shell'}>
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <img className="brand-logo" src="/logo.webp" alt="Urbaser Sumeet" />
        </div>

        <nav aria-label="Admin navigation">
          {visible.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/admin'}
              className={({ isActive }) => (isActive ? 'nav-item active' : 'nav-item')}
              onClick={() => setMenuOpen(false)}
            >
              <Icon size={18} strokeWidth={1.7} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <Link className="admin-portal-link" to="/">
          Open the portal <ArrowUpRight size={14} />
        </Link>

        <div className="admin-user">
          <span className="avatar">{user ? initialsOf(user.name) : '?'}</span>
          <div>
            <strong>{user?.name}</strong>
            <small>{user?.role.name}</small>
          </div>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <button
            className="icon-button admin-menu-button"
            aria-label="Toggle navigation"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <Menu size={18} />
          </button>

          <span className="admin-topbar-title">Administration</span>

          <div className="admin-topbar-actions">
            <div className="theme-switch" role="group" aria-label="Color theme">
              <button aria-pressed={theme === 'light'} onClick={() => applyTheme('light')}>
                <Sun size={16} />
                Light
              </button>
              <button aria-pressed={theme === 'dark'} onClick={() => applyTheme('dark')}>
                <Moon size={16} />
                Dark
              </button>
            </div>
            <button
              className="ghost"
              onClick={async () => {
                await signOut();
                navigate('/login', { replace: true });
              }}
            >
              <LogOut size={15} /> Sign out
            </button>
          </div>
        </header>

        <main className="admin-content">{children}</main>
      </div>
    </div>
  );
}
