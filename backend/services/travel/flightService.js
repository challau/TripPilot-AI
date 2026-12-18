import { catalog } from './catalog.js';
import { duffelSearch, offers, price } from './duffel.js';
import { unavailable } from './providerHttp.js';

const airports = new Map(Object.entries({
  bengaluru: 'BLR', bangalore: 'BLR', mumbai: 'BOM', delhi: 'DEL', 'new delhi': 'DEL', hyderabad: 'HYD',
  chennai: 'MAA', kolkata: 'CCU', london: 'LON', singapore: 'SIN', goa: 'GOI', paris: 'PAR', kochi: 'COK',
  'new york': 'NYC', dubai: 'DXB', tokyo: 'TYO', 'san francisco': 'SFO',
}));
function airport(value) {
  const key = value.toLowerCase();
  return airports.get(key) ?? catalog.find(g => g.name.toLowerCase() === key)?.airport ??
    (/^[A-Za-z]{3}$/.test(value) ? value.toUpperCase() : null);
}

export async function findFlights({ origin, destination, startDate, endDate, travellers }) {
  const from = airport(origin);
  const to = airport(destination);
  if (!from || !to || from === to) return unavailable('Enter two distinct three-letter airport codes, for example BLR and GOI.');
  const slices = [{ origin: from, destination: to, departure_date: startDate }];
  if (endDate) slices.push({ origin: to, destination: from, departure_date: endDate });
  const { data, source, live } = await duffelSearch('air/offer_requests?return_offers=true&supplier_timeout=9000', {
    slices, passengers: Array.from({ length: travellers }, () => ({ type: 'adult' })), cabin_class: 'economy',
  });
  return offers(data.offers, row => {
    if (!row.owner?.name || row.slices.length !== slices.length || !(Date.parse(row.expires_at) > Date.now())) return;
    const legs = row.slices.map(slice => {
      const first = slice.segments[0], last = slice.segments.at(-1);
      if (!first.departing_at || !last.arriving_at || !first.origin?.iata_code || !last.destination?.iata_code) throw new Error('Missing segment.');
      return { from: first.origin.iata_code, to: last.destination.iata_code,
        depart: first.departing_at, arrive: last.arriving_at, stops: slice.segments.length - 1 };
    });
    const rules = row.conditions ?? {};
    const conditions = {};
    for (const [field, key] of [['refundable','refund_before_departure'], ['changeable','change_before_departure']]) {
      if (typeof rules[key]?.allowed === 'boolean') conditions[field] = rules[key].allowed;
    }
    return { ...conditions, name: row.owner.name, legs, expiresAt: row.expires_at, ...price(row.total_amount, row.total_currency) };
  }, source, live);
}
