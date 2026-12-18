import { useEffect, useState } from 'react';
import { BookOpen, CircleUserRound, MapPinned, Menu, MessageCircle, Moon, Plane, PlusCircle, Sun, X } from 'lucide-react';
import TravelCompanion from '../chat/TravelCompanion.jsx';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/authState.js';

const STORAGE_KEY = 'color-scheme';
const DARK_QUERY = '(prefers-color-scheme: dark)';

const pageTitles = [
  [/^\/(account|forgot|reset|verify)$/, 'Account | TripPilot AI'],
  [/^\/privacy$/, 'Privacy | TripPilot AI'],
  [/^\/$/, 'TripPilot AI | Your personal travel planner'],
  [/^\/explore\/[^/]+$/, 'Destination guide | TripPilot AI'],
  [/^\/explore$/, 'Explore destinations | TripPilot AI'],
  [/^\/credits$/, 'Photo credits | TripPilot AI'],
  [/^\/research$/, 'Maps & budget | TripPilot AI'],
  [/^\/login$/, 'Log in | TripPilot AI'],
  [/^\/register$/, 'Create account | TripPilot AI'],
  [/^\/dashboard$/, 'My trips | TripPilot AI'],
  [/^\/plan$/, 'Plan a trip | TripPilot AI'],
  [/^\/trips\/[^/]+\/edit$/, 'Edit trip | TripPilot AI'],
  [/^\/trips\/[^/]+$/, 'Trip itinerary | TripPilot AI'],
  [/^\/assistant$/, 'Travel assistant | TripPilot AI'],
];

function readStoredScheme() {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

function writeStoredScheme(value) {
  try {
    if (value) localStorage.setItem(STORAGE_KEY, value);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors when site data is blocked.
  }
}

function syncSchemeMeta(value) {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) meta.content = value ?? 'light dark';
}

function ThemeToggle() {
  const [stored, setStored] = useState(readStoredScheme);
  const [systemDark, setSystemDark] = useState(() => window.matchMedia(DARK_QUERY).matches);
  const isDark = stored ? stored === 'dark' : systemDark;

  useEffect(() => {
    syncSchemeMeta(stored);
  }, [stored]);

  useEffect(() => {
    const media = window.matchMedia(DARK_QUERY);
    const onMediaChange = (event) => setSystemDark(event.matches);
    const onStorage = (event) => {
      if (event.key === STORAGE_KEY) {
        setStored(readStoredScheme());
      }
    };
    media.addEventListener('change', onMediaChange);
    window.addEventListener('storage', onStorage);
    return () => {
      media.removeEventListener('change', onMediaChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  function toggle() {
    const systemScheme = systemDark ? 'dark' : 'light';
    const target = isDark ? 'light' : 'dark';
    const nextStored = target === systemScheme ? null : target;
    writeStoredScheme(nextStored);
    syncSchemeMeta(nextStored);
    setStored(nextStored);
  }

  return <button type="button" className="icon-button theme-toggle" aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'} onClick={toggle}>
    {isDark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
  </button>;
}

export function Logo() {
  return <Link className="wordmark" to="/" aria-label="TripPilot AI home">
    <span className="brand-icon"><Plane size={25} strokeWidth={2.2} aria-hidden="true" /></span>
    <span>TripPilot<span className="wordmark-ai"> AI</span></span>
  </Link>;
}

export default function SiteLayout() {
  const { user, logout, unavailable } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const hide = () => setOpen(false);

  useEffect(() => {
    const match = pageTitles.find(([pattern]) => pattern.test(location.pathname));
    document.title = match ? match[1] : 'TripPilot AI | Your personal travel planner';
    if (!location.hash) window.scrollTo(0, 0);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  async function signOut() {
    setLogoutError('');
    try {
      await logout();
    } catch (error) {
      setLogoutError(error.message);
    }
  }

  return <>
    <a className="skip-link" href="#main-content">Skip to content</a>
    <header className={'site-header' + (location.pathname === '/' && !unavailable ? ' over-photo' : '')}>
      <div className="shell navigation">
        <Logo />
        <div id="site-menu" className={'nav-links' + (open ? ' open' : '')}>
          <nav aria-label="Main navigation">
            <NavLink to="/" onClick={hide}>Home</NavLink>
            <NavLink to="/explore" onClick={hide}>Places</NavLink>
            <NavLink to="/research" onClick={hide}>Maps &amp; budget</NavLink>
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
        <div className="header-tools">
          <ThemeToggle />
          <button className="menu-toggle icon-button" type="button" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="site-menu" onClick={() => setOpen(!open)}>
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      {logoutError && <p role="alert" className="shell notice error">{logoutError}</p>}
    </header>
    <main id="main-content" onClick={open ? hide : undefined}>
      {unavailable && <p className="service-status" role="status">Guest planning is available. Sign-in and saving are temporarily offline.</p>}
      <Outlet />
    </main>
    <footer className="site-footer">
      <div className="shell footer-content">
        <Logo />
        <nav aria-label="Footer navigation">
          <Link to="/explore">Places</Link>
          <Link to="/research">Maps &amp; budget</Link>
          <Link to="/plan">Plan a trip</Link>
          <Link to="/assistant">Travel assistant</Link>
          {location.pathname !== '/assistant' && <button type="button" className="text-link" onClick={() => window.dispatchEvent(new Event('trippilot:open-assistant'))}>Show AI helper</button>}
          <Link to="/privacy">Privacy</Link>
          {user && <Link to="/account">Account</Link>}
          <Link to="/credits">Photo credits</Link>
        </nav>
        <small>© {new Date().getFullYear()} TripPilot AI</small>
      </div>
    </footer>
    <nav className="mobile-tabs" aria-label="Quick navigation" onClick={hide}>
      <NavLink to="/explore"><MapPinned size={21} />Places</NavLink>
      <NavLink to="/plan"><PlusCircle size={21} />Plan</NavLink>
      <NavLink to="/research"><BookOpen size={21} />Budget</NavLink>
      <NavLink to="/assistant"><MessageCircle size={21} />Assistant</NavLink>
      <NavLink to={user ? '/dashboard' : '/login'}><CircleUserRound size={21} />{user ? 'My trips' : 'Log in'}</NavLink>
    </nav>
    <TravelCompanion />
  </>;
}
