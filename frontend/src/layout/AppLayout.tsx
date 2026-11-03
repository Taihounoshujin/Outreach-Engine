import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';

export function AppLayout() {
  const { user, logout } = useAuth();

  const navClass = ({ isActive }: { isActive: boolean }) => (isActive ? 'nav-link active' : 'nav-link');

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-left">
          <span className="brand">Outreach Engine</span>
          <nav className="nav">
            <NavLink to="/campaigns" className={navClass}>
              Campaigns
            </NavLink>
            <NavLink to="/leads" className={navClass}>
              Leads
            </NavLink>
          </nav>
        </div>
        <div className="topbar-user">
          <span>{user?.displayName ?? user?.email}</span>
          <button className="secondary" onClick={logout}>
            Sign out
          </button>
        </div>
      </header>
      <main className="page">
        <Outlet />
      </main>
    </div>
  );
}
