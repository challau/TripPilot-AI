import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { useAuth } from '../context/authState.js';
import { ErrorNotice } from '../components/common/Feedback.jsx';
import { api } from '../services/api.js';
import { forgetPreview } from '../services/guestPreview.js';

const options = ['Vegetarian', 'Vegan', 'Halal', 'Step-free access', 'Quiet evenings', 'Public transport', 'Low cost', 'Museums', 'Nature', 'Food', 'Beaches'];

export default function Account() {
  const { user, updateProfile } = useAuth();
  const [prefs, setPrefs] = useState(user.preferences);
  const [pending, setPending] = useState('');
  const [notice, setNotice] = useState({});
  async function perform(key, task, message) {
    setNotice({});
    setPending(key);
    try {
      await task();
      setNotice({ key, message });
    } catch (error) { setNotice({ key, error: error.message }); }
    finally { setPending(''); }
  }
  function feedback(key) {
    if (key !== notice.key) return null;
    return notice.error ? <ErrorNotice message={notice.error} /> : <p className="notice" role="status">{notice.message}</p>;
  }
  function remove(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    perform('delete', async () => {
      await api.delete('/auth/account', { data });
      forgetPreview();
      window.location.replace('/');
    });
  }
  return <section className="shell page narrow-page stack">
    <Link to="/dashboard" className="text-link back">← My trips</Link>
    <h1>My account</h1>
    <article className="panel stack">
      <h2>{user.name}</h2><p>{user.email} · {user.emailVerified ? 'Verified' : 'Unverified'}</p>
      {!user.emailVerified && <button type="button" disabled={!!pending} className="button secondary"
        onClick={() => perform('verify', () => api.post('/auth/verification'), 'Check your inbox for a verification link. It expires in one hour.')}>Send verification email</button>}
      {feedback('verify')}
      <Link className="inline-link" to="/forgot">Reset my password</Link>
    </article>
    <article className="panel stack">
      <h2>Travel preferences</h2>
      <p>Choose what TripPilot can remember for new plans and travel chats. Only saved choices are reused. Existing trips keep their own notes.</p>
      <div className="chips">{options.map(item => <button type="button" key={item} className="chip" aria-pressed={prefs.includes(item)}
        disabled={!!pending} onClick={() => {
          setNotice({});
          setPrefs(prefs.includes(item) ? prefs.filter(p => p !== item) : [...prefs, item]);
        }}>{prefs.includes(item) && <Check size={15} />}{item}</button>)}</div>
      <div className="button-row">
        <button className="button" disabled={!!pending} onClick={() => perform('prefs', () => updateProfile({ preferences: prefs }), 'Travel preferences saved.')}>Save preferences</button>
        <button type="button" className="text-link" disabled={!!pending} onClick={() => perform('prefs', async () => {
          await updateProfile({ preferences: [] });
          setPrefs([]);
        }, 'Saved preferences cleared.')}>Forget all</button>
      </div>
      {feedback('prefs')}
    </article>
    <Link to="/privacy" className="text-link">Privacy and data use</Link>
    <details className="panel"><summary className="delete-link">Delete my account</summary>
      <form className="stack" onSubmit={remove}>
        <p>This permanently removes your account, trips, itineraries, expenses, chats and preferences from the app. You cannot undo this.</p>
        <label>Current password<input type="password" autoComplete="current-password" required name="password" /></label>
        <label>Type DELETE to confirm<input required name="confirmation" pattern="DELETE" autoComplete="off" /></label>
        {feedback('delete')}
        <button className="button danger" disabled={!!pending}>Permanently delete account</button>
      </form>
    </details>
  </section>;
}
