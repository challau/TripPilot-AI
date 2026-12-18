import { ArrowRight, CalendarDays, MapPin, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatDate } from '../../utils/formatDate.js';

export default function TripCard({ trip }) {
  const tone = trip.status === 'planning' ? ' amber' : '';
  return <article className="trip-card panel">
    <div className="card-top"><span className="tile-icon"><MapPin size={22} aria-hidden="true" /></span><span className={'pill' + tone}>{trip.status}</span></div>
    <h3><Link to={'/trips/' + trip._id}>{trip.destination}</Link></h3>
    <p>From {trip.origin}</p>
    <p className="trip-meta"><CalendarDays size={15} aria-hidden="true" />{formatDate(trip.startDate)} – {formatDate(trip.endDate)}</p>
    <p className="trip-meta"><Users size={15} aria-hidden="true" />{trip.travellers} {trip.travellers === 1 ? 'traveller' : 'travellers'} <span>·</span> {formatCurrency(trip.budget, trip.currency)}</p>
    <Link className="text-link" to={'/trips/' + trip._id}>{trip.hasItinerary ? 'Open itinerary' : 'Open trip'}<ArrowRight size={15} aria-hidden="true" /></Link>
  </article>;
}
