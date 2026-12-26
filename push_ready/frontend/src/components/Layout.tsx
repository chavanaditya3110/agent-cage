import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { Moon, ShieldAlert, ShieldCheck, Sun } from 'lucide-react';
import { getHealth, listApprovals, USE_MOCKS } from '../api/client';
import type { EngineType } from '@shared/types';
import { ModePill } from './ui';

export interface AppContextValue {
  engine: EngineType;
  serverMode: 'local' | 'hosted' | 'offline';
  liveAvailable: boolean;
  pendingApprovals: number;
  refreshApprovals: () => void;
}

type Theme = 'light' | 'dark';

function getInitialTheme(): Theme {
  const saved = localStorage.getItem('agentcage_theme');
  if (saved === 'light' || saved === 'dark') return saved;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function Layout() {
  const [engine, setEngine] = useState<EngineType>('quick');
  const [serverMode, setServerMode] = useState<'local' | 'hosted' | 'offline'>('offline');
  const [liveAvailable, setLiveAvailable] = useState(false);
  const [pendingApprovals, setPendingApprovals] = useState(0);
  const [theme, setTheme] = useState<Theme>(getInitialTheme);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('agentcage_theme', theme);
  }, [theme]);

  const refreshApprovals = () => {
    listApprovals('pending')
      .then((res) => setPendingApprovals(res.items.length))
      .catch(() => setPendingApprovals(0));
  };

  useEffect(() => {
    let active = true;
    getHealth()
      .then((h) => {
        if (!active) return;
        setEngine('deep');
        setServerMode(h.mode);
        setLiveAvailable(h.live_available);
      })
      .catch(() => {
        if (!active) return;
        setEngine('quick');
        setServerMode('offline');
        setLiveAvailable(false);
      });

    refreshApprovals();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      {USE_MOCKS && (
        <div className="mock-banner" role="status">
          Mock data active (`VITE_USE_MOCKS=true`). Switch to `false` in `frontend/.env` to use the local backend.
        </div>
      )}

      {!USE_MOCKS && serverMode === 'offline' && (
        <div className="mock-banner" role="status">
          The local server isn&apos;t running. Showing quick scan.
        </div>
      )}

      <header className="topbar">
        <div className="container topbar-inner">
          <NavLink to="/" className="brand">
            <span className="brand-mark" aria-hidden="true">
              <ShieldCheck size={15} />
            </span>
            <span>AgentCage</span>
          </NavLink>

          <nav className="nav-links" aria-label="Main navigation">
            <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              Scan
            </NavLink>
            <NavLink to="/lab" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              Lab
            </NavLink>
            <NavLink to="/results" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              Results
            </NavLink>
            <NavLink to="/library" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              Library
            </NavLink>
          </nav>

          <div className="topbar-right">
            {pendingApprovals > 0 && (
              <NavLink to="/lab" className="pill pill-hold" style={{ textDecoration: 'none' }}>
                <ShieldAlert size={13} aria-hidden="true" />
                <span className="tabular">{pendingApprovals} pending</span>
              </NavLink>
            )}
            <ModePill engine={engine} mode={serverMode} />
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              style={{ padding: '6px 8px' }}
            >
              {theme === 'dark' ? <Sun size={15} aria-hidden="true" /> : <Moon size={15} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>

      <main className="container page-main">
        <Outlet
          context={
            {
              engine,
              serverMode,
              liveAvailable,
              pendingApprovals,
              refreshApprovals,
            } satisfies AppContextValue
          }
        />
      </main>
    </div>
  );
}
