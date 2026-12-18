import { getGuide } from './searchDestinations.js';
import { findPlaces } from '../travel/mapService.js';
import { mapsLink } from '../travel/locationSearch.js';

export async function searchPlaces({ destination, query = 'attractions' }, { usePrivateProviders = true } = {}) {
  const live = await findPlaces(destination, query, usePrivateProviders ? undefined : null);
  if (live.status === 'available' && live.items.length) return live;

  const guide = await getGuide(destination);
  if (!guide) return live.status === 'available' ? { ...live, items: [] } : live;
  const food = /restaurant|food|eat/i.test(query);
  if (!food && !/sights?|attractions?|places|landmarks?/i.test(query)) return live;
  return {
    status: 'available',
    source: food ? 'Editorial food ideas' : guide.source,
    items: (food ? guide.food : guide.attractions).map((name) => ({
      name, address: '', url: mapsLink(name + ', ' + guide.name + ', ' + guide.country),
    })),
  };
}
