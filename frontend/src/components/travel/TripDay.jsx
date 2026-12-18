import { useCallback, useEffect, useState } from 'react';
import { CalendarCheck, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api.js';
import { formatDate } from '../../utils/formatDate.js';
import { tripService } from '../../services/tripService.js';
import { editablePlan } from '../../utils/editablePlan.js';
import { ErrorNotice } from '../common/Feedback.jsx';
import NearbyVenues from './NearbyVenues.jsx';

export default function TripDay({ trip, plan, onSave, onWeather }) {
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const load = useCallback(async signal => {
    try {
      const fresh = await api.get('/trips/' + trip._id + '/brief', { signal });
      if (signal.aborted) return;
      setInfo(fresh);
      onWeather(fresh.weather);
      setError('');
    } catch (issue) { if (!signal.aborted) setError(issue.message); }
  }, [trip._id, onWeather]);
  useEffect(() => {
    const controller = new AbortController();
    const initial = setTimeout(() => load(controller.signal), 0);
    const timer = setInterval(() => {
      if (!document.hidden) load(controller.signal);
    }, 15 * 60000);
    return () => { clearTimeout(initial); clearInterval(timer); controller.abort(); };
  }, [load, reload]);
  const today = info?.timeZone && plan.days.find(d => d.date === info.clock.date);
  const day = today || plan.days.find(d => d.date >= (info?.clock.date ?? trip.startDate));
  const weather = info?.weather?.days?.find(w => w.date === day?.date);
  async function toggle(slot) {
    setBusy(true);
    setError('');
    const edit = editablePlan(plan);
    const activity = edit.days.find(d => d.date === day.date).activities.find(a => a.slot === slot);
    activity.done = !activity.done;
    try { onSave(await tripService.editItinerary(plan._id, edit)); }
    catch (issue) { setError(issue.message); }
    finally { setBusy(false); }
  }
  return <section className="panel trip-day stack">
    <div className="section-title">
      <div><span className="eyebrow"><CalendarCheck size={17} />{info?.timeZone || 'Trip dates'} {day && ' · ' + formatDate(day.date)}</span>
        <h2>{today ? 'Today in ' + trip.destination : day ? 'Next day on your trip' : 'Trip recap'}</h2>
      </div>
      <button className="chip" type="button" onClick={() => setReload(count => count + 1)}><RefreshCw size={15} />Refresh forecast</button>
    </div>
    {!info && !error && <p role="status">Checking local time and weather…</p>}
    {info && !info.timeZone && <p>Local time unavailable. Check the destination before relying on dates.</p>}
    {weather && <p>{weather.low ?? '–'} to {weather.high ?? '–'} °C{weather.rain != null && ' · ' + weather.rain + '% chance of rain'} · {info.weather.source}</p>}
    {day && info && !weather && <p className="source-note">{info.weather.reason || 'No forecast for this day.'}</p>}
    {day?.activities.map(item => <div key={item.slot} className="day-task">
      <span>{item.slot}</span><strong>{item.done ? <s>{item.title}</s> : item.title}</strong>
      {today && <button type="button" disabled={busy} className="chip" aria-pressed={!!item.done} onClick={() => toggle(item.slot)}>{item.done ? 'Undo' : 'Mark done'}</button>}
    </div>)}
    {day && <div className="button-row">
      <Link className="button small" to={'/assistant?trip=' + trip._id + '&action=replan'}>Replan remaining activities</Link>
      <Link className="text-link" to={'/research?' + new URLSearchParams({ destination: trip.destination })}>Search another area ↗</Link>
    </div>}
    <ErrorNotice message={error} />
    <NearbyVenues name={trip.destination} coordinates={info?.coordinates ?? plan.coordinates} />
  </section>;
}
