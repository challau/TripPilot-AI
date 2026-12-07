import { CalendarDays, Compass, MapPin, Route, Search, Sparkles, Wallet, Waypoints } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import DestinationCard from '../components/destination/DestinationCard.jsx';
import { ErrorNotice, Loading } from '../components/common/Feedback.jsx';
import { useRemote } from '../hooks/useRemote.js';
import { destinationService } from '../services/destinationService.js';

const featured = ['bali', 'kyoto', 'cinque-terre'];
const steps = [
  { icon: Compass, title: 'Tell us where you want to go', detail: 'Pick a place or explore destination guides. Add your dates, interests, and budget.' },
  { icon: Route, title: 'Get a day-by-day plan', detail: 'See places to visit, ideas for getting around, and an estimate of the cost for your group.' },
  { icon: CalendarDays, title: 'Make the trip your own', detail: 'Save it to your dashboard and use the travel assistant to explore changes.' },
];

export default function Home() {
  const navigate = useNavigate();
  const [destination, setDestination] = useState('');
  const { data, loading, error } = useRemote('featured-destinations', destinationService.list);
  const guides = featured.map((slug) => data?.find((guide) => guide.slug === slug)).filter(Boolean);

  function plan(event) {
    event.preventDefault();
    navigate('/plan' + (destination.trim() ? '?' + new URLSearchParams({ destination: destination.trim() }) : ''));
  }

  return <>
    <section className="hero-bg">
      <div className="shell hero-grid">
        <div className="hero-copy">
          <span className="eyebrow"><Sparkles size={15} aria-hidden="true" /> Your personal travel planner</span>
          <h1>Your Journey.<br /><em>Intelligently<br className="hero-break" /> Planned.</em></h1>
          <p>From the first idea to the day you leave. Explore destinations, build an itinerary, and keep your whole trip in one place.</p>
          <form className="hero-search" onSubmit={plan}>
            <div>
              <label htmlFor="hero-destination">Destination</label>
              <span><Search size={18} aria-hidden="true" /><input id="hero-destination" name="destination" placeholder="Where to next?" maxLength={100} value={destination} onChange={(event) => setDestination(event.target.value)} /></span>
            </div>
            <button className="button" type="submit">Plan my trip</button>
          </form>
          <div className="hero-quick"><span>Try</span>{['Bali', 'Kyoto', 'Goa'].map((city) => <Link to={'/plan?' + new URLSearchParams({ destination: city })} key={city}>{city}</Link>)}</div>
        </div>
        <figure className="hero-figure">
          <img src="/images/padar.jpg" alt="Illustration of green coastal ridges and turquoise bays inspired by Padar Island" fetchPriority="high" />
          <figcaption><span className="photo-pin"><MapPin size={20} aria-hidden="true" /></span><span>Padar Island, Indonesia<small>AI-generated illustration</small></span></figcaption>
        </figure>
      </div>
    </section>
    <section className="shell section" aria-labelledby="popular">
      <div className="section-title">
        <div><span className="eyebrow">Destination guides</span><h2 id="popular">Find your next getaway</h2><p>A few places to begin, from island mornings to city evenings.</p></div>
        <Link className="button secondary" to="/explore">Explore destinations</Link>
      </div>
      {loading && <Loading>Loading destinations…</Loading>}
      <ErrorNotice message={error} />
      <div className="destination-grid">{guides.map((guide) => <DestinationCard key={guide.slug} guide={guide} />)}</div>
    </section>
    <section className="how-band section">
      <div className="shell">
        <span className="eyebrow">How it works</span><h2>From somewhere to a plan</h2>
        <div className="feature-grid">{steps.map(({ icon: Icon, title, detail }) => <article key={title}>
          <span className="tile-icon"><Icon size={22} aria-hidden="true" /></span><h3>{title}</h3><p>{detail}</p>
        </article>)}</div>
      </div>
    </section>
    <section className="shell section">
      <div className="assistant-callout">
        <div><span className="eyebrow"><Sparkles size={15} aria-hidden="true" /> Travel assistant</span>
          <h2>A little help along the way</h2>
          <p>Ask what to see, check your planned budget, or swap an afternoon activity before you go.</p>
          <Link className="button light" to="/assistant">Open travel assistant</Link>
        </div>
        <div className="example-chat" aria-label="Example questions">
          <p><Wallet size={18} aria-hidden="true" /> How can I lower the cost of this trip?</p>
          <p><Waypoints size={18} aria-hidden="true" /> Replace day two’s afternoon with a market visit.</p>
        </div>
      </div>
    </section>
  </>;
}
