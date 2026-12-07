import { MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatCurrency } from '../../utils/formatCurrency.js';

export default function DestinationCard({ guide }) {
  return <Link className="destination-card" to={'/explore/' + guide.slug}>
    {guide.images?.[0] ? <img src={guide.images[0]} alt="" loading="lazy" /> : <div className="destination-placeholder"><MapPin size={34} strokeWidth={1.3} aria-hidden="true" /></div>}
    <div className="destination-copy">
      <span className="kicker"><MapPin size={13} aria-hidden="true" />{guide.country}</span>
      <h3>{guide.name}</h3>
      <p>{guide.description}</p>
      <span className="card-cost">From {formatCurrency(guide.estimatedBudget.min, guide.estimatedBudget.currency)} <span>per person / day</span></span>
    </div>
  </Link>;
}
