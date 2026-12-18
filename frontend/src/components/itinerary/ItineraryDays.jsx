import { CalendarDays, Check, Pencil } from 'lucide-react';
import { useState } from 'react';
import { tripService } from '../../services/tripService.js';
import { formatDate } from '../../utils/formatDate.js';
import { editablePlan } from '../../utils/editablePlan.js';
import { ErrorNotice } from '../common/Feedback.jsx';

export default function ItineraryDays({ plan, onSave }) {
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const fields = new FormData(event.currentTarget);
    const next = editablePlan(editing);
    for (const [dayIndex, day] of next.days.entries()) {
      for (const [index, activity] of day.activities.entries()) {
        activity.title = fields.get('title-' + dayIndex + '-' + index);
        activity.detail = fields.get('detail-' + dayIndex + '-' + index);
      }
    }
    try {
      onSave(await tripService.editItinerary(plan._id, next));
      setEditing(false);
    } catch (issue) {
      setError(issue.message);
    } finally {
      setBusy(false);
    }
  }

  const timeline = <div className="timeline">
    {(editing || plan).days.map((day, dayIndex) => <article className="panel day-card" key={day.date}>
      <div className="day-header"><span className="day-count">Day {dayIndex + 1}</span><span>{formatDate(day.date)}</span></div>
      <h3>{day.title}</h3>
      {day.activities.map((activity, index) => <div className="activity" key={activity.slot + index}>
        <span className="activity-slot">{activity.slot}</span>
        {editing ? <div className="stack">
          <label>Activity title<input name={'title-' + dayIndex + '-' + index} defaultValue={activity.title} required maxLength={140} /></label>
          <label>Notes<textarea name={'detail-' + dayIndex + '-' + index} rows={2} defaultValue={activity.detail} required maxLength={400} /></label>
        </div> : <div><strong>{activity.title}</strong><p>{activity.detail}</p></div>}
      </div>)}
    </article>)}
  </div>;

  return <section className="itinerary-days">
    <div className="section-title"><h2><CalendarDays size={22} aria-hidden="true" />Day-by-day itinerary</h2>
      {onSave && !editing && <button className="button secondary small" type="button" onClick={() => setEditing(plan)}><Pencil size={16} aria-hidden="true" />Edit activities</button>}
    </div>
    {plan.preserved?.length > 0 && <details className="panel"><summary>Saved activities outside these dates ({plan.preserved.length})</summary>
      {plan.preserved.map((item, i) => <p key={i}>{formatDate(item.date)} · {item.slot} · {item.title} — {item.detail}</p>)}</details>}
    {editing ? <form className="stack" onSubmit={save}>{timeline}<ErrorNotice message={error} />
      {error && <button type="button" className="text-link" onClick={() => window.location.reload()}>Discard unsaved edits and reload</button>}
      <div className="button-row"><button type="submit" className="button" disabled={busy}><Check size={17} aria-hidden="true" />{busy ? 'Saving…' : 'Save itinerary'}</button>
        <button type="button" className="button secondary" disabled={busy} onClick={() => { setError(''); setEditing(false); }}>Cancel</button></div>
    </form> : timeline}
  </section>;
}
