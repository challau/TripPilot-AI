import { z } from 'zod';
import { searchDestinations } from '../tools/searchDestinations.js';
import { searchPlaces } from '../tools/searchPlaces.js';
import { getWeather } from '../tools/getWeather.js';
import { calculateBudget, estimateBudget } from '../tools/calculateBudget.js';
import { estimateInput } from '../../validators/researchValidator.js';
import { searchLocations } from '../travel/locationSearch.js';
import { createItinerary } from '../tools/createItinerary.js';
import { getGuide } from '../tools/searchDestinations.js';

const name = z.string().trim().min(1).max(100);
const anyTrip = z.strictObject({});
const serviceStatus = z.enum(['available', 'unavailable']);

export const registry = {
  search_locations: {
    description: 'Look up cities worldwide by name. Use region and country to distinguish matches.',
    input: z.strictObject({ query: name.min(2) }),
    output: z.object({ source: z.string(), status: serviceStatus, items: z.array(z.object({ name, region: z.string(), country: z.string(), mapsUrl: z.url() })) }),
    run: ({ query }) => searchLocations(query),
  },
  estimate_trip_cost: {
    description: 'Estimate group costs for a destination, duration and party size, including before saving a trip. State the cost basis.',
    input: estimateInput,
    output: z.object({ total: z.number(), perPerson: z.number(), currency: z.string(), basis: z.string(), source: z.string() }).passthrough(),
    run: async (args) => estimateBudget(args, await getGuide(args.destination)),
  },
  search_destinations: {
    description: 'Search the editorial catalogue by name, interest, or indicative daily budget per person in INR.',
    input: z.strictObject({ query: name.optional(), interest: name.optional(), maxDailyInr: z.number().positive().optional() }),
    output: z.array(z.object({ name, country: name, estimatedBudget: z.object({ min: z.number(), max: z.number(), currency: z.string() }) })),
    run: (args) => searchDestinations(args),
  },
  search_places: {
    description: 'Find attractions or food ideas. The source identifies editorial or live results.',
    input: z.strictObject({ destination: name, query: name.optional() }),
    output: z.object({ status: serviceStatus, source: z.string().optional(), reason: z.string().optional(), items: z.array(z.object({ name: z.string(), address: z.string(), url: z.string() })).optional() }),
    run: (args) => searchPlaces(args),
  },
  get_weather: {
    description: 'Look up the available forecast for a specific destination and ISO travel dates.',
    input: z.strictObject({ destination: name, startDate: z.iso.date(), endDate: z.iso.date() }),
    output: z.object({ status: serviceStatus, source: z.string().optional(), reason: z.string().optional(), days: z.array(z.object({ date: z.iso.date(), low: z.number().nullable(), high: z.number().nullable(), rain: z.number().nullable() })).optional() }),
    run: (args) => getWeather(args),
  },
  calculate_budget: {
    description: 'Calculate planning estimates from the currently attached trip. This does not look up prices.',
    input: anyTrip,
    output: z.object({ total: z.number(), budget: z.number(), currency: z.string(), difference: z.number(), source: z.string() }).passthrough(),
    async run(_args, trip) {
      if (!trip) throw new Error('Attach a trip to calculate its budget.');
      return calculateBudget(trip, await getGuide(trip.destination));
    },
  },
  create_itinerary: {
    description: 'Draft an itinerary for the currently attached trip, without saving or changing the trip.',
    input: anyTrip,
    output: z.object({ overview: z.string(), days: z.array(z.object({ date: z.iso.date(), title: z.string() })), travelTips: z.array(z.string()) }),
    run(_args, trip) {
      if (!trip) throw new Error('Attach a trip to draft an itinerary.');
      return createItinerary(trip);
    },
  },
};

export const toolDefinitions = Object.entries(registry).map(([name, tool]) => ({
  type: 'function',
  function: { name, description: tool.description, parameters: z.toJSONSchema(tool.input) },
}));
