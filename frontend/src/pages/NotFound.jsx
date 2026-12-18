import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function NotFound() {
  return <section className="shell page missing-page">
    <h1>Page not found</h1>
    <p>This address doesn’t lead to a TripPilot page.</p>
    <div className="button-row"><Link className="button" to="/">Go to TripPilot home<ArrowRight size={17} aria-hidden="true" /></Link>
      <Link className="text-link" to="/dashboard">Open my trips</Link></div>
  </section>;
}
