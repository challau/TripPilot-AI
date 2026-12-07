import { amadeusGet, amadeusSource, isAmadeusConfigured } from './amadeus.js';
import { unavailable } from './providerHttp.js';

const airports = { bengaluru: 'BLR', bangalore: 'BLR', mumbai: 'BOM', delhi: 'DEL', hyderabad: 'HYD', chennai: 'MAA', kolkata: 'CCU', london: 'LON', singapore: 'SIN', goa: 'GOI', paris: 'PAR', kochi: 'COK' };
const airport = (value) => /^[A-Z]{3}$/.test(value) ? value : airports[value.toLowerCase()];

export async function findFlights(trip, destinationAirport) {
  if (!isAmadeusConfigured()) return unavailable('Live flight search is not configured.');
  const origin = airport(trip.origin);
  const destination = destinationAirport || airport(trip.destination);
  if (!origin || !destination || origin === destination || trip.travellers > 9 || trip.startDate < new Date().toISOString().slice(0, 10)) {
    return unavailable('Flight search requires two recognised airports, future dates, and up to nine travellers.');
  }

  try {
    const { data = [] } = await amadeusGet('/v2/shopping/flight-offers', {
      originLocationCode: origin, destinationLocationCode: destination, departureDate: trip.startDate,
      ...(trip.endDate !== trip.startDate ? { returnDate: trip.endDate } : {}),
      adults: trip.travellers, currencyCode: trip.currency, max: 4,
    });
    return { status: 'available', source: amadeusSource(), items: data.flatMap((item) => {
      const amount = Number(item.price?.grandTotal ?? item.price?.total);
      if (!Number.isFinite(amount) || !item.price?.currency) return [];
      return [{ carrier: item.validatingAirlineCodes?.join(', ') || 'Carrier code unavailable', currency: item.price.currency, amount }];
    }) };
  } catch {
    return unavailable('The flight provider did not return offers.');
  }
}
