import { ArrowRight, ArrowUpRight, MapPin } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import DestinationCard from '../components/destination/DestinationCard.jsx';
import { ErrorNotice, Loading } from '../components/common/Feedback.jsx';
import { useRemote } from '../hooks/useRemote.js';
import { destinationService } from '../services/destinationService.js';

const featured = ['bali', 'kyoto', 'cinque-terre'];
const steps = [
  { title: 'Choose your destination', detail: 'Start with a guide or enter a place of your own. Add dates, interests and a budget for your group.' },
  { title: 'Review each day', detail: 'See what fits each morning, afternoon and evening, alongside an estimate for the whole trip.' },
  { title: 'Change your plans', detail: 'Reopen your itinerary or ask the assistant to suggest a different stop.' },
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
    <section className="hero-bg" aria-labelledby="home-title">
      <img className="hero-landscape" src="/images/padar.jpg" alt="Illustration of the coastal ridges and bays of Padar Island" fetchPriority="high" />
      <div className="shell hero-grid">
        <div className="hero-copy">
          <h1 id="home-title">Where to <em>next?</em></h1>
          <p>Pick a destination and get a day-by-day plan with a budget for your whole group.</p>
          <form className="hero-search" onSubmit={plan}>
            <div>
              <label htmlFor="hero-destination">Destination</label>
              <span><MapPin size={18} aria-hidden="true" /><input id="hero-destination" name="destination" placeholder="City or region" maxLength={100} value={destination} onChange={(event) => setDestination(event.target.value)} /></span>
            </div>
            <button className="button" type="submit">Plan my trip<ArrowRight size={17} aria-hidden="true" /></button>
          </form>
          <div className="hero-quick"><span>Try</span>{['Bali', 'Kyoto', 'Goa'].map((city) => <Link to={'/plan?' + new URLSearchParams({ destination: city })} key={city}>{city}</Link>)}</div>
        </div>
        <p className="hero-caption"><MapPin size={16} aria-hidden="true" /><span>Padar Island, Indonesia<small>AI-generated illustration</small></span></p>
      </div>
    </section>
    <section className="shell section" aria-labelledby="popular">
      <div className="section-title">
        <h2 id="popular">Destination guides</h2>
        <Link className="text-link" to="/explore">Explore all destinations<ArrowRight size={17} aria-hidden="true" /></Link>
      </div>
      {loading && <Loading>Loading destinations…</Loading>}
      <ErrorNotice message={error} />
      <div className="destination-grid">{guides.map((guide) => <DestinationCard key={guide.slug} guide={guide} />)}</div>
    </section>
    <section className="how-band section">
      <div className="shell">
        <h2>How trip planning works</h2>
        <ol className="feature-grid">{steps.map(({ title, detail }) => <li key={title}>
          <h3>{title}</h3>
          <p>{detail}</p>
        </li>)}</ol>
      </div>
    </section>
    <section className="shell section">
      <div className="assistant-callout">
        <div>
          <h2>Ask your travel assistant</h2>
          <p>Bring a question about your budget or a change you’d like to make to a saved day.</p>
          <Link className="button light" to="/assistant">Open travel assistant<ArrowRight size={17} aria-hidden="true" /></Link>
        </div>
        <figure className="example-chat"><figcaption>Example request</figcaption><blockquote>“Replace the walk on day two with an afternoon at the market.”</blockquote></figure>
      </div>
    </section>
    <section className="shell section creator-section">
      <div className="creator-card">
        <div className="creator-profile">
          <span className="creator-avatar" aria-hidden="true">CU</span>
          <div className="creator-meta">
            <span className="eyebrow">Built and designed by</span>
            <h2 id="creator-heading">Challa Uday Kumar</h2>
            <p className="creator-role">B.Tech student at Dayananda Sagar University</p>
          </div>
        </div>
        <a className="text-link" href="https://www.linkedin.com/in/challa-uday-kumar/" target="_blank" rel="noopener noreferrer">
          Connect on LinkedIn<ArrowUpRight size={17} aria-hidden="true" />
        </a>
      </div>
    </section>
  </>;
}
