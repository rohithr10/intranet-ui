import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  ChevronRight,
  Files,
  Grip,
  LayoutGrid,
  LogIn,
  MessageSquare,
  Moon,
  PanelLeftClose,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useOptions } from '../lib/options';
import { initialsOf } from '../lib/format';
import { ApplicationsSection } from './ApplicationsSection';
import { DocumentsSection } from './DocumentsSection';
import { NewsSection } from './NewsSection';
import { PeopleDialog } from './PeopleDialog';
import { Modal } from './Modal';
import { useTheme } from './useTheme';

type MenuName = 'News' | 'Applications' | 'Documents' | 'Search' | 'Directory';

const MENUS: [MenuName, typeof MessageSquare][] = [
  ['News', MessageSquare],
  ['Applications', Grip],
  ['Documents', Files],
  ['Search', Search],
  ['Directory', Building2],
];

function Mark() {
  return <img className="brand-logo" src="/logo.webp" alt="Urbaser Sumeet" />;
}

/**
 * The employee portal — the same layout, navigation and styling as before,
 * with every piece of content now coming from the API and every label that an
 * administrator can change coming from Application Options.
 */
export function PortalPage() {
  const options = useOptions();
  const { user, signOut } = useAuth();

  const [theme, setTheme] = useTheme(
    options.text('portal.default_theme', 'system') as 'light' | 'dark' | 'system',
  );
  const [active, setActive] = useState<MenuName>('News');
  const [collapsed, setCollapsed] = useState(false);
  const [peopleDialog, setPeopleDialog] = useState<string | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [appTab, setAppTab] = useState<string | null>(null);
  const [newsTotal, setNewsTotal] = useState<number | null>(null);

  const peopleSearchEnabled = options.boolean('portal.people_search_enabled', true);
  const quickAccessEnabled = options.boolean('portal.quick_access_enabled', true);
  const sidebarNote = options.json('portal.sidebar_note', {
    title: 'One world. Connected.',
    body: 'Your people, knowledge and tools. A little closer.',
    cta: 'Find your people',
  });

  const navigate = useCallback(
    (name: MenuName) => {
      if (name === 'Search' || name === 'Directory') {
        if (!peopleSearchEnabled) return;
        setPeopleDialog(name === 'Directory' ? 'People directory' : 'People search');
        return;
      }
      setActive(name);
      document.getElementById(name.toLowerCase())?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    [peopleSearchEnabled],
  );

  // Command/Ctrl + K opens people search, as before — unless an administrator
  // has switched the directory off.
  useEffect(() => {
    if (!peopleSearchEnabled) return;
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPeopleDialog('People search');
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [peopleSearchEnabled]);

  const today = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
    .format(new Date())
    .toUpperCase();

  return (
    <>
      <a className="skip-link" href="#news">
        Skip to content
      </a>

      <aside className={collapsed ? 'sidebar collapsed' : 'sidebar'}>
        <div className="sidebar-brand">
          <Mark />
          {!collapsed && (
            <span>
              {options.text('portal.brand_name', 'urbaser')}
              <span className="brand-plus"> {options.text('portal.brand_suffix', 'sumeet')}</span>
            </span>
          )}
        </div>

        <button
          className="menu-toggle"
          onClick={() => setCollapsed(!collapsed)}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Expand menu' : 'Collapse menu'}
        >
          <PanelLeftClose size={18} />
          {!collapsed && <span>Workspace</span>}
        </button>

        <nav aria-label="Main navigation">
          {MENUS.filter(([name]) => peopleSearchEnabled || (name !== 'Search' && name !== 'Directory')).map(
            ([name, Icon], index) => (
              <button
                key={name}
                className={active === name ? 'nav-item active' : 'nav-item'}
                onClick={() => navigate(name)}
                aria-label={name}
                aria-current={active === name ? 'page' : undefined}
                title={name}
              >
                <Icon size={19} strokeWidth={1.7} />
                {!collapsed && (
                  <>
                    <span>{name}</span>
                    {index === 0 && newsTotal !== null && (
                      <span className="nav-badge">{String(newsTotal).padStart(2, '0')}</span>
                    )}
                  </>
                )}
              </button>
            ),
          )}
        </nav>

        {!collapsed && (
          <div className="sidebar-note">
            <span className="note-icon">
              <Sparkles size={18} />
            </span>
            <strong>{sidebarNote.title}</strong>
            <p>{sidebarNote.body}</p>
            {peopleSearchEnabled && (
              <button onClick={() => navigate('Directory')}>
                {sidebarNote.cta} <ArrowUpRight size={15} />
              </button>
            )}
          </div>
        )}

        <div className="sidebar-bottom">
          <span className="avatar">{user ? initialsOf(user.name) : '≋'}</span>
          {!collapsed && (
            <div>
              <strong>{user ? user.name : 'Guest'}</strong>
              <small>
                <span className="status-dot" /> {user ? user.role.name : 'My workspace'}
              </small>
            </div>
          )}
        </div>
      </aside>

      <div className={collapsed ? 'shell compact' : 'shell'}>
        <header className="topbar">
          <div className="breadcrumb">
            Workspace <ChevronRight size={13} /> <span>Overview</span>
          </div>
          <div className="topbar-actions">
            <div className="theme-switch" role="group" aria-label="Color theme">
              <button aria-pressed={theme === 'light'} onClick={() => setTheme('light')}>
                <Sun size={17} />
                Light
              </button>
              <button aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}>
                <Moon size={17} />
                Dark
              </button>
            </div>

            <span className="workspace-status">
              <span className="status-dot" /> Local workspace
            </span>

            {peopleSearchEnabled && (
              <button aria-label="Find people" className="global-search" onClick={() => navigate('Search')}>
                <Search size={16} />
                <span>Find people</span>
                <span className="keycap">⌘ K</span>
              </button>
            )}

            {/* Signed-in staff get a way into the admin; everyone else gets a
                way in to sign in. Both reuse the existing topbar styling. */}
            {user ? (
              <div className="account-menu">
                <Link className="global-search" to="/admin">
                  <ShieldCheck size={16} />
                  <span>Admin</span>
                </Link>
                <button className="help-button" title="Sign out" aria-label="Sign out" onClick={() => void signOut()}>
                  ⏏
                </button>
              </div>
            ) : null /* (
              <Link className="global-search" to="/login">
                <LogIn size={16} />
                <span>Sign in</span>
              </Link>
            ) */}

            <button
              aria-label="Help"
              className="help-button"
              onClick={() => setHelpOpen(true)}
            >
              ?
            </button>
          </div>
        </header>

        <main>
          <div className="page-intro">
            <span>
              <span className="status-dot" /> YOUR CONNECTED WORKSPACE
            </span>
            <span>{today}</span>
          </div>

          <header className="hero">
            <div className="hero-copy">
              <div className="hero-tag">
                <span className="status-dot" /> {options.text('portal.hero_tagline', 'BETTER, TOGETHER')}
              </div>
              <h1>
                {options.text('portal.hero_title', 'A world of possibilities.')}
                <br />
                <span>{options.text('portal.hero_title_accent', 'One connected team.')}</span>
              </h1>
              <p>{options.text('portal.hero_subtitle', 'Everything you need to do your best work, right where you belong.')}</p>
              <button className="hero-cta" onClick={() => navigate('Applications')}>
                Explore your workspace <ArrowUpRight size={17} />
              </button>
            </div>

            <div className="orbital-art" aria-hidden="true">
              <div className="orbit orbit-one" />
              <div className="orbit orbit-two" />
              <div className="orbit orbit-three" />
              <div className="planet">
                <div className="planet-grid" />
              </div>
              <span className="orbital-label">
                <span className="status-dot" /> CONNECTED BY PURPOSE
              </span>
              <span className="orbit-node node-one" />
              <span className="orbit-node node-two" />
              <span className="orbit-cross">+</span>
            </div>
            <div className="hero-index">01 — THE WORKSPACE</div>
          </header>

          {quickAccessEnabled && (
            <div className="quick-access">
              <span className="quick-label">
                QUICK ACCESS <ArrowRight size={14} />
              </span>
              <button onClick={() => navigate('Documents')}>
                <Files size={17} /> Company documents <ArrowUpRight size={14} />
              </button>
              <button
                onClick={() => {
                  setAppTab('EMPLOYEE PORTAL');
                  navigate('Applications');
                }}
              >
                <LayoutGrid size={17} /> Employee portal <ArrowUpRight size={14} />
              </button>
              {peopleSearchEnabled && (
                <button onClick={() => navigate('Directory')}>
                  <Building2 size={17} /> People directory <ArrowUpRight size={14} />
                </button>
              )}
            </div>
          )}

          <NewsSection pageSize={options.number('portal.news_page_size', 4)} onTotalChange={setNewsTotal} />
          <ApplicationsSection activeTab={appTab} onTabChange={setAppTab} />
          <DocumentsSection />

          <footer>
            <div>
              <Mark /> {options.text('portal.footer_note', 'Connected by purpose. Powered by people.')}
            </div>
            <span>URBASER SUMEET © {new Date().getFullYear()}</span>
          </footer>
        </main>
      </div>

      {peopleDialog && <PeopleDialog title={peopleDialog} onClose={() => setPeopleDialog(null)} />}

      {helpOpen && (
        <Modal title="Welcome to Urbaser Sumeet" onClose={() => setHelpOpen(false)}>
          <p className="article-body">
            Your connected workspace for news, applications, shared knowledge and people. Use the left menu to
            explore, or search within each section to find what you need. Everything you see here is managed in
            the admin dashboard by your administrators.
          </p>
        </Modal>
      )}
    </>
  );
}
