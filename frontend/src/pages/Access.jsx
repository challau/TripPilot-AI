import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import { ErrorNotice } from '../components/common/Feedback.jsx';

const copy = {
  forgot: ['Forgot your password?', 'Enter the email you used to sign up.', 'Send reset link', 'If your account exists, look for a reset link in your email. It expires in 20 minutes.'],
  reset: ['Choose a new password', 'Resetting your password signs you out on every device.', 'Reset password', 'Password updated. Sign in again with your new password.'],
  verify: ['Verify your email', 'Confirm this email address belongs to you.', 'Verify email', 'Your email is verified. You can close this tab or continue to your trips.'],
};

export default function Access({ mode }) {
  const [token] = useState(() => window.location.hash.slice(1));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [heading, intro, action, confirmation] = copy[mode];
  useEffect(() => {
    window.history.replaceState(window.history.state, '', window.location.pathname);
  }, []);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    if (mode !== 'forgot') fields.token = token;
    try {
      await api.post('/auth/' + mode, fields);
      setDone(true);
    } catch (issue) { setError(issue.message); }
    finally { setBusy(false); }
  }

  return <section className="shell page narrow-page">
    <div className="panel stack">
      <h1>{heading}</h1>
      {done ? <p role="status">{confirmation}</p> : mode !== 'forgot' && !/^[a-f0-9]{64}$/.test(token)
        ? <p>This link is incomplete. Open the latest link from your email.</p>
        : <form className="stack" onSubmit={submit}>
          <p>{intro}</p>
          {mode === 'forgot' && <label>Email address<input type="email" name="email" autoComplete="email" required /></label>}
          {mode === 'reset' && <label>New password<input type="password" name="password" minLength={8} maxLength={72} autoComplete="new-password" required /></label>}
          <ErrorNotice message={error} />
          <button className="button" disabled={busy}>{busy ? 'Please wait…' : action}</button>
        </form>}
      {mode === 'reset' && error && <Link className="inline-link" to="/forgot">Request another link</Link>}
      <a className="text-link" href={mode === 'verify' ? '/account' : '/login'}>{mode === 'verify' ? 'Go to account' : 'Back to login'}</a>
    </div>
  </section>;
}
