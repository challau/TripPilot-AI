import { providerJson, unavailable } from './providerHttp.js';

export async function geocode(name) {
  const query = new URLSearchParams({ name, count: '1', language: 'en' });
  const data = await providerJson('https://geocoding-api.open-meteo.com/v1/search?' + query);
  const location = data.results?.[0];
  if (!Number.isFinite(location?.latitude) || !Number.isFinite(location?.longitude)) return null;
  return [location.latitude, location.longitude];
}

export async function findPlaces(destination, query, key = process.env.GOOGLE_PLACES_KEY, planning = false) {
  if (!key) return unavailable('Live places search is not configured.');

  try {
    const data = await providerJson('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST', redirect: 'error',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': key,
        'X-Goog-FieldMask': planning
          ? 'places.displayName,places.location,places.regularOpeningHours.periods,places.businessStatus'
          : 'places.displayName,places.formattedAddress,places.googleMapsUri',
      },
      body: JSON.stringify({ textQuery: query + ' in ' + destination, maxResultCount: 5 }),
    });
    const items = (data.places ?? []).flatMap((place) => place.displayName?.text ? [{
      name: place.displayName.text,
      ...(planning && { location: place.location, periods: place.regularOpeningHours?.periods, status: place.businessStatus }),
      address: place.formattedAddress || '',
      url: place.googleMapsUri || '',
    }] : []);
    return { status: 'available', source: 'Google Places', items };
  } catch {
    return unavailable('Live places search is temporarily unavailable.');
  }
}
