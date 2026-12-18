import { ArrowRight, CalendarDays, ChevronRight, Compass, Luggage, Map, MessageCircle, Plus } from 'lucide-react';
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
    <header className="dashboard-hero">
      <div className="page-heading section-title">
        <div><h1>My trips</h1><p>Welcome, {user.name.split(' ')[0]}. Your itineraries and conversations are here.</p></div>
        <Link className="button" to="/plan"><Plus size={19} aria-hidden="true" />Create new trip</Link>
      </div>
      <nav className="dashboard-index" aria-label="Jump to a dashboard section">
        <a href="#upcoming">Upcoming trips {trips.data && <span>{upcoming.length}</span>}</a>
        <a href="#saved">Saved itineraries {trips.data && <span>{saved.length}</span>}</a>
        <a href="#conversations">Conversations {chats.data && <span>{chats.data.length}</span>}</a>
        <a href="#previous">Previous trips {trips.data && <span>{previous.length}</span>}</a>
      </nav>
    </header>
    <section aria-labelledby="upcoming">
      <h2 id="upcoming">Upcoming trips</h2>
      {trips.loading && <Loading>Loading your trips…</Loading>}
      <ErrorNotice message={trips.error} />
      {!trips.loading && !trips.error && !upcoming.length && <EmptyState icon={Luggage} title="No upcoming trips"><p>Choose a destination and dates to start your first itinerary.</p><Link className="text-link" to="/plan">Plan a trip<ArrowRight size={16} aria-hidden="true" /></Link></EmptyState>}
      <div className="trip-grid">{upcoming.map((trip) => <TripCard key={trip._id} trip={trip} />)}</div>
    </section>
    <div className="detail-grid dashboard-panels">
      <section className="panel" aria-labelledby="saved"><h2 id="saved"><Map size={22} aria-hidden="true" />Saved itineraries</h2>
        {!trips.loading && !trips.error && !saved.length && <p>Your itineraries will appear here after you plan a trip.</p>}
        <ul className="link-list">{saved.map((trip) => <li key={trip._id}><Link to={'/trips/' + trip._id}><span>{trip.destination}</span><ChevronRight size={16} aria-hidden="true" /></Link></li>)}</ul>
      </section>
      <section className="panel" aria-labelledby="conversations"><h2 id="conversations"><MessageCircle size={22} aria-hidden="true" />Recent conversations</h2>
        {chats.loading && <Loading>Loading conversations…</Loading>}
        <ErrorNotice message={chats.error} />
        {!chats.loading && !chats.error && !chats.data?.length && <p>Your conversations with the travel assistant will appear here.</p>}
        <ul className="link-list">{chats.data?.slice(0, 5).map((chat) => <li key={chat._id}><Link to={'/assistant?' + new URLSearchParams({ conversation: chat._id })}><span>{chat.title}</span><ChevronRight size={16} aria-hidden="true" /></Link></li>)}</ul>
        <Link className="text-link" to="/assistant">Open travel assistant<ArrowRight size={15} aria-hidden="true" /></Link>
      </section>
    </div>
    <section aria-labelledby="previous"><h2 id="previous">Previous trips</h2>
      {!trips.loading && !trips.error && !previous.length && <EmptyState icon={CalendarDays} title="No previous trips yet" />}
      <div className="trip-grid">{previous.map((trip) => <TripCard key={trip._id} trip={trip} />)}</div>
    </section>
    <section aria-labelledby="recommended">
      <div className="section-title"><h2 id="recommended"><Compass size={23} aria-hidden="true" />Somewhere to go next</h2><Link className="text-link" to="/explore">Explore all<ArrowRight size={15} aria-hidden="true" /></Link></div>
      {guides.loading && <Loading>Loading destinations…</Loading>}
      <ErrorNotice message={guides.error} />
      <div className="destination-grid">{guides.data?.slice(0, 3).map((guide) => <DestinationCard key={guide.slug} guide={guide} />)}</div>
    </section>
  </div>;
}
