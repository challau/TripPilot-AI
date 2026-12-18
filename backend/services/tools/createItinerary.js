import { millisecondsPerDay } from '../../validators/tripValidator.js';
import { getGuide } from './searchDestinations.js';
import { calculateBudget } from './calculateBudget.js';
import { forecast } from '../travel/weatherService.js';
import { findPlaces } from '../travel/mapService.js';
import { findFlights } from '../travel/flightService.js';
import { findHotels } from '../travel/hotelService.js';

const fallbackThemes = ['Explore the historic centre', 'Visit a museum or local landmark', 'Walk through a nearby garden', 'Browse a local market', 'Explore a nearby neighbourhood', 'Find a scenic walking route'];

function draftDays(trip, guide, places) {
  const start = Date.parse(trip.startDate);
  const length = (Date.parse(trip.endDate) - start) / millisecondsPerDay + 1;
  const tags = [...trip.interests, trip.travelStyle].join(' ');
  const sights = [...new Set([...places, ...(guide?.attractions ?? []), ...fallbackThemes])];
  if (/beach|relax/i.test(tags)) sights.sort((a, b) => Number(/beach|waterfront|river|harbour/i.test(b)) - Number(/beach|waterfront|river|harbour/i.test(a)));
  const food = guide?.food?.[0];
  const evening = /nightlife/i.test(tags) ? 'Explore an evening food district' : 'Leave the evening flexible';

  return Array.from({ length }, (_, i) => {
    const date = new Date(start + i * millisecondsPerDay).toISOString().slice(0, 10);
    const sight = sights[i % sights.length];
    const arriving = i === 0;
    const leaving = i === length - 1 && length > 1;
    return {
      date,
      title: arriving ? 'Arrive in ' + trip.destination : leaving ? 'One last morning' : sight,
      activities: [
        { slot: 'Morning', title: arriving ? 'Travel from ' + trip.origin : sight, detail: arriving ? 'Allow extra time for your chosen transport and baggage.' : 'Check access and opening hours before setting out.' },
        { slot: 'Afternoon', title: arriving ? sight : leaving ? 'Check out and start the return journey' : 'Explore the surrounding area', detail: leaving ? 'Allow time for the transfer and any delays.' : 'Choose nearby stops to keep transfer time low.' },
        { slot: 'Evening', title: leaving ? 'Buffer for return travel' : evening, detail: leaving ? 'Keep this slot open.' : food ? 'Look for ' + food + ' on a local menu.' : 'Pick a restaurant near your accommodation.' },
      ],
    };
  });
}

export async function createItinerary(trip, { usePrivateProviders = true } = {}) {
  const guide = await getGuide(trip.destination);
  const [weather, flights, hotels, places, estimatedExpenses] = await Promise.all([
    forecast({ destination: trip.destination, startDate: trip.startDate, endDate: trip.endDate, coordinates: guide?.coordinates }),
    usePrivateProviders ? findFlights(trip, guide?.airport) : null,
    usePrivateProviders ? findHotels(trip, guide?.airport) : null,
    usePrivateProviders ? findPlaces(trip.destination, 'top sights') : {},
    calculateBudget(trip, guide),
  ]);
  const liveSights = places.items?.map((place) => place.name) ?? [];
  return {
    overview: guide?.description ?? 'A flexible ' + trip.travelStyle.toLowerCase() + ' trip to ' + trip.destination + ' from ' + trip.origin + '.',
    days: draftDays(trip, guide, liveSights),
    estimatedExpenses,
    travelTips: [
      'Confirm opening hours, entry requirements and transport schedules before departure.',
      'Treat the budget as a planning estimate. Refresh live quotes before paying.',
      ...(trip.notes ? ['Your planning note: ' + trip.notes.slice(0, 300)] : []),
    ],
    attractions: [...new Set([...liveSights, ...(guide?.attractions ?? [])])],
    food: guide?.food ?? [],
    accommodation: (trip.accommodation === 'Flexible' ? '' : trip.accommodation + ' · ') + (guide?.accommodation ?? 'Compare stays close to public transport and compare cancellation policies.'),
    transportation: (trip.transportation === 'Flexible' ? '' : trip.transportation + ' · ') + (guide?.transportation ?? 'Compare departure times and total transfer costs for your route.'),
    ...(guide?.coordinates?.length ? { coordinates: guide.coordinates } : weather.coordinates ? { coordinates: weather.coordinates } : {}),
    weather,
    providers: { flights, hotels, places: places.status === 'available' ? places.source : null },
    source: 'TripPilot planning mode',
  };
}
