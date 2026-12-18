import { CloudSun, Hotel, Lightbulb, Map, Plane, Utensils } from 'lucide-react';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatDate } from '../../utils/formatDate.js';

function Offers({ data, kind }) {
  if (!data) return null;
  if (data.status !== 'available') return <p className="source-note">{data.reason}</p>;
  return <div className="offer-list"><span className="pill">{data.source}</span>
    {data.items.length ? <ul className="simple-list">{data.items.map((offer, index) => <li key={index}>{kind === 'flight' ? offer.carrier : offer.name} · {formatCurrency(offer.amount, offer.currency)}</li>)}</ul> : <p>No offers returned for these dates.</p>}
    <p className="source-note">Quotes can change. Check availability with the provider.</p>
  </div>;
}

export default function TravelNotes({ plan, destination }) {
  const target = encodeURIComponent(plan.coordinates?.length === 2 ? plan.coordinates.join(',') : destination);
  return <div className="detail-grid travel-notes">
    <article className="panel"><h2><Hotel size={21} aria-hidden="true" />Where to stay</h2><p>{plan.accommodation}</p><Offers data={plan.providers?.hotels} kind="hotel" /></article>
    <article className="panel"><h2><Plane size={21} aria-hidden="true" />Getting around</h2><p>{plan.transportation}</p><Offers data={plan.providers?.flights} kind="flight" /></article>
    <article className="panel"><h2><CloudSun size={21} aria-hidden="true" />Weather</h2>
      {plan.weather?.status === 'available' ? <>
        <span className="pill">{plan.weather.source}</span>
        {plan.weather.license && <a className="inline-link" href={plan.weather.license} target="_blank" rel="noreferrer">CC BY 4.0</a>}
        <ul className="simple-list">{plan.weather.days.map((day) => <li key={day.date}>{formatDate(day.date)} · {day.low ?? '–'} to {day.high ?? '–'} °C{day.rain === null ? '' : ' · ' + day.rain + '% rain'}</li>)}</ul>
      </> : <p>{plan.weather?.reason ?? 'The forecast is unavailable for this trip.'}</p>}
    </article>
    <article className="panel"><h2><Map size={21} aria-hidden="true" />Places to visit</h2>
      {plan.attractions.length ? <ul className="simple-list">{plan.attractions.map((item) => <li key={item}>{item}</li>)}</ul> : <p>Use the suggested activities to start exploring the area.</p>}
      {plan.providers?.places && <p className="source-note">Includes results from {plan.providers.places}.</p>}
      <div className="button-row">
        <a className="inline-link" href={'https://www.google.com/maps/search/?api=1&query=' + target} target="_blank" rel="noreferrer">Open Google Maps</a>
        <a className="inline-link" href={'https://www.google.com/maps/dir/?api=1&destination=' + target} target="_blank" rel="noreferrer">Directions</a>
      </div>
    </article>
    <article className="panel"><h2><Utensils size={21} aria-hidden="true" />Food to try</h2>
      {plan.food.length ? <ul className="simple-list">{plan.food.map((item) => <li key={item}>{item}</li>)}</ul> : <p>Ask the assistant for places to eat around your stops.</p>}
    </article>
    <article className="panel"><h2><Lightbulb size={21} aria-hidden="true" />Travel tips</h2><ul className="simple-list">{plan.travelTips.map((item) => <li key={item}>{item}</li>)}</ul></article>
  </div>;
}
