import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatCurrency } from '../../utils/formatCurrency.js';

export default function DestinationCard({ guide }) {
  const photo = guide.images?.[0];
  return <Link className="destination-card" to={'/explore/' + guide.slug}>
    <div className="destination-media">
      {photo ? <img src={photo} alt="" loading="lazy" /> : <div className="destination-season"><span>When to go</span><strong>{guide.bestTimeToVisit}</strong></div>}
    </div>
    <div className="destination-copy">
      <span className="eyebrow">{guide.country}</span>
      <h3>{guide.name}<ArrowUpRight size={20} aria-hidden="true" /></h3>
      <p>{guide.description}</p>
      <div className="destination-footer">
        <span className="card-cost">Est. {formatCurrency(guide.estimatedBudget.min, guide.estimatedBudget.currency)}–{formatCurrency(guide.estimatedBudget.max, guide.estimatedBudget.currency)} <span>/ person / day</span></span>
      </div>
    </div>
  </Link>;
}
