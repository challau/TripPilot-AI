import { ArrowRight, Eye, EyeOff, MapPin } from 'lucide-react';
import { useId, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/authState.js';
import { ErrorNotice } from './Feedback.jsx';
import { pendingPreview, importPreview, forgetPreview } from '../../services/guestPreview.js';

export default function AuthForm({ registering }) {
  const nameId = useId();
  const emailId = useId();
  const passwordId = useId();
  const { user, loading, authenticate } = useAuth();
  const location = useLocation();
  const [savedPath, setSavedPath] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [preview] = useState(pendingPreview);
  const [save, setSave] = useState(Boolean(preview));
  const [retry, setRetry] = useState(false);
  const from = location.state?.from;
  const target = typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/dashboard';

  if (savedPath || (user && !busy && !retry)) return <Navigate to={savedPath || target} replace />;

  async function finish() {
    setBusy(true);
    setError('');
    try {
      if (save) {
        if (pendingPreview()?.previewId !== preview.previewId) throw new Error('Your preview expired. Please create a new plan.');
        setSavedPath(await importPreview(preview));
      } else {
        forgetPreview();
        setSavedPath(target);
      }
    } catch (issue) {
      setRetry(true);
      setError(issue.message);
    } finally {
      setBusy(false);
    }
  }

  if (retry) return <section className="shell page stack">
    <h1>You're signed in</h1><p>We couldn't confirm that your trip was saved.</p>
    <ErrorNotice message={error} />
    <div className="button-row"><button className="button" disabled={busy} onClick={finish}>Retry save</button>
      <Link to="/dashboard" onClick={forgetPreview}>Go to my trips</Link></div>
  </section>;

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    const values = Object.fromEntries(new FormData(event.currentTarget));
    try {
      await authenticate(registering ? 'register' : 'login', values);
      await finish();
    } catch (issue) {
      setError(issue.message);
    } finally {
      setBusy(false);
    }
  }

  return <section className="shell auth-layout">
    <div className="auth-form-panel">
      <h1>{registering ? 'Create an account' : 'Welcome back'}</h1>
      <p>{registering ? 'Save your itineraries, budgets and travel chats in one place.' : 'Log in to pick up where you left off.'}</p>
      <form className="stack" onSubmit={submit}>
        {registering && <div><label htmlFor={nameId}>Full name</label><input id={nameId} name="name" autoComplete="name" minLength={2} maxLength={80} required placeholder="Your name" /></div>}
        <div><label htmlFor={emailId}>Email address</label><input id={emailId} name="email" type="email" autoComplete="email" autoCorrect="off" autoCapitalize="none" spellCheck={false} required maxLength={254} placeholder="you@example.com" /></div>
        <div>
          <label htmlFor={passwordId}>Password</label>
          <div className="password-field">
            <input name="password" id={passwordId} type={visible ? 'text' : 'password'} autoComplete={registering ? 'new-password' : 'current-password'} minLength={8} maxLength={72} required placeholder={registering ? 'At least 8 characters' : 'Your password'} />
            <button type="button" className="icon-button" aria-pressed={visible} aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}</button>
          </div>
        </div>
        {preview && <label className="preview-check"><input type="checkbox" checked={save} onChange={event => setSave(event.target.checked)} />
          Save my {preview.fields.destination} trip with this account and refresh travel details</label>}
        <ErrorNotice message={error} />
        <button type="submit" className="button" disabled={loading || busy}>{busy ? 'Please wait…' : registering ? 'Create account' : 'Log in'}<ArrowRight size={17} aria-hidden="true" /></button>
      </form>
      {!registering && <Link className="text-link" to="/forgot">Forgot password?</Link>}
      {registering && <p className="source-note">Read how we handle your data in our <Link className="inline-link" to="/privacy">privacy policy</Link>.</p>}
      <p className="auth-switch">{registering ? 'Already have an account?' : 'New to TripPilot?'} <Link to={registering ? '/login' : '/register'} state={location.state}>{registering ? 'Log in' : 'Create an account'}</Link></p>
    </div>
    <figure className="auth-image">
      <img src={registering ? '/images/places/switzerland.jpg' : '/images/italy.jpg'} alt="" />
      <figcaption><MapPin size={18} aria-hidden="true" />{registering ? 'Lauterbrunnen, Switzerland' : 'Cinque Terre, Italy'}</figcaption>
    </figure>
  </section>;
}
