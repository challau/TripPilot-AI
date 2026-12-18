import { ArrowRight, MapPin, Search } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import NearbyVenues from '../components/travel/NearbyVenues.jsx';
import BudgetSummary from '../components/budget/BudgetSummary.jsx';
import { ErrorNotice, Loading } from '../components/common/Feedback.jsx';
import { useRemote } from '../hooks/useRemote.js';
import { api } from '../services/api.js';
import { formatCurrency } from '../utils/formatCurrency.js';
import { currencies, styles } from '../utils/planningOptions.js';

function Nearby({ place }) {
  const { latitude: lat, longitude: lon } = place;
  const load = useCallback((signal) => api.get('/travel/nearby', { params: { lat, lon }, signal }), [lat, lon]);
  const { data, loading, error } = useRemote(place.id, load);
  const coordinates = lat + ',' + lon;
  return <div className="nearby">
    <div className="button-row">
      <a className="text-link" href={place.mapsUrl} target="_blank" rel="noreferrer">Google Maps</a>
      <a className="text-link" href={'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(coordinates)} target="_blank" rel="noreferrer">Directions</a>
      <a className="text-link" href={'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('restaurants near ' + coordinates)} target="_blank" rel="noreferrer">Restaurants</a>
    </div>
    <NearbyVenues key={place.id} coordinates={[lat,lon]} name={place.name} />
    <h3>Within 5 km of {place.name}</h3>
    {loading && <Loading>Finding nearby places…</Loading>}
    <ErrorNotice message={error} />
    {data && <><p className="source-note">{data.reason || (data.items.length ? data.source : 'No nearby articles found.')}</p>
      <ul>{data.items.map(item => <li key={item.article} className="research-row">
        <a className="inline-link" href={item.article} target="_blank" rel="noreferrer">{item.name}</a>
        <a href={item.url} target="_blank" rel="noreferrer">{item.distanceMetres} m ↗</a>
      </li>)}</ul></>}
  </div>;
}

function Locations({ query, onSelect }) {
  const load = useCallback((signal) => api.get('/travel/locations', { params: { q: query }, signal }), [query]);
  const { data, error, loading } = useRemote(query, load);
  const [index, setIndex] = useState(0);
  if (loading) return <Loading>Looking up {query}…</Loading>;
  if (error) return <ErrorNotice message={error} />;
  return <>
    <p className="source-note">{data.reason} {data.items.length ? data.source : 'No matches found. Try a nearby city.'}</p>
    {data.items.length > 0 && <>
      <label>Location<select value={index} onChange={e => {
        const next = Number(e.target.value);
        setIndex(next);
        const place = data.items[next];
        onSelect(next === 0 ? query : [place.name, place.country].filter(Boolean).join(', ').slice(0, 100));
      }}>
        {data.items.map((place, i) => <option key={place.id} value={i}>{[place.name, place.region, place.country].filter(Boolean).join(', ')}</option>)}
      </select></label>
      <Nearby place={data.items[index]} />
    </>}
  </>;
}

function Comparison({ result, planLink }) {
  return <section className="panel">
    <h2>Trips within budget</h2>
    <p className="source-note">Compared {result.searched} guides by estimated group total. {result.excluded > 0 && 'Some currency conversions were unavailable.'}</p>
    {!result.items.length && <p>No matching estimates. Try fewer days or a higher budget.</p>}
    {result.items.map(({ slug, name, country, estimate }) => <Link className="research-row" to={planLink(name)} key={slug}>
      <span>{name}, {country}</span><strong>{formatCurrency(estimate.total, estimate.currency)} →</strong>
    </Link>)}
  </section>;
}

function Calculator({ destination }) {
  const [criteria, setCriteria] = useState(null);
  const load = useCallback(async (signal) => {
    if (!criteria) return null;
    const estimate = await api.post('/travel/estimate', { ...criteria, destination }, { signal });
    const comparison = criteria.budget ? await api.post('/travel/affordable', criteria, { signal }) : null;
    return { estimate, comparison };
  }, [criteria, destination]);
  const { data, loading, error } = useRemote(criteria, load);

  function calculate(event) {
    event.preventDefault();
    const { days, travellers, currency, budget, travelStyle } = Object.fromEntries(new FormData(event.currentTarget));
    setCriteria({ days: Number(days), travellers: Number(travellers), currency, travelStyle, ...(budget && { budget: Number(budget) }) });
  }

  function planLink(name) {
    const { travelStyle, ...rest } = criteria;
    return '/plan?' + new URLSearchParams({ ...rest, destination: name, style: travelStyle });
  }

  return <div className="stack">
    <form className="panel stack" onSubmit={calculate} onChange={() => setCriteria(null)}>
      <h2>What would {destination} cost?</h2>
      <div className="form-grid">
        <label>Days<input name="days" type="number" min="1" max="30" defaultValue="4" required /></label>
        <label>Travellers<input name="travellers" type="number" min="1" max="24" defaultValue="2" required /></label>
        <label>Currency<select name="currency">{currencies.map(v => <option key={v}>{v}</option>)}</select></label>
        <label>Group budget (optional)<input name="budget" type="number" min="1" max="100000000" step="0.01" placeholder="25000" /></label>
        <label className="field-full">Travel style<select name="travelStyle" defaultValue="Relaxation">{styles.map(v => <option key={v}>{v}</option>)}</select></label>
      </div>
      <p className="source-note">Add a group budget to compare destinations. Places without a guide use a general allowance.</p>
      <button className="button" disabled={Boolean(criteria && loading)}>Estimate trip cost<ArrowRight size={16} /></button>
    </form>
    {criteria && loading && <Loading>Estimating your trip…</Loading>}
    <ErrorNotice message={error} />
    {criteria && data && <>
      <BudgetSummary expenses={data.estimate} />
      <Link className="button" to={planLink(destination)}>Plan a trip to {destination}<ArrowRight size={16} /></Link>
      {data.comparison && <Comparison result={data.comparison} planLink={planLink} />}
    </>}
  </div>;
}

export default function Research() {
  const [params, setParams] = useSearchParams();
  const term = params.get('destination')?.trim().slice(0, 100);
  const destination = term?.length >= 2 ? term : 'Goa';
  const [selection, setSelection] = useState(null);
  function search(event) {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get('destination').trim();
    if (value.length >= 2) setParams({ destination: value });
  }
  return <section className="shell page">
    <div className="page-heading"><h1>Maps &amp; budget</h1><p>Find a place, see what’s nearby and estimate costs for everyone travelling.</p></div>
    <div className="research-layout">
      <section className="stack">
        <h2><MapPin size={24} aria-hidden="true" />Find a destination</h2>
        <form className="research-search" onSubmit={search}>
          <input key={destination} aria-label="City or destination" name="destination" defaultValue={destination} required minLength={2} maxLength={100} />
          <button className="button"><Search size={16} />Search</button>
        </form>
        <Locations key={destination} query={destination} onSelect={name => setSelection({ query: destination, name })} />
      </section>
      <Calculator destination={selection?.query === destination ? selection.name : destination} />
    </div>
  </section>;
}
