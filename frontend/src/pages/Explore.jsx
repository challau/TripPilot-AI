import { Compass, Map, Search } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { EmptyState, ErrorNotice, Loading } from '../components/common/Feedback.jsx';
import DestinationCard from '../components/destination/DestinationCard.jsx';
import { useRemote } from '../hooks/useRemote.js';
import { destinationService } from '../services/destinationService.js';
import { formatCurrency } from '../utils/formatCurrency.js';

const tags = ['All', 'Culture', 'Nature', 'Food', 'Beaches', 'Relaxation', 'Family'];

export default function Explore() {
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState('All');
  const { data, error, loading } = useRemote('catalog', destinationService.list);
  const guides = (data ?? []).filter((guide) => {
    const text = [guide.name, guide.country, ...guide.interests].join(' ').toLowerCase();
    return text.includes(query.trim().toLowerCase()) && (tag === 'All' || guide.interests.includes(tag));
  });
  return <section className="shell page">
    <div className="page-heading"><span className="eyebrow"><Compass size={16} aria-hidden="true" /> Destination guides</span><h1>Explore destinations</h1>
      <p>Find places by interest and see when to go, what to eat, and what a day might cost.</p></div>
    <div className="filter-bar">
      <label className="search-field"><Search size={19} aria-hidden="true" /><input aria-label="Search destinations" placeholder="Search cities, countries, or interests" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      <div className="chips" aria-label="Filter by interest">{tags.map((name) => <button key={name} type="button" className="chip" aria-pressed={tag === name} onClick={() => setTag(name)}>{name}</button>)}</div>
    </div>
    {loading && <Loading>Loading destination guides…</Loading>}
    <ErrorNotice message={error} />
    {!loading && !error && !guides.length && <EmptyState icon={Compass} title="No matching destinations"><p>Try a city, country, or a different interest.</p></EmptyState>}
    <div className="destination-grid">{guides.map((guide) => <DestinationCard key={guide.slug} guide={guide} />)}</div>
  </section>;
}

export function DestinationDetails() {
  const { slug } = useParams();
  const load = useCallback((signal) => destinationService.get(slug, signal), [slug]);
  const { data, error, loading } = useRemote(slug, load);
  if (loading) return <section className="shell page"><Loading>Opening guide…</Loading></section>;
  if (error) return <section className="shell page"><Link className="text-link" to="/explore">Back to explore</Link><ErrorNotice message={error} /></section>;

  return <section className="shell page">
    <Link className="text-link back" to="/explore">Back to explore</Link>
    <div className="guide-header">
      <div><span className="eyebrow">{data.country}</span><h1>{data.name}</h1><p>{data.description}</p>
        <Link className="button" to={'/plan?' + new URLSearchParams({ destination: data.name })}>Plan my trip</Link>
      </div>
      {data.images?.[0] && <img src={data.images[0]} alt={'Scenery in ' + data.name} />}
    </div>
    <div className="detail-grid guide-details">
      <article className="panel"><h2>When to go</h2><p>{data.bestTimeToVisit}</p><h3>Estimated daily budget</h3>
        <p>{formatCurrency(data.estimatedBudget.min)}–{formatCurrency(data.estimatedBudget.max)} per person. Long-distance travel is separate.</p>
        {data.coordinates?.length === 2 && <a className="inline-link" href={'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(data.coordinates.join(','))} target="_blank" rel="noreferrer"><Map size={18} aria-hidden="true" />Open map</a>}
      </article>
      <article className="panel"><h2>Places to go</h2><ul className="simple-list">{data.attractions.map((item) => <li key={item}>{item}</li>)}</ul></article>
      <article className="panel"><h2>What to eat</h2><ul className="simple-list">{data.food.map((item) => <li key={item}>{item}</li>)}</ul><h3>Getting around</h3><p>{data.transportation}</p></article>
    </div>
  </section>;
}
