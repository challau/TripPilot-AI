import { Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/common/Feedback.jsx';

export default function NotFound() {
  return <section className="shell page">
    <h1>Page not found</h1>
    <EmptyState icon={Compass} title="Let’s get you back on track">
      <Link className="button" to="/">Go to TripPilot home</Link>
    </EmptyState>
  </section>;
}
