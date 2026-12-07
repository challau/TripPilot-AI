import { useState } from 'react';
import { Compass, Menu, X } from 'lucide-react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/authState.js';

export function Logo() {
  return <Link className="wordmark" to="/" aria-label="TripPilot AI home">
    <span className="brand-icon"><Compass size={24} strokeWidth={1.8} aria-hidden="true" /></span>
    <span>TripPilot<span className="wordmark-ai"> AI</span></span>
  </Link>;
}

export default function SiteLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const hide = () => setOpen(false);

  async function signOut() {
    setLogoutError('');
    try {
      await logout();
      hide();
      navigate('/');
    } catch (error) {
      setLogoutError(error.message);
    }
  }

  return <>
    <a className="skip-link" href="#main-content">Skip to content</a>
    <header className="site-header">
      <div className="shell navigation">
        <Logo />
        <button className="menu-toggle icon-button" type="button" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="site-menu" onClick={() => setOpen(!open)}>
          {open ? <X /> : <Menu />}
        </button>
        <div id="site-menu" className={'nav-links' + (open ? ' open' : '')}>
          <nav aria-label="Main navigation">
            <NavLink to="/explore" onClick={hide}>Explore</NavLink>
            <NavLink to="/plan" onClick={hide}>Plan a trip</NavLink>
            <NavLink to="/assistant" onClick={hide}>Travel assistant</NavLink>
          </nav>
          <div className="account-actions">
            {user ? <>
              <NavLink className="button small" to="/dashboard" onClick={hide}>My trips</NavLink>
              <button type="button" className="text-link" onClick={signOut}>Sign out</button>
            </> : <>
              <NavLink className="text-link" to="/login" onClick={hide}>Log in</NavLink>
              <Link className="button small" to="/register" onClick={hide}>Create account</Link>
            </>}
          </div>
        </div>
      </div>
      {logoutError && <p role="alert" className="shell notice error">{logoutError}</p>}
    </header>
    <main id="main-content"><Outlet /></main>
    <footer className="site-footer">
      <div className="shell footer-content">
        <div><Logo /><p>Thoughtful plans for places worth going.</p></div>
        <nav aria-label="Footer navigation">
          <Link to="/explore">Explore</Link>
          <Link to="/plan">Plan a trip</Link>
          <Link to="/assistant">Travel assistant</Link>
        </nav>
        <small>© {new Date().getFullYear()} TripPilot AI</small>
      </div>
    </footer>
  </>;
}
