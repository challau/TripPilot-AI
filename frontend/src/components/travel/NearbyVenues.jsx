import { useState } from 'react';
import { LocateFixed, Utensils, Landmark } from 'lucide-react';
import { api } from '../../services/api.js';
import { ErrorNotice } from '../common/Feedback.jsx';

function locate() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Location is unavailable on this device.'));
    navigator.geolocation.getCurrentPosition(({ coords }) => resolve([coords.latitude, coords.longitude]),
      () => reject(new Error('No device location shared. Select a place or use your destination instead.')), { timeout: 9000 });
  });
}

export default function NearbyVenues({ coordinates, name }) {
  const [device, setDevice] = useState(false);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  async function search(kind) {
    setBusy(kind);
    setResult(null);
    setError('');
    try {
      const [lat, lon] = device ? await locate() : coordinates;
      const rounded = { lat: Number(lat.toFixed(3)), lon: Number(lon.toFixed(3)) };
      const data = await api.post('/travel/venues', { ...rounded, kind });
      setResult({ ...data, kind, center: rounded.lat + ',' + rounded.lon });
    } catch (issue) { setError(issue.message); }
    finally { setBusy(''); }
  }
  return <div className="venue-list stack">
    <div className="button-row">
      <strong>Within 2 km of {device ? 'your location' : name}</strong>
      <button className="chip" disabled={!!busy} aria-pressed={device} onClick={() => {
        setDevice(!device); setError(''); setResult(null);
      }}><LocateFixed size={16} />{device ? 'Use ' + name : 'Use my location'}</button>
    </div>
    <p className="source-note">A search shares approximate coordinates with Photon (Komoot) for OpenStreetMap listings. No location history is saved. Opening a result sends its coordinates to Google Maps.</p>
    <div className="button-row">
      <button type="button" className="button secondary small" disabled={!!busy || (!device && !coordinates)} onClick={() => search('food')}><Utensils size={16} />Restaurants nearby</button>
      <button type="button" className="button secondary small" disabled={!!busy || (!device && !coordinates)} onClick={() => search('sights')}><Landmark size={16} />Attractions nearby</button>
    </div>
    {busy && <p role="status">Checking nearby places…</p>}
    <ErrorNotice message={error} />
    {result && <div aria-live="polite">
      <p className="source-note">{result.reason || (result.items.length ? 'Straight-line distances. Confirm opening hours before you go.' : 'No named places found.')}</p>
      {result.items?.map(item => <a className="research-row" href={item.url} key={item.name} target="_blank" rel="noreferrer">
        <span>{item.name}</span><span>{item.distance} m ↗</span></a>)}
      <div className="button-row">
        <a className="inline-link" target="_blank" rel="noreferrer" href={'https://www.google.com/maps/search/?' + new URLSearchParams({
          api: 1, query: (result.kind === 'food' ? 'restaurants' : 'attractions') + ' near ' + result.center,
        })}>Search area on Google Maps ↗</a>
        <a className="source-note" target="_blank" rel="noreferrer" href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors · Photon</a>
      </div>
    </div>}
  </div>;
}
