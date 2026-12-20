import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Layout() {
  const { user, logout } = useAuth();

  return (
    <>
      <header className="topbar">
        <div className="container topbar-inner">
          <NavLink to="/" className="brand">JobTrack</NavLink>
          {user && (
            <nav className="nav">
              <NavLink to="/" end>Dashboard</NavLink>
              <NavLink to="/applications">Applications</NavLink>
              <NavLink to="/applications/new" className="btn btn-primary btn-sm">+ Add</NavLink>
              <span className="nav-user" title={user.email}>{user.name}</span>
              <button type="button" className="btn btn-ghost btn-sm" onClick={logout}>
                Log out
              </button>
            </nav>
          )}
        </div>
      </header>
      <main className="container main">
        <Outlet />
      </main>
    </>
  );
}
