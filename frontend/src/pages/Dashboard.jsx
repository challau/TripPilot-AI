import { CalendarDays, Compass, Luggage, Map, MessageCircle, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorNotice, Loading } from '../components/common/Feedback.jsx';
import DestinationCard from '../components/destination/DestinationCard.jsx';
import TripCard from '../components/trip/TripCard.jsx';
import { useAuth } from '../context/authState.js';
import { useRemote } from '../hooks/useRemote.js';
import { useTrips } from '../hooks/useTrips.js';
import { chatService } from '../services/chatService.js';
import { destinationService } from '../services/destinationService.js';
import { todayIso } from '../utils/formatDate.js';

export default function Dashboard() {
  const { user } = useAuth();
  const trips = useTrips();
  const guides = useRemote('dashboard-guides', destinationService.list);
  const chats = useRemote('dashboard-chats', chatService.list);
  const today = todayIso();
  const upcoming = (trips.data ?? []).filter((trip) => trip.endDate >= today && trip.status !== 'completed');
  const previous = (trips.data ?? []).filter((trip) => trip.endDate < today || trip.status === 'completed');
  const saved = (trips.data ?? []).filter((trip) => trip.hasItinerary);

  return <div className="shell page dashboard">
    <header className="page-heading section-title">
      <div><span className="eyebrow">Your dashboard</span><h1>Welcome, {user.name.split(' ')[0]}.</h1><p>Pick up where you left off or plan somewhere new.</p></div>
      <Link className="button" to="/plan"><Plus size={19} aria-hidden="true" />Create new trip</Link>
    </header>
    <section aria-labelledby="upcoming">
      <h2 id="upcoming">Upcoming trips</h2>
      {trips.loading && <Loading>Loading your trips…</Loading>}
      <ErrorNotice message={trips.error} />
      {!trips.loading && !trips.error && !upcoming.length && <EmptyState icon={Luggage} title="No upcoming trips"><p>Your next adventure starts with a destination.</p><Link className="button secondary" to="/plan">Plan a trip</Link></EmptyState>}
      <div className="trip-grid">{upcoming.map((trip) => <TripCard key={trip._id} trip={trip} />)}</div>
    </section>
    <div className="detail-grid dashboard-panels">
      <section className="panel" aria-labelledby="saved"><h2 id="saved"><Map size={22} aria-hidden="true" />Saved itineraries</h2>
        {!trips.loading && !trips.error && !saved.length && <p>Your itineraries will appear here after you plan a trip.</p>}
        <ul className="link-list">{saved.map((trip) => <li key={trip._id}><Link to={'/trips/' + trip._id}>{trip.destination}</Link></li>)}</ul>
      </section>
      <section className="panel" aria-labelledby="conversations"><h2 id="conversations"><MessageCircle size={22} aria-hidden="true" />Recent conversations</h2>
        {chats.loading && <Loading>Loading conversations…</Loading>}
        <ErrorNotice message={chats.error} />
        {!chats.loading && !chats.error && !chats.data?.length && <p>Your conversations with the travel assistant will appear here.</p>}
        <ul className="link-list">{chats.data?.slice(0, 5).map((chat) => <li key={chat._id}><Link to={'/assistant?' + new URLSearchParams({ conversation: chat._id })}>{chat.title}</Link></li>)}</ul>
        <Link className="text-link" to="/assistant">Open travel assistant</Link>
      </section>
    </div>
    <section aria-labelledby="previous"><h2 id="previous">Previous trips</h2>
      {!trips.loading && !trips.error && !previous.length && <EmptyState icon={CalendarDays} title="No previous trips yet" />}
      <div className="trip-grid">{previous.map((trip) => <TripCard key={trip._id} trip={trip} />)}</div>
    </section>
    <section aria-labelledby="recommended">
      <div className="section-title"><h2 id="recommended"><Compass size={23} aria-hidden="true" />Somewhere to go next</h2><Link className="text-link" to="/explore">Explore all</Link></div>
      {guides.loading && <Loading>Loading destinations…</Loading>}
      <ErrorNotice message={guides.error} />
      <div className="destination-grid">{guides.data?.slice(0, 3).map((guide) => <DestinationCard key={guide.slug} guide={guide} />)}</div>
    </section>
  </div>;
}
