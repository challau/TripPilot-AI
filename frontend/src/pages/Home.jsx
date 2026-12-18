import { ArrowDown, ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, MapPin } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import QuickPlanner from '../components/travel/QuickPlanner.jsx';
import { ErrorNotice, Loading } from '../components/common/Feedback.jsx';
import { useRemote } from '../hooks/useRemote.js';
import { destinationService } from '../services/destinationService.js';
import { formatCurrency } from '../utils/formatCurrency.js';
import { guidePhoto } from '../utils/guidePhoto.js';

const filters = { 'All places': '', Couples: 'Romantic', Family: 'Family', Solo: 'Solo', Adventure: 'Adventure', Beaches: 'Beaches', India: 'India' };
const featured = ['cinque-terre', 'maldives', 'switzerland', 'jaipur', 'bali', 'kyoto', 'goa', 'santorini', 'munnar', 'singapore'];
const steps = [
  ['Find your kind of place', 'Compare travel seasons, local food and daily costs before picking a destination.'],
  ['Plan a day at a time', 'Add your dates and interests to see a morning, afternoon and evening plan.'],
  ['Adjust as you go', 'Swap an activity in a saved trip or check the forecast before heading out.'],
];

function Places({ guides }) {
  const [filter, setFilter] = useState('All places');
  const strip = useRef(null);
  const collection = [...featured.map(slug => guides.find(item => item.slug === slug)).filter(Boolean),
    ...guides.filter(item => !featured.includes(item.slug))];
  const places = collection.filter(guide => !filters[filter] || guide.interests.includes(filters[filter]) || guide.country === filters[filter]);

  function slide(direction) {
    const list = strip.current;
    const card = list.querySelector('a');
    if (!card) return;
    const step = card.offsetWidth + parseFloat(getComputedStyle(list).columnGap);
    const atEnd = list.scrollLeft + list.clientWidth >= list.scrollWidth - 2;
    const left = direction > 0 && atEnd ? 0 : direction < 0 && list.scrollLeft < 2 ? list.scrollWidth : list.scrollLeft + direction * step;
    list.scrollTo({ left, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }

  return <section className="shell places-showcase" id="places" aria-labelledby="places-title">
    <div className="section-title">
      <h2 id="places-title">Places to explore</h2>
      <Link className="text-link" to="/explore">View all places <ArrowRight size={18} /></Link>
    </div>
    <div className="places-tools">
      <div className="place-filters" role="group" aria-label="Filter travel places">
        {Object.keys(filters).map(name => <button key={name} type="button" aria-pressed={filter === name}
          onClick={() => { setFilter(name); strip.current.scrollLeft = 0; }}>{name}</button>)}
      </div>
      <div className="place-paging">
        <button type="button" aria-label="Previous places" onClick={() => slide(-1)}><ChevronLeft size={20} /></button>
        <button type="button" aria-label="Next places" onClick={() => slide(1)}><ChevronRight size={20} /></button>
      </div>
    </div>
    <div className="postcards" ref={strip}>
      {places.map(guide => <Link key={guide.slug} to={'/explore/' + guide.slug} className="postcard">
        <div className="postcard-photo"><img src={guidePhoto(guide)} alt="" loading="lazy" /></div>
        {guide.slug === 'agra' && <small className="source-note">© Yann Forget / Wikimedia Commons</small>}
        <span className="postcard-country"><MapPin size={15} />{guide.country}</span>
        <h3>{guide.name}<ArrowUpRight size={19} /></h3>
        <p>From <strong>{formatCurrency(guide.estimatedBudget.min, guide.estimatedBudget.currency)}</strong> / person per day</p>
      </Link>)}
    </div>
    <p className="source-note">Estimated daily costs exclude the journey there.</p>
  </section>;
}

export default function Home() {
  const { data, loading, error } = useRemote('destinations', destinationService.list);
  return <>
    <section className="landing" aria-labelledby="home-title">
      <img className="alpine-view" src="/images/alpine-traveller.jpg" alt="A backpacker overlooking a lake in the Alps" fetchPriority="high" />
      <div className="landing-inner shell">
        <div className="landing-message">
          <h1 id="home-title">Your next trip<br />starts here.</h1>
          <p>Find a place, set your budget and plan each day with TripPilot.</p>
          <a className="discover-link" href="#places">Explore places <ArrowDown size={16} /></a>
        </div>
        <QuickPlanner guides={data ?? []} />
      </div>
    </section>
    {loading && <div className="shell section"><Loading>Loading travel guides…</Loading></div>}
    <ErrorNotice message={error} />
    {data && <Places guides={data} />}
    <section className="how-band section">
      <div className="shell"><h2>How TripPilot works</h2>
        <ol className="feature-grid">{steps.map(([title, text], i) => <li key={title}>
          <span>0{i + 1}</span><h3>{title}</h3><p>{text}</p>
        </li>)}</ol>
      </div>
    </section>
    <section className="shell section ask-band">
      <img src="/images/kyoto.jpg" alt="Temple rooftops in Kyoto" loading="lazy" />
      <div><h2>Ask your travel assistant</h2>
        <p>“How much would four days in Goa cost for three people?”</p>
        <button className="button" type="button" onClick={() => window.dispatchEvent(new Event('trippilot:open-assistant'))}>
          Ask TripPilot <ArrowRight size={17} />
        </button>
      </div>
      <img src="/images/italy.jpg" alt="Cliffside houses on the Italian coast" loading="lazy" />
    </section>
    <section className="shell section creator-section">
      <div className="creator-card">
        <div className="creator-profile">
          <span className="creator-avatar" aria-hidden="true">CU</span>
          <div className="creator-meta">
            <span className="eyebrow">Built and designed by</span>
            <h2>Challa Uday Kumar</h2>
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
