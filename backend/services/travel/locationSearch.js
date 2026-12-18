import { z } from 'zod';
import { catalog } from './catalog.js';
import { providerJson } from './providerHttp.js';

const place = z.object({
  id: z.number().int(), name: z.string().min(1), country: z.string().optional(),
  admin1: z.string().optional(), latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180), timezone: z.string().optional(),
});

export function mapsLink(query) {
  return 'https://www.google.com/maps/search/?' + new URLSearchParams({ api: '1', query });
}

export async function searchLocations(term) {
  const params = new URLSearchParams({ name: term, count: '8', language: 'en', format: 'json' });
  const needle = term.trim().toLowerCase();
  const guides = catalog.filter((guide) => [guide.name, guide.country].some((part) => part.toLowerCase().includes(needle))).map((guide) => ({
    id: guide.slug, name: guide.name, region: 'TripPilot guide', country: guide.country, latitude: guide.coordinates[0],
    longitude: guide.coordinates[1], mapsUrl: mapsLink(guide.coordinates.join(',')),
  }));
  try {
    const data = await providerJson('https://geocoding-api.open-meteo.com/v1/search?' + params);
    const places = z.array(place).parse(data.results ?? []);
    const exact = guides.find((guide) => guide.name.toLowerCase() === needle);
    const items = places.map((item) => ({
      id: String(item.id), name: item.name, region: item.admin1 ?? '', country: item.country ?? '',
      latitude: item.latitude, longitude: item.longitude, timezone: item.timezone,
      mapsUrl: mapsLink(item.latitude + ',' + item.longitude),
    }));
    if (exact) items.unshift(exact);
    return { status: 'available', source: exact ? 'TripPilot guide and GeoNames via Open-Meteo' : 'GeoNames via Open-Meteo', items: items.slice(0, 8) };
  } catch {
    return { status: 'unavailable', source: 'TripPilot editorial guides', items: guides, reason: 'Worldwide search is temporarily unavailable.' };
  }
}

export async function nearbyLandmarks(lat, lon) {
  const params = new URLSearchParams({ action: 'query', list: 'geosearch', gscoord: lat + '|' + lon, gsradius: '5000', gslimit: '6', format: 'json' });
  try {
    const data = await providerJson('https://en.wikipedia.org/w/api.php?' + params, { headers: { 'User-Agent': 'TripPilotAI/1.0 (https://github.com/challau/TripPilot-AI)' } });
    const items = (data.query?.geosearch ?? []).filter((p) => p.title && Number.isFinite(p.lat) && Number.isFinite(p.lon) && Number.isFinite(p.dist)).map((p) => ({
      name: p.title, distanceMetres: Math.round(p.dist), url: mapsLink(p.lat + ',' + p.lon), article: 'https://en.wikipedia.org/?curid=' + p.pageid,
    }));
    return { status: 'available', source: 'Wikipedia geotagged articles', items };
  } catch { return { status: 'unavailable', reason: 'Nearby articles could not be retrieved.', items: [] }; }
}
