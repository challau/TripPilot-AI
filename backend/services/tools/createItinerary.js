import { millisecondsPerDay } from '../../validators/tripValidator.js';
import { chooseSight } from './sightPlanner.js';
import { resolveStop } from '../travel/destinationTime.js';
import { getGuide } from './searchDestinations.js';
import { calculateBudget } from './calculateBudget.js';
import { forecast } from '../travel/weatherService.js';
import { findPlaces } from '../travel/mapService.js';

const fallbackThemes = ['Explore the historic centre', 'Visit a museum or local landmark', 'Walk through a nearby garden', 'Browse a local market', 'Explore a nearby neighbourhood', 'Find a scenic walking route'];

function draftDays(trip, guide, places, weather, costs) {
  const start = Date.parse(trip.startDate);
  const length = (Date.parse(trip.endDate) - start) / millisecondsPerDay + 1;
  const tags = [...trip.interests, trip.travelStyle, trip.notes].join(' ');
  const lowCost = /backpack|low cost/i.test(tags) || costs.difference < 0;
  const access = /step-free|wheelchair|mobility/i.test(tags);
  const diet = tags.match(/vegetarian|vegan|halal/i)?.[0];
  const priority = /museum|culture|architecture/i.test(tags) ? /museum|temple|gallery|fort|church|palace|mosque/i
    : /nature|hiking|wildlife/i.test(tags) ? /park|lake|trail|garden|forest|valley/i : null;
  const sights = [...new Set([...(guide?.attractions ?? []), ...fallbackThemes])];
  if (/beach|relax/i.test(tags)) sights.sort((a, b) => Number(/beach|waterfront|river|harbour/i.test(b)) - Number(/beach|waterfront|river|harbour/i.test(a)));
  if (priority) sights.sort((a, b) => Number(priority.test(b)) - Number(priority.test(a)));
  const choose = chooseSight(sights, places, guide?.coordinates);
  const area = access ? 'Confirm step-free entrances, accessible transport and toilets before visiting.'
    : lowCost ? 'Check entry fees first. Choose a free walk nearby if the ticket exceeds your allowance.'
      : 'Check access and opening hours before setting out.';
  const evening = /food|nightlife/i.test(tags) ? 'Explore the local food district' : /quiet|family/i.test(tags) ? 'Early dinner near your stay' : 'Leave the evening flexible';

  return Array.from({ length }, (_, i) => {
    const date = new Date(start + i * millisecondsPerDay).toISOString().slice(0, 10);
    const wet = weather.days?.find(day => day.date === date)?.rain >= 60;
    const sight = choose(date, i === 0 ? 14 : 10, wet);
    const detail = (wet ? 'Rain is likely. Check indoor access. ' : '') + area;
    const food = guide?.food?.[i % guide.food.length];
    const meal = diet ? 'Ask a nearby restaurant to confirm ' + diet.toLowerCase() + ' options before ordering.'
      : food ? 'Look for ' + food + ' on a local menu.' : 'Pick a restaurant near your accommodation.';
    const arriving = i === 0;
    const leaving = i === length - 1 && length > 1;
    return {
      date,
      title: arriving ? 'Arrive in ' + trip.destination : leaving ? 'One last morning' : sight,
      activities: [
        { slot: 'Morning', title: arriving ? (trip.transportation && trip.transportation !== 'Flexible' ? trip.transportation : 'Travel') + ' from ' + trip.origin : sight, detail: arriving ? 'Allow extra time for your chosen transport and baggage.' : detail },
        { slot: 'Afternoon', title: arriving ? sight : leaving ? 'Check out and start the return journey' : wet ? 'Take a sheltered café break' : lowCost ? 'Explore free sights nearby' : 'Explore the surrounding area', detail: arriving ? detail : leaving ? 'Allow time for the transfer and any delays.' : 'Choose nearby stops to keep transfer time low.' },
        { slot: 'Evening', title: leaving ? 'Buffer for return travel' : evening, detail: leaving ? 'Keep this slot open.' : meal },
      ],
    };
  });
}

export async function createItinerary(trip, { usePrivateProviders = true } = {}) {
  const guide = await getGuide(trip.destination);
  const stop = await resolveStop(trip.destination);
  const [weather, places, estimatedExpenses] = await Promise.all([
    forecast({ destination: trip.destination, startDate: trip.startDate, endDate: trip.endDate, ...stop }),
    usePrivateProviders && guide ? findPlaces(trip.destination, 'top sights', undefined, true) : {},
    calculateBudget(trip, guide),
  ]);
  // Match only our own editorial names. Never save provider location or hours in the plan.
  const matches = (places.items ?? []).filter(place => guide?.attractions.some(name => name.toLowerCase() === place.name.toLowerCase()));
  return {
    overview: guide?.description ?? 'A flexible ' + trip.travelStyle.toLowerCase() + ' trip to ' + trip.destination + ' from ' + trip.origin + '.',
    timeZone: stop.timeZone,
    days: draftDays(trip, guide, matches, weather, estimatedExpenses),
    estimatedExpenses,
    travelTips: [
      'Confirm opening hours, entry requirements and transport schedules before departure.',
      'Treat the budget as a planning estimate. Refresh live quotes before paying.',
      ...(trip.notes ? ['Your planning note: ' + trip.notes.slice(0, 300)] : []),
    ],
    attractions: guide?.attractions ?? [],
    food: guide?.food ?? [],
    accommodation: (trip.accommodation === 'Flexible' ? '' : trip.accommodation + ' · ') + (guide?.accommodation ?? 'Compare stays close to public transport and compare cancellation policies.'),
    transportation: (trip.transportation === 'Flexible' ? '' : trip.transportation + ' · ') + (guide?.transportation ?? 'Compare departure times and total transfer costs for your route.'),
    ...(stop.coordinates?.length ? { coordinates: stop.coordinates } : weather.coordinates ? { coordinates: weather.coordinates } : {}),
    weather,
    providers: { flights: null, hotels: null, places: matches.length ? places.source : null },
    source: 'TripPilot planning mode',
  };
}
