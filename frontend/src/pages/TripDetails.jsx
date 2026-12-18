import { ArrowLeft, CalendarDays, MapPin, MessageCircle, Trash2, Users } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import BudgetSummary from '../components/budget/BudgetSummary.jsx';
import Expenses from '../components/budget/Expenses.jsx';
import { EmptyState, ErrorNotice, Loading } from '../components/common/Feedback.jsx';
import ItineraryDays from '../components/itinerary/ItineraryDays.jsx';
import TripDay from '../components/travel/TripDay.jsx';
import TravelNotes from '../components/travel/TravelNotes.jsx';
import TravelSearch from '../components/travel/TravelSearch.jsx';
import { useTripState } from '../context/tripState.js';
import { useRemote } from '../hooks/useRemote.js';
import { tripService } from '../services/tripService.js';
import { formatDate } from '../utils/formatDate.js';

function TripWorkspace({ trip, itinerary }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { refreshTrips } = useTripState();
  const [weather, setWeather] = useState(null);
  const [plan, setPlan] = useState(itinerary);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const statusTone = trip.status === 'planning' ? ' amber' : '';

  async function generate() {
    setError('');
    setBusy(true);
    try {
      setPlan(await tripService.generate(trip._id));
      refreshTrips();
    } catch (issue) {
      setError(issue.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setError('');
    try {
      await tripService.remove(trip._id);
      refreshTrips();
      navigate('/dashboard');
    } catch (issue) {
      setError(issue.message);
      setBusy(false);
    }
  }

  return <section className="shell page trip-detail">
    <Link className="text-link back" to="/dashboard"><ArrowLeft size={16} aria-hidden="true" />Back to my trips</Link>
    <header className="trip-heading panel">
      <div><span className="eyebrow"><MapPin size={16} aria-hidden="true" />From {trip.origin}</span><h1>{trip.destination}</h1>
        <div className="trip-meta"><CalendarDays size={18} aria-hidden="true" />{formatDate(trip.startDate)} – {formatDate(trip.endDate)}</div>
        <div className="trip-meta"><Users size={18} aria-hidden="true" />{trip.travellers} {trip.travellers === 1 ? 'traveller' : 'travellers'}<span>·</span>{trip.travelStyle}<span className={'pill' + statusTone}>{trip.status}</span></div>
        {plan && <p>{plan.overview}</p>}
      </div>
      <div className="button-row"><Link className="button" to={'/assistant?' + new URLSearchParams({ trip: trip._id })}><MessageCircle size={18} aria-hidden="true" />Ask assistant</Link>
        <a className="button secondary" href="#expenses">Expenses</a>
        <Link className="button secondary" to={'/trips/' + trip._id + '/edit'}>Edit trip</Link></div>
    </header>
    {!plan && location.state?.message && <p role="status" className="notice">{location.state.message}</p>}
    <ErrorNotice message={error} />
    {plan && trip.status !== 'completed' && <TripDay trip={trip} plan={plan} onSave={setPlan} onWeather={setWeather} />}
    <TravelSearch trip={trip} />
    <Expenses key={plan?._id ?? 'pending'} tripId={trip._id} />
    {plan ? <>
      <div className="itinerary-layout"><ItineraryDays plan={plan} onSave={setPlan} /><BudgetSummary expenses={plan.estimatedExpenses} /></div>
      <TravelNotes plan={weather ? { ...plan, weather } : plan} destination={trip.destination} />
    </> : <EmptyState icon={CalendarDays} title="Your itinerary is ready to generate">
      <p>Use your current dates and preferences to build a day-by-day plan.</p>
      <button className="button" type="button" disabled={busy} onClick={generate}>{busy ? 'Planning your trip…' : 'Generate itinerary'}</button>
    </EmptyState>}
    <div className="delete-section">
      {confirmDelete ? <div className="notice">
        <strong>Delete this trip?</strong><p>It will be removed from your dashboard.</p>
        <div className="button-row"><button className="button danger" type="button" disabled={busy} onClick={remove}>Confirm delete</button>
          <button className="button secondary" type="button" disabled={busy} onClick={() => setConfirmDelete(false)}>Keep trip</button></div>
      </div> : <button className="text-link delete-link" type="button" disabled={busy} onClick={() => setConfirmDelete(true)}><Trash2 size={16} aria-hidden="true" />Delete trip</button>}
    </div>
  </section>;
}

export default function TripDetails() {
  const { id } = useParams();
  const load = useCallback(async (signal) => {
    const [trip, itinerary] = await Promise.all([
      tripService.read(id, signal),
      tripService.itinerary(id, signal).catch((error) => {
        if (error.code === 'PLAN_NOT_FOUND') return null;
        throw error;
      }),
    ]);
    return { trip, itinerary };
  }, [id]);
  const { data, loading, error } = useRemote(id, load);
  if (loading) return <div className="shell page"><Loading>Opening your trip…</Loading></div>;
  if (error) return <div className="shell page"><Link className="text-link back" to="/dashboard"><ArrowLeft size={16} aria-hidden="true" />Back to my trips</Link><ErrorNotice message={error} /></div>;
  return <TripWorkspace key={id} {...data} />;
}
