import { useEffect, useState } from 'react';
import { formatDate } from '../../utils/formatDate.js';

const money = (amount, currency) => new Intl.NumberFormat('en-IN', { style: 'currency', currency, currencyDisplay: 'code' }).format(amount);
const expired = (row, now) => row.item.expiresAt && Date.parse(row.item.expiresAt) <= now;
const rule = allowed => allowed == null ? 'unknown' : allowed ? 'allowed, fees may apply' : 'restricted';
const stop = value => value?.trim().toLowerCase();

export default function ComparisonTray({ choices, onChange, budget, currency }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!choices.length) return;
    const start = setTimeout(() => setNow(Date.now()), 0);
    const tick = setInterval(() => setNow(Date.now()), 10000);
    return () => { clearInterval(tick); clearTimeout(start); };
  }, [choices]);
  if (!choices.length) return null;
  const flights = choices.filter(row => row.query.mode === 'flight');
  const stays = choices.filter(row => row.query.mode === 'hotel');
  const [flight] = flights, [stay] = stays;
  const comparable = flights.length === 1 && stays.length === 1 &&
    flight.item.currency === stay.item.currency && flight.live === stay.live &&
    stop(flight.query.destination) === stop(stay.query.destination) &&
    ['startDate','endDate','travellers'].every(key => flight.query[key] === stay.query[key]) &&
    !expired(flight, now) && !expired(stay, now);
  const total = comparable && flight.item.amount + stay.item.amount;
  return <section className="comparison-tray stack" aria-live="polite">
    <div className="button-row"><h3>Compare options ({choices.length})</h3>
      <button type="button" className="text-link" onClick={() => onChange([])}>Clear comparison</button></div>
    <div className="comparison-options">
      {choices.map(({ query, item, source, live }, index) => <article key={index} className="stack">
        <span className="eyebrow">{query.mode} · {source}</span>
        <strong>{item.name}</strong>
        <p>{[query.origin,query.destination].filter(Boolean).join(' → ')} · {formatDate(query.startDate)}{query.endDate && ' – ' + formatDate(query.endDate)}</p>
        {query.travellers && <p>{query.travellers} adults{query.rooms && ' · Rooms ' + query.rooms}</p>}
        {item.legs?.map((leg,i) => <p key={i}>{leg.from} {leg.depart.slice(11,16)} → {leg.to} {leg.arrive.slice(11,16)}
          {leg.arrive.slice(0,10) !== leg.depart.slice(0,10) && ' · ' + formatDate(leg.arrive.slice(0,10))}
          {leg.stops != null && ' · Stops ' + leg.stops}</p>)}
        {query.mode === 'flight' && <p>Before departure · Refund {rule(item.refundable)} · Changes {rule(item.changeable)}</p>}
        <strong>{expired(choices[index], now) ? 'Expired · search again' :
          item.amount ? (live ? '' : 'Test · ') + money(item.amount, item.currency) : 'Schedule only · fare unknown'}</strong>
        <button className="text-link" type="button" onClick={() => onChange(choices.filter((_,i) => i !== index))}>Remove option</button>
      </article>)}
    </div>
    {comparable ? <p><strong>{flight.live ? '' : 'Test only · '}Flight + stay for the group · {money(total,flight.item.currency)}</strong>
      {budget && currency === flight.item.currency && ' · ' + money(Math.abs(budget - total), currency) + (budget >= total ? ' left for other costs' : ' above your budget')}</p>
      : <p>Select one return flight and one stay with the same destination, dates, adults, currency and provider mode to see a subtotal.</p>}
    <p className="source-note">Options stay here until you leave the page. Check fees, baggage, room terms, transfers and cancellation rules with the operator.</p>
  </section>;
}
