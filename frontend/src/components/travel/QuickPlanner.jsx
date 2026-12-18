import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, ChevronDown, Hotel, MapPin, MapPinned, Plane, Search, UsersRound, Utensils } from 'lucide-react';
import PlaceInput from '../destination/PlaceInput.jsx';
import { todayIso } from '../../utils/formatDate.js';

const tabs = [['Plan a trip', MapPinned], ['Flights', Plane], ['Restaurants', Utensils], ['Hotels', Hotel]];
const topics = {
  Restaurants: [['Cuisine', ['Any cuisine', 'Local food', 'Indian', 'Italian', 'Thai', 'Japanese', 'Vegetarian']], ['Meal', ['Any meal', 'Breakfast', 'Lunch', 'Dinner']]],
  Hotels: [['Stay', ['Any stay', 'Resort', 'Hostel', 'Guesthouse', 'Hotel']], ['Style', ['Any style', 'Budget', 'Family-friendly', 'Boutique', 'Luxury']]],
};

function TravelDate({ title, name, value, min, max, onChange }) {
  return <label className="quick-field">{title}
    <span className="quick-pill"><CalendarDays size={17} aria-hidden="true" />
      <input name={name} type="date" min={min} max={max} value={value} onChange={e => onChange(e.target.value)} />
    </span>
  </label>;
}

export default function QuickPlanner({ guides }) {
  const navigate = useNavigate();
  const [tab, setTab] = useState('Plan a trip');
  const [place, setPlace] = useState('');
  const [origin, setOrigin] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [travellers, setTravellers] = useState('2');
  const flights = tab === 'Flights';
  const onMap = Boolean(topics[tab]);
  const lastDay = start ? new Date(Date.parse(start) + 29 * 86400000).toISOString().slice(0, 10) : undefined;

  function search(event) {
    event.preventDefault();
    const destination = place.trim();
    if (!destination) return event.currentTarget.elements.destination.focus();
    if (onMap) {
      const filters = Array.from(new FormData(event.currentTarget).getAll('filter')).filter(value => !value.startsWith('Any'));
      const query = [...filters, tab, 'in', destination].join(' ');
      window.open('https://www.google.com/maps/search/?' + new URLSearchParams({ api: '1', query }), '_blank', 'noopener,noreferrer');
      return;
    }
    if (flights) {
      if (!origin.trim()) return event.currentTarget.elements.origin.focus();
      const q = ['Flights from', origin.trim(), 'to', destination, start, end && 'return ' + end].filter(Boolean).join(' ');
      window.open('https://www.google.com/travel/flights?' + new URLSearchParams({ q }), '_blank', 'noopener,noreferrer');
      return;
    }
    navigate('/plan?' + new URLSearchParams({ destination, startDate: start, endDate: end, travellers }));
  }

  return <div className="quick-planner">
    <div className="quick-tabs" role="group" aria-label="Travel search">
      {tabs.map(([title, Icon]) => <button key={title} type="button" aria-pressed={tab === title} onClick={() => setTab(title)}>
        <Icon size={18} strokeWidth={1.8} aria-hidden="true" />{title}
      </button>)}
    </div>
    <form className={'quick-form' + (onMap ? ' map-query' : '')} onSubmit={search}>
      {flights && <label className="quick-field">From<span className="quick-pill">
        <MapPin size={18} aria-hidden="true" /><PlaceInput guides={guides} value={origin} onChange={setOrigin} name="origin" placeholder="Departure city" required />
      </span></label>}
      <label className="quick-field">{flights ? 'To' : 'Destination'}<span className="quick-pill">
        <MapPin size={18} aria-hidden="true" /><PlaceInput id="hero-destination" guides={guides} value={place} onChange={setPlace} placeholder="City or region" required />
      </span></label>
      {onMap ? topics[tab].map(([title, options]) => <label key={title} className="quick-field">{title}
        <span className="quick-pill"><select name="filter">{options.map(v => <option key={v}>{v}</option>)}</select><ChevronDown size={16} aria-hidden="true" /></span>
      </label>) : <>
        <TravelDate title="Departure" name="startDate" value={start} min={todayIso()} onChange={date => {
          setStart(date);
          if (date && (date > end || Date.parse(end) - Date.parse(date) > 29 * 86400000)) setEnd('');
        }} />
        <TravelDate title="Return" name="endDate" min={start || todayIso()} max={lastDay} value={end} onChange={setEnd} />
        {!flights && <label className="quick-field">Travellers<span className="quick-pill">
          <UsersRound size={18} aria-hidden="true" />
          <select name="travellers" value={travellers} onChange={e => setTravellers(e.target.value)}>
            {Array.from({ length: 24 }, (_, i) => <option value={i + 1} key={i}>{i + 1} {i ? 'people' : 'person'}</option>)}
          </select><ChevronDown size={16} aria-hidden="true" />
        </span></label>}
      </>}
      <button className="button search-go" type="submit"><Search size={18} aria-hidden="true" />{onMap ? 'Google Maps ↗' : flights ? 'Google Flights ↗' : 'Plan my trip'}</button>
    </form>
  </div>;
}
