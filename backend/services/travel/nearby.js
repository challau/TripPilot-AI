import { mapsLink } from './locationSearch.js';
import { providerJson, unavailable } from './providerHttp.js';

export function metres(from, to) {
  const rad = Math.PI / 180;
  const lat = (to.lat - from.lat) * rad;
  const lon = (to.lon - from.lon) * rad;
  const value = Math.sin(lat/2) ** 2 + Math.cos(from.lat * rad) * Math.cos(to.lat * rad) * Math.sin(lon/2) ** 2;
  return Math.round(12742000 * Math.asin(Math.sqrt(Math.min(1, value))));
}

// Never store a device position. Only transmit rounded coordinates on an explicit search.
export async function nearbyVenues({ lat, lon, kind }) {
  const point = { lat: Number(lat.toFixed(3)), lon: Number(lon.toFixed(3)) };
  const tags = kind === 'food' ? ['amenity:restaurant','amenity:cafe'] :
    ['tourism:attraction','tourism:museum','tourism:viewpoint','tourism:gallery','tourism:zoo','tourism:theme_park'];
  const params = new URLSearchParams({ ...point, radius: 2, limit: 30, lang: 'en' });
  for (const tag of tags) params.append('osm_tag', tag);
  try {
    const { features } = await providerJson('https://photon.komoot.io/reverse?' + params, {
      headers: { 'User-Agent': 'TripPilotAI/1.0 (https://github.com/challau/TripPilot-AI)' }, redirect: 'error',
    }, 6500);
    const unique = new Map();
    for (const feature of features) {
      const [longitude, latitude] = feature.geometry?.coordinates ?? [];
      const { name, osm_key, osm_value } = feature.properties ?? {};
      if (!tags.includes(osm_key + ':' + osm_value) || typeof name !== 'string' ||
        !Number.isFinite(latitude) || !Number.isFinite(longitude)) continue;
      const distance = metres(point,{ lat: latitude, lon: longitude });
      if (distance > 2000 || (unique.get(name)?.distance ?? Infinity) <= distance) continue;
      unique.set(name,{ name: name.slice(0,130), distance, url: mapsLink(latitude + ',' + longitude) });
    }
    return { status: 'available', source: 'OpenStreetMap via Photon', items: [...unique.values()].sort((a,b) => a.distance-b.distance).slice(0,8) };
  } catch {
    return unavailable('Nearby listings are temporarily unavailable. Try a map search.');
  }
}
