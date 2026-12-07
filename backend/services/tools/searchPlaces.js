import { getGuide } from './searchDestinations.js';
import { findPlaces } from '../travel/mapService.js';

export async function searchPlaces({ destination, query = 'attractions' }) {
  const live = await findPlaces(destination, query);
  if (live.status === 'available' && live.items.length) return live;

  const guide = await getGuide(destination);
  if (!guide) return live.status === 'available' ? { ...live, items: [] } : live;
  const food = /restaurant|food|eat/i.test(query);
  return {
    status: 'available',
    source: guide.source,
    items: (food ? guide.food : guide.attractions).map((name) => ({ name, address: '', url: '' })),
  };
}
