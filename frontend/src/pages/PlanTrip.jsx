import { ArrowRight, Check } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ErrorNotice, Loading } from '../components/common/Feedback.jsx';
import { useTripState } from '../context/tripState.js';
import { useRemote } from '../hooks/useRemote.js';
import { tripService } from '../services/tripService.js';
import { formatCurrency } from '../utils/formatCurrency.js';
import { formatDate, todayIso } from '../utils/formatDate.js';

import { currencies, styles } from '../utils/planningOptions.js';
import { useAuth } from '../context/authState.js';
import { api } from '../services/api.js';
import { rememberPreview, forgetPreview } from '../services/guestPreview.js';
import BudgetSummary from '../components/budget/BudgetSummary.jsx';
import ItineraryDays from '../components/itinerary/ItineraryDays.jsx';
import TravelNotes from '../components/travel/TravelNotes.jsx';
import TravelSearch from '../components/travel/TravelSearch.jsx';
import PlaceInput from '../components/destination/PlaceInput.jsx';
import { destinationService } from '../services/destinationService.js';

const interests = ['Beaches', 'Nature', 'Culture', 'Food', 'Nightlife', 'Shopping', 'Architecture', 'Wildlife', 'Hiking', 'Museums'];
const accommodations = ['Flexible', 'Hotel', 'Hostel', 'Guesthouse', 'Resort', 'Vacation rental'];
const transport = ['Flexible', 'Flight', 'Train', 'Bus', 'Car', 'Public transport'];
const dayLength = 86_400_000;

function OptionField({ title, name, options, value, onChange }) {
  return <label>{title}<select name={name} defaultValue={value} onChange={onChange}>{options.map((item) => <option key={item}>{item}</option>)}</select></label>;
}

function TripForm({ trip, draft, preview, onPreview, onGuestPlan }) {
  const { user, loading } = useAuth();
  const { data: guides } = useRemote('planner-guides', destinationService.list);
  const navigate = useNavigate();
  const { refreshTrips } = useTripState();
  const [start, setStart] = useState(trip?.startDate ?? draft.startDate);
  const [end, setEnd] = useState(trip?.endDate ?? draft.endDate);
  const [style, setStyle] = useState(trip?.travelStyle ?? draft.style);
  const [selected, setSelected] = useState(trip?.interests ?? [...new Set([...draft.interests, ...(user?.preferences ?? []).filter(p => interests.includes(p))])]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function selectStart(value) {
    setStart(value);
    if (!trip && !end && value && draft.days > 0 && draft.days <= 30) {
      const nextEnd = new Date(Date.parse(value) + (draft.days - 1) * dayLength).toISOString().slice(0, 10);
      setEnd(nextEnd);
      onPreview((current) => ({ ...current, startDate: value, endDate: nextEnd }));
      return;
    }
    onPreview((current) => ({ ...current, startDate: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const payload = { ...fields, travellers: Number(fields.travellers), budget: Number(fields.budget), travelStyle: style, interests: selected };

    try {
      if (!user) {
        const plan = await api.post('/travel/preview', payload);
        rememberPreview(payload);
        onGuestPlan({ plan, destination: payload.destination, fields: payload });
        window.scrollTo(0, 0);
        setBusy(false);
        return;
      }
      const saved = trip ? await tripService.update(trip._id, { ...payload, expectedRevision: trip.revision }) : await tripService.create(payload);
      let message = '';
      if (!trip || saved.revision !== trip.revision) {
        try {
          await tripService.generate(saved._id);
        } catch (issue) {
          message = 'Your trip was saved. ' + issue.message + ' You can generate its itinerary here.';
        }
      }
      refreshTrips();
      navigate('/trips/' + saved._id, { replace: Boolean(trip), state: { message } });
    } catch (issue) {
      setError(issue.message);
      setBusy(false);
    }
  }

  return <form className="planner-form stack" onSubmit={submit}>
    <fieldset className="panel planner-panel">
      <legend>Route and dates</legend>
      <div className="form-grid">
        <label>Starting location<PlaceInput name="origin" value={preview.origin} guides={guides ?? []} onChange={origin => onPreview(c => ({ ...c, origin }))} placeholder="e.g. Bengaluru" required /></label>
        <label>Destination<PlaceInput value={preview.destination} guides={guides ?? []} onChange={destination => onPreview(c => ({ ...c, destination }))} placeholder="e.g. Goa" required /></label>
        <label>Departure date<input name="startDate" type="date" value={start} min={trip ? undefined : todayIso()} onChange={(event) => selectStart(event.target.value)} required /></label>
        <label>Return date<input name="endDate" type="date" value={end} onChange={(event) => { setEnd(event.target.value); onPreview((c) => ({ ...c, endDate: event.target.value })); }} min={start || (trip ? undefined : todayIso())} required /></label>
      </div>
    </fieldset>
    <fieldset className="panel planner-panel">
      <legend>Travellers and budget</legend>
      <div className="form-grid form-grid-three">
        <label>Travellers<input name="travellers" type="number" min={1} max={24} defaultValue={trip?.travellers ?? draft.travellers} onChange={(event) => onPreview((c) => ({ ...c, travellers: event.target.value }))} required /></label>
        <label>Group budget<input name="budget" type="number" min={1} max={100000000} step={preview.currency === 'JPY' ? 1 : 0.01} defaultValue={trip?.budget ?? draft.budget} onChange={(event) => onPreview((c) => ({ ...c, budget: event.target.value }))} placeholder="25000" required /></label>
        <OptionField title="Currency" name="currency" options={currencies} value={preview.currency} onChange={(event) => onPreview((c) => ({ ...c, currency: event.target.value }))} />
      </div>
    </fieldset>
    <fieldset className="panel planner-panel">
      <legend>Your preferences</legend>
      <div className="form-grid">
        <div className="field-full"><span className="field-label" id="style-label">Travel style</span>
          <div className="chips" role="group" aria-labelledby="style-label">{styles.map((item) => <button key={item} type="button" className="chip" aria-pressed={style === item} onClick={() => { setStyle(item); onPreview((c) => ({ ...c, style: item })); }}>{style === item && <Check size={14} aria-hidden="true" />}{item}</button>)}</div>
        </div>
        <div className="field-full"><span className="field-label" id="interests-label">Interests</span>
          <div className="chips" role="group" aria-labelledby="interests-label">{interests.map((item) => {
            const active = selected.includes(item);
            return <button key={item} type="button" className="chip" aria-pressed={active} onClick={() => setSelected((current) => current.includes(item) ? current.filter((tag) => tag !== item) : [...current, item])}>{active && <Check size={14} aria-hidden="true" />}{item}</button>;
          })}</div>
        </div>
        <OptionField title="Accommodation" name="accommodation" options={accommodations} value={trip?.accommodation ?? 'Flexible'} />
        <OptionField title="Transportation" name="transportation" options={transport} value={trip?.transportation ?? 'Flexible'} />
        <label className="field-full">Additional requirements<textarea rows={3} name="notes" maxLength={1000} defaultValue={trip?.notes ?? user?.preferences.join(', ')} placeholder="Dietary needs, accessibility, or anything you want the plan to account for" /></label>
        {trip && <OptionField title="Trip status" name="status" options={['planning', 'confirmed', 'completed']} value={trip.status} />}
      </div>
    </fieldset>
    <ErrorNotice message={error} />
    <div className="button-row">
      <button className="button" type="submit" disabled={busy || loading}>{busy ? (trip ? 'Saving changes…' : 'Creating your itinerary…') : trip ? 'Save trip changes' : user ? 'Create itinerary' : 'Preview itinerary'}<ArrowRight size={17} aria-hidden="true" /></button>
      <Link className="button secondary" to={trip ? '/trips/' + trip._id : user ? '/dashboard' : '/'}>Cancel</Link>
    </div>
  </form>;
}

function PlannerAside({ preview }) {
  const numericBudget = Number(preview.budget);
  const budgetText = Number.isFinite(numericBudget) && numericBudget > 0 ? formatCurrency(numericBudget, preview.currency) : 'Not set yet';
  return <aside className="panel planner-aside">
    <h2>Your trip at a glance</h2>
    <dl className="planner-summary-list">
      <div><dt>Route</dt><dd>{preview.origin || '—'} → {preview.destination || '—'}</dd></div>
      <div><dt>Dates</dt><dd>{[preview.startDate, preview.endDate].filter((date) => date && Number.isFinite(Date.parse(date))).map(formatDate).join(' – ') || '—'}</dd></div>
      <div><dt>Travellers</dt><dd>{preview.travellers || '—'}</dd></div>
      <div><dt>Group budget</dt><dd>{budgetText}</dd></div>
      <div><dt>Style</dt><dd>{preview.style}</dd></div>
    </dl>
    <p className="source-note">This budget covers everyone travelling. Your itinerary will show estimated costs by category.</p>
  </aside>;
}

function PlannerWorkspace({ data, draft }) {
  const [guestPlan, setGuestPlan] = useState(null);
  const { user } = useAuth();
  const [preview, setPreview] = useState({
    origin: data?.origin ?? draft.origin,
    destination: data?.destination ?? draft.destination,
    startDate: data?.startDate ?? draft.startDate,
    endDate: data?.endDate ?? draft.endDate,
    travellers: data?.travellers ?? draft.travellers,
    budget: data?.budget ?? draft.budget,
    currency: data?.currency ?? draft.currency,
    style: data?.travelStyle ?? draft.style,
  });

  return <>
    <div className="planner-layout" hidden={Boolean(guestPlan)}>
    <div><TripForm trip={data} draft={draft} preview={preview} onPreview={setPreview} onGuestPlan={setGuestPlan} /></div>
    <PlannerAside preview={preview} />
    </div>
    {guestPlan && <div className="stack">
      <div className="section-title"><h2>{guestPlan.destination}</h2><button className="button secondary" onClick={() => { forgetPreview(); setGuestPlan(null); }}>Adjust trip</button></div>
      <div className="panel section-title">
        <div><h3>Keep this itinerary</h3><p>Your latest preview stays in this tab for one hour. Save it to track spending and edit activities.</p></div>
        <div className="button-row"><Link className="button" to="/register">Sign up and save trip</Link>
          <Link className="text-link" to="/login">Log in and save</Link></div>
      </div>
      <TravelSearch trip={guestPlan.fields} />
      <div className="itinerary-layout"><ItineraryDays plan={guestPlan.plan} /><BudgetSummary expenses={guestPlan.plan.estimatedExpenses} /></div>
      <TravelNotes plan={guestPlan.plan} destination={guestPlan.destination} />
    </div>}
    {!user && !guestPlan && <p className="source-note">Preview your trip first. You can save it when you sign up or log in.</p>}
  </>;
}

export default function PlanTrip() {
  const [params] = useSearchParams();
  const { id } = useParams();
  const load = useCallback((signal) => id ? tripService.read(id, signal) : Promise.resolve(null), [id]);
  const { data, error, loading } = useRemote(id ?? 'new', load);
  const included = (name, options, fallback) => options.includes(params.get(name)) ? params.get(name) : fallback;
  const draft = {
    origin: params.get('origin')?.slice(0, 100) ?? '',
    destination: params.get('destination')?.slice(0, 100) ?? '',
    startDate: params.get('startDate') ?? '',
    endDate: params.get('endDate') ?? '',
    days: Number(params.get('days')),
    travellers: Number(params.get('travellers')) || 2,
    budget: params.get('budget') ?? '',
    currency: included('currency', currencies, 'INR'),
    style: included('style', styles, 'Relaxation'),
    interests: (params.get('interests') ?? '').split(',').filter((tag) => interests.includes(tag)),
  };
  return <section className="shell page">
    <div className="page-heading"><h1>{id ? 'Edit your trip' : 'Plan your trip'}</h1>
      <p>{id ? 'Update your dates, budget, or travel preferences.' : 'Tell us where you’re going and we’ll draft a day-by-day itinerary.'}</p>
    </div>
    {id && loading && <Loading>Opening this trip…</Loading>}
    <ErrorNotice message={error} />
    {!error && (!id || data) && <PlannerWorkspace key={(id ?? 'new') + ':' + params.toString()} data={data} draft={draft} />}
  </section>;
}
