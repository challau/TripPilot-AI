import { ArrowLeft, ArrowRight, Check, Compass, Map, Search, X } from 'lucide-react';
import { useCallback, useId, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { EmptyState, ErrorNotice, Loading } from '../components/common/Feedback.jsx';
import { useAuth } from '../context/authState.js';
import DestinationCard from '../components/destination/DestinationCard.jsx';
import { useRemote } from '../hooks/useRemote.js';
import { destinationService } from '../services/destinationService.js';
import { formatCurrency } from '../utils/formatCurrency.js';
import { guidePhoto } from '../utils/guidePhoto.js';

const tags = ['All', 'Culture', 'Nature', 'Food', 'Beaches', 'Family', 'Adventure', 'Solo', 'Romantic', 'Relaxation'];

export default function Explore() {
  const searchId = useId();
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState('All');
  const { data, error, loading } = useRemote('catalog', destinationService.list);
  const guides = (data ?? []).filter((guide) => {
    const text = [guide.name, guide.country, ...guide.interests].join(' ').toLowerCase();
    return text.includes(query.trim().toLowerCase()) && (tag === 'All' || guide.interests.includes(tag));
  });
  return <section className="shell page">
    <div className="page-heading"><h1>Explore destinations</h1>
      <p>Compare the seasons, local food and cost of a day in each destination.</p></div>
    <search className="filter-bar" aria-label="Filter destinations">
      <div className="search-field">
        <Search size={19} aria-hidden="true" />
        <label className="visually-hidden" htmlFor={searchId}>Search destinations</label>
        <input id={searchId} type="search" autoCorrect="off" autoCapitalize="none" spellCheck={false} placeholder="Search cities, countries, or interests" value={query} onChange={(event) => setQuery(event.target.value)} />
        {query && <button type="button" className="icon-button" aria-label="Clear search" onClick={() => setQuery('')}><X size={16} aria-hidden="true" /></button>}
      </div>
      <div className="chips" role="group" aria-label="Filter by interest">{tags.map((name) => <button key={name} type="button" className="chip" aria-pressed={tag === name} onClick={() => setTag(name)}>{tag === name && <Check size={14} aria-hidden="true" />}{name}</button>)}</div>
    </search>
    {loading && <Loading>Loading destination guides…</Loading>}
    <ErrorNotice message={error} />
    {!loading && !error && data && <p className="results-meta" role="status">Showing {guides.length} of {data.length} destinations</p>}
    {!loading && !error && !guides.length && <EmptyState icon={Compass} title="No matching guides">
      <p>Look up a city worldwide or change the filters.</p>
      <Link className="text-link" to={'/research?' + new URLSearchParams({ destination: query.trim() })}>Search maps and estimate costs <ArrowRight size={16} /></Link>
    </EmptyState>}
    <div className="destination-grid">{guides.map((guide) => <DestinationCard key={guide.slug} guide={guide} />)}</div>
  </section>;
}

export function DestinationDetails() {
  const { user, updateProfile } = useAuth();
  const [saving, setSaving] = useState(false);
  const [issue, setIssue] = useState('');
  const { slug } = useParams();
  const load = useCallback((signal) => destinationService.get(slug, signal), [slug]);
  const { data, error, loading } = useRemote(slug, load);
  if (loading) return <section className="shell page"><Loading>Opening guide…</Loading></section>;
  if (error) return <section className="shell page"><Link className="text-link back" to="/explore"><ArrowLeft size={16} aria-hidden="true" />Back to explore</Link><ErrorNotice message={error} /></section>;

  return <section className="shell page">
    <Link className="text-link back" to="/explore"><ArrowLeft size={16} aria-hidden="true" />Back to explore</Link>
    {user && <div className="button-row">
      <button className="chip" aria-pressed={user.favourites.includes(data.slug)} disabled={saving} onClick={async () => {
        setSaving(true);
        setIssue('');
        const list = user.favourites;
        try { await updateProfile({ favourites: list.includes(data.slug) ? list.filter(s => s !== data.slug) : [...list, data.slug] }); }
        catch (error) { setIssue(error.message); }
        finally { setSaving(false); }
      }}>{user.favourites.includes(data.slug) ? '♥ Remove from favourites' : '♡ Save to favourites'}</button>
      <ErrorNotice message={issue} />
    </div>}
    <div className="guide-header">
      <div><span className="eyebrow">{data.country}</span><h1>{data.name}</h1><p>{data.description}</p>
        <Link className="button" to={'/plan?' + new URLSearchParams({ destination: data.name })}>Plan my trip<ArrowRight size={17} aria-hidden="true" /></Link>
        <Link className="text-link guide-research" to={'/research?' + new URLSearchParams({ destination: data.name })}>Maps &amp; budget</Link>
      </div>
      {guidePhoto(data) && <figure><img src={guidePhoto(data)} alt={'Scenery in ' + data.name} />
        {data.slug === 'agra' && <figcaption className="source-note">© Yann Forget / Wikimedia Commons</figcaption>}
      </figure>}
    </div>
    <div className="detail-grid guide-details">
      <article className="panel"><h2>When to go</h2><p>{data.bestTimeToVisit}</p><h3>Estimated daily budget</h3>
        <p>{formatCurrency(data.estimatedBudget.min, data.estimatedBudget.currency)}–{formatCurrency(data.estimatedBudget.max, data.estimatedBudget.currency)} per person. Long-distance travel is separate.</p>
        {data.coordinates?.length === 2 && <a className="inline-link" href={'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(data.coordinates.join(','))} target="_blank" rel="noreferrer"><Map size={18} aria-hidden="true" />Open map</a>}
      </article>
      <article className="panel"><h2>Places to go</h2><ul className="simple-list">{data.attractions.map((item) => <li key={item}>{item}</li>)}</ul></article>
      <article className="panel"><h2>What to eat</h2><ul className="simple-list">{data.food.map((item) => <li key={item}>{item}</li>)}</ul><h3>Getting around</h3><p>{data.transportation}</p></article>
    </div>
  </section>;
}
