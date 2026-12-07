import { amadeusGet, amadeusSource, isAmadeusConfigured } from './amadeus.js';
import { unavailable } from './providerHttp.js';

const cities = { DPS: 'DPS', GOI: 'GOI', KIX: 'UKY', CDG: 'PAR', SIN: 'SIN', COK: 'COK' };

export async function findHotels(trip, airport) {
  if (!isAmadeusConfigured()) return unavailable('Live hotel search is not configured.');
  if (!cities[airport] || trip.startDate === trip.endDate || trip.travellers > 9 || trip.startDate < new Date().toISOString().slice(0, 10)) {
    return unavailable('Hotel offers are unavailable for these dates, traveller count or destination.');
  }

  try {
    const { data = [] } = await amadeusGet('/v1/reference-data/locations/hotels/by-city', { cityCode: cities[airport], radius: 10, radiusUnit: 'KM' });
    const ids = data.map((item) => item.hotelId).filter(Boolean).slice(0, 5);
    if (!ids.length) return { status: 'available', source: amadeusSource(), items: [] };
    const result = await amadeusGet('/v3/shopping/hotel-offers', {
      hotelIds: ids.join(','), adults: trip.travellers, checkInDate: trip.startDate, checkOutDate: trip.endDate, currency: trip.currency,
    });
    const items = (result.data ?? []).flatMap((item) => {
      const price = item.offers?.[0]?.price;
      const amount = Number(price?.total);
      return Number.isFinite(amount) && price?.currency && item.hotel?.name
        ? [{ name: item.hotel.name, currency: price.currency, amount }] : [];
    });
    return { status: 'available', source: amadeusSource(), items };
  } catch {
    return unavailable('The hotel provider did not return offers.');
  }
}
