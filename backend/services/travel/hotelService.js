import { searchLocations } from './locationSearch.js';
import { catalog } from './catalog.js';
import { duffelSearch, offers, price } from './duffel.js';
import { unavailable } from './providerHttp.js';

export async function findHotels({ destination, startDate, endDate, travellers, rooms }) {
  const guide = catalog.find(g => g.name.toLowerCase() === destination.toLowerCase());
  const place = guide ? { latitude: guide.coordinates[0], longitude: guide.coordinates[1], name: guide.name, country: guide.country }
    : (await searchLocations(destination)).items[0];
  if (!place) return unavailable('Choose a city or town for the hotel search.');
  const { latitude, longitude } = place;
  const { data, source, live } = await duffelSearch('stays/search', {
    location: { radius: 10, geographic_coordinates: { latitude, longitude } },
    check_in_date: startDate, check_out_date: endDate, rooms,
    guests: Array.from({ length: travellers }, () => ({ type: 'adult' })),
  });
  const response = offers(data.results, row => {
    if (typeof row.accommodation?.name !== 'string' || !row.accommodation.name.trim()) return;
    return { name: row.accommodation.name, ...price(row.cheapest_rate_total_amount, row.cheapest_rate_currency) };
  }, source, live);
  return { ...response, area: [place.name, place.country].filter(Boolean).join(', ') };
}
