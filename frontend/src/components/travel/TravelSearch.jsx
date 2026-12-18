import ComparisonTray from './ComparisonTray.jsx';
import { useState } from 'react';
import { Bus, Hotel, Plane, Search, TrainFront } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api.js';
import { formatDate, todayIso } from '../../utils/formatDate.js';
import { ErrorNotice } from '../common/Feedback.jsx';
import PlaceInput from '../destination/PlaceInput.jsx';

const modes = { Flights: 'flight', Trains: 'train', Buses: 'bus', Hotels: 'hotel' };
const tabs = [['Flights', Plane], ['Trains', TrainFront], ['Buses', Bus], ['Hotels', Hotel]];
const timestamp = value => formatDate(value.slice(0,10)) + ', ' + value.slice(11,16);

function ProviderLinks({ query }) {
  const { mode, origin, destination, startDate, endDate, travellers, rooms } = query;
  const external = { target: '_blank', rel: 'noreferrer', className: 'inline-link' };
  if (mode === 'flight') {
    const q = ['Flights from', origin, 'to', destination, startDate, endDate && 'return ' + endDate, travellers + ' adults'].filter(Boolean).join(' ');
    return <a {...external} href={'https://www.google.com/travel/flights?' + new URLSearchParams({ q })}>Compare on Google Flights ↗</a>;
  }
  if (mode === 'hotel') {
    const params = new URLSearchParams({ ss: destination, checkin: startDate, checkout: endDate, group_adults: travellers, no_rooms: rooms });
    return <a {...external} href={'https://www.booking.com/searchresults.html?' + params}>Check stays on Booking.com ↗</a>;
  }
  const params = new URLSearchParams({ api: 1, origin, destination, travelmode: 'transit' });
  return <div className="button-row">
    <a {...external} href={'https://www.google.com/maps/dir/?' + params}>Transit on Google Maps ↗</a>
    {mode === 'train' ? <a {...external} href="https://www.irctc.co.in/nget/train-search">Indian Railways on IRCTC ↗</a>
      : <a {...external} href="https://www.redbus.in/">Check redBus ↗</a>}
  </div>;
}

function Results({ query, result, onCompare }) {
  const transit = ['train','bus'].includes(query.mode);
  const date = formatDate(query.startDate) + (query.endDate ? ' – ' + formatDate(query.endDate) : '');
  return <section className="travel-results" aria-live="polite">
    <h3>{result.area || [query.origin,query.destination].filter(Boolean).join(' → ')}</h3>
    <p>{date}{query.travellers && ' · Adults ' + query.travellers}{query.rooms && ' · Rooms ' + query.rooms}{result.source && ' · ' + result.source}</p>
    {result.status === 'unavailable' ? <p className="notice">{result.reason} {result.reason.startsWith('Log in') && <Link className="inline-link" to="/login">Log in</Link>}</p>
      : !result.items.length ? <p>No matching {query.mode} results for this date. Coverage varies by route and operator.</p>
      : <>
        <p className="source-note">{transit ? 'Local times at each stop. Check transfers and walking times. Seat availability and fares are separate.'
          : (result.live ? '' : 'Test data only. ') + 'Group totals in the provider’s currency. Confirm prices and availability before booking.'}</p>
        {result.items.map((item,index) => <article key={index} className="travel-option">
          <div><strong>{item.name}</strong>
            {item.agencyUrls?.map(url => <a className="inline-link" href={url} target="_blank" rel="noreferrer" key={url}>Operator ↗</a>)}
            {item.legs?.map((leg,i) => <div className="travel-leg" key={i}>
              <p>{leg.line && <span className="pill">{leg.line}</span>} {leg.from} → {leg.to}
                {leg.stops != null && (leg.stops ? ' · Stops ' + leg.stops : ' · Direct')}</p>
              <p>{timestamp(leg.depart)} → {timestamp(leg.arrive)} {leg.realTime && ' · Real-time update'}</p>
            </div>)}
          </div>
          {item.amount != null && <div><strong>{new Intl.NumberFormat('en-IN', { style: 'currency', currency: item.currency, currencyDisplay: 'code' }).format(item.amount)}</strong>
            {item.expiresAt && <p className="source-note">Expires {new Date(item.expiresAt).toLocaleString()}</p>}</div>}
          <button className="chip" type="button" onClick={() => onCompare(old => old.some(row => row.item === item) ? old :
            [...old, { query, item, source: result.source, live: result.live }])}>Compare</button>
        </article>)}
      </>}
    <ProviderLinks query={query} />
    {result.source === 'Transitous' && <p className="source-note">Schedules from <a className="inline-link" href="https://transitous.org/sources/" target="_blank" rel="noreferrer">Transitous and its data providers</a> · © <a className="inline-link" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a> · GeoNames via Open-Meteo</p>}
  </section>;
}

export function SearchForm({ tab, trip = {}, guides, onCompare }) {
  const mode = modes[tab];
  const hotel = mode === 'hotel';
  const transit = mode === 'bus' || mode === 'train';
  const [origin,setOrigin] = useState(trip.origin || '');
  const [destination,setDestination] = useState(trip.destination || '');
  const [start,setStart] = useState(trip.startDate >= todayIso() ? trip.startDate : '');
  const [response,setResponse] = useState(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  async function search(event) {
    event.preventDefault();
    const query = { mode, ...Object.fromEntries(new FormData(event.currentTarget)) };
    if (!query.endDate) delete query.endDate;
    if (!transit) query.travellers = Number(query.travellers);
    if (hotel) query.rooms = Number(query.rooms);
    setBusy(true);
    setError('');
    setResponse(null);
    try {
      const result = await api.post('/travel/search', query);
      setResponse({ query, result });
    } catch (issue) { setError(issue.message); }
    finally { setBusy(false); }
  }

  return <>
    <form onSubmit={search} className="travel-form">
      <fieldset disabled={busy} className={transit ? 'transit-fields' : ''}>
        {!hotel && <label>From<PlaceInput guides={guides} name="origin" required value={origin} onChange={setOrigin} placeholder={transit ? 'City' : 'City or IATA'} /></label>}
        <label>{hotel ? 'Destination' : 'To'}<PlaceInput guides={guides} required value={destination} onChange={setDestination} placeholder={mode === 'flight' ? 'City or IATA' : 'City'} /></label>
        <label>{hotel ? 'Check-in' : 'Departure'}<input type="date" required name="startDate" min={todayIso()} value={start} onChange={e => setStart(e.target.value)} /></label>
        {transit ? <label>Local time<input type="time" name="time" required defaultValue="08:00" /></label>
          : <>
            <label>{hotel ? 'Check-out' : 'Return (optional)'}<input type="date" name="endDate" required={hotel} min={start || todayIso()} defaultValue={start && trip.endDate > start ? trip.endDate : ''} /></label>
            <label>Adults<input name="travellers" type="number" required min={1} max={9} defaultValue={trip.travellers || 1} /></label>
            {hotel && <label>Rooms<input type="number" name="rooms" required min={1} max={9} defaultValue={Math.ceil((trip.travellers || 1) / 2)} /></label>}
          </>}
        <button className="button" type="submit"><Search size={17} />{busy ? 'Searching…' : 'Search ' + tab.toLowerCase()}</button>
      </fieldset>
    </form>
    <ErrorNotice message={error} />
    {response && <Results {...response} onCompare={onCompare} />}
  </>;
}

export default function TravelSearch({ trip }) {
  const [tab,setTab] = useState('Flights');
  const [choices, setChoices] = useState([]);
  return <details className="panel trip-search">
    <summary>Search flights, trains, buses and hotels</summary>
    <div className="quick-tabs">{tabs.map(([name,Icon]) => <button key={name} type="button" aria-pressed={tab === name} onClick={() => setTab(name)}><Icon size={17} />{name}</button>)}</div>
    <SearchForm key={tab} tab={tab} trip={trip} onCompare={setChoices} />
    <ComparisonTray choices={choices} onChange={setChoices} budget={trip.budget} currency={trip.currency} />
  </details>;
}
