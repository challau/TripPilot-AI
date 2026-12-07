import { CalendarDays, CircleDollarSign, MapPin, Users } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ErrorNotice, Loading } from '../components/common/Feedback.jsx';
import { useTripState } from '../context/tripState.js';
import { useRemote } from '../hooks/useRemote.js';
import { tripService } from '../services/tripService.js';
import { todayIso } from '../utils/formatDate.js';

const styles = ['Adventure', 'Relaxation', 'Luxury', 'Backpacking', 'Family', 'Romantic', 'Cultural', 'Food and nightlife'];
const interests = ['Beaches', 'Nature', 'Culture', 'Food', 'Nightlife', 'Shopping', 'Architecture', 'Wildlife', 'Hiking', 'Museums'];
const currencies = ['INR', 'USD', 'EUR', 'GBP', 'JPY', 'AUD', 'SGD'];
const accommodations = ['Flexible', 'Hotel', 'Hostel', 'Guesthouse', 'Resort', 'Vacation rental'];
const transport = ['Flexible', 'Flight', 'Train', 'Bus', 'Car', 'Public transport'];
const dayLength = 86_400_000;

function OptionField({ title, name, options, value }) {
  return <label>{title}<select name={name} defaultValue={value}>{options.map((item) => <option key={item}>{item}</option>)}</select></label>;
}

function TripForm({ trip, draft }) {
  const navigate = useNavigate();
  const { refreshTrips } = useTripState();
  const [start, setStart] = useState(trip?.startDate ?? draft.startDate);
  const [end, setEnd] = useState(trip?.endDate ?? draft.endDate);
  const [style, setStyle] = useState(trip?.travelStyle ?? draft.style);
  const [selected, setSelected] = useState(trip?.interests ?? draft.interests);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function selectStart(value) {
    setStart(value);
    if (!trip && !end && value && draft.days > 0 && draft.days <= 30) {
      setEnd(new Date(Date.parse(value) + (draft.days - 1) * dayLength).toISOString().slice(0, 10));
    }
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const payload = { ...fields, travellers: Number(fields.travellers), budget: Number(fields.budget), travelStyle: style, interests: selected };

    try {
      const saved = trip ? await tripService.update(trip._id, payload) : await tripService.create(payload);
      let message = '';
      if (!trip) {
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
      <legend><MapPin size={19} aria-hidden="true" /> Route and dates</legend>
      <div className="form-grid">
        <label>Starting location<input name="origin" defaultValue={trip?.origin ?? draft.origin} placeholder="e.g. Bengaluru" maxLength={100} required /></label>
        <label>Destination<input name="destination" defaultValue={trip?.destination ?? draft.destination} placeholder="e.g. Goa" maxLength={100} required /></label>
        <label>Departure date<input name="startDate" type="date" value={start} min={trip ? undefined : todayIso()} onChange={(event) => selectStart(event.target.value)} required /></label>
        <label>Return date<input name="endDate" type="date" value={end} onChange={(event) => setEnd(event.target.value)} min={start || (trip ? undefined : todayIso())} required /></label>
      </div>
    </fieldset>
    <fieldset className="panel planner-panel">
      <legend><Users size={19} aria-hidden="true" /> Travellers and budget</legend>
      <div className="form-grid form-grid-three">
        <label>Travellers<input name="travellers" type="number" min={1} max={24} defaultValue={trip?.travellers ?? draft.travellers} required /></label>
        <label>Group budget<input name="budget" type="number" min={1} max={100000000} step="0.01" defaultValue={trip?.budget ?? draft.budget} placeholder="25000" required /></label>
        <OptionField title="Currency" name="currency" options={currencies} value={trip?.currency ?? draft.currency} />
      </div>
    </fieldset>
    <fieldset className="panel planner-panel">
      <legend><CalendarDays size={19} aria-hidden="true" /> Your preferences</legend>
      <div className="form-grid">
        <div className="field-full"><span className="field-label" id="style-label">Travel style</span>
          <div className="chips" role="group" aria-labelledby="style-label">{styles.map((item) => <button key={item} type="button" className="chip" aria-pressed={style === item} onClick={() => setStyle(item)}>{item}</button>)}</div>
        </div>
        <div className="field-full"><span className="field-label" id="interests-label">Interests</span>
          <div className="chips" role="group" aria-labelledby="interests-label">{interests.map((item) => <button key={item} type="button" className="chip" aria-pressed={selected.includes(item)} onClick={() => setSelected((current) => current.includes(item) ? current.filter((tag) => tag !== item) : [...current, item])}>{item}</button>)}</div>
        </div>
        <OptionField title="Accommodation" name="accommodation" options={accommodations} value={trip?.accommodation ?? 'Flexible'} />
        <OptionField title="Transportation" name="transportation" options={transport} value={trip?.transportation ?? 'Flexible'} />
        <label className="field-full">Additional requirements<textarea rows={3} name="notes" maxLength={1000} defaultValue={trip?.notes} placeholder="Dietary needs, accessibility, or anything you want the plan to account for" /></label>
        {trip && <OptionField title="Trip status" name="status" options={['planning', 'confirmed', 'completed']} value={trip.status} />}
      </div>
    </fieldset>
    <ErrorNotice message={error} />
    <div className="button-row">
      <button className="button" type="submit" disabled={busy}>{busy ? (trip ? 'Saving changes…' : 'Creating your itinerary…') : trip ? 'Save trip changes' : 'Create itinerary'}</button>
      <Link className="button secondary" to={trip ? '/trips/' + trip._id : '/dashboard'}>Cancel</Link>
    </div>
  </form>;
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
    <div className="page-heading"><span className="eyebrow">Trip planner</span><h1>{id ? 'Edit your trip' : 'Plan your trip'}</h1>
      <p>{id ? 'Update your dates, budget, or travel preferences.' : 'Tell us where you’re going and we’ll draft a day-by-day itinerary.'}</p>
    </div>
    <div className="planner-layout">
      <div>
        {id && loading && <Loading>Opening this trip…</Loading>}
        <ErrorNotice message={error} />
        {!error && (!id || data) && <TripForm key={id ?? params.toString()} trip={data} draft={draft} />}
      </div>
      <aside className="panel planner-aside">
        <span className="tile-icon"><CircleDollarSign size={23} aria-hidden="true" /></span>
        <h2>How budgets work</h2>
        <p>Enter the amount available for the whole group. The plan breaks down estimated spending on travel, stays, meals, and activities.</p>
        <p>Live offers and forecasts appear when a provider returns results.</p>
      </aside>
    </div>
  </section>;
}
