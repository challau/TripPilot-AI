import { findFlights } from './flightService.js';
import { findHotels } from './hotelService.js';
import { duffelConfigured } from './duffel.js';
import { schedules } from './schedules.js';
import { unavailable } from './providerHttp.js';
import { z } from 'zod';
import { travelSearch } from '../../validators/travelSearch.js';

const label = z.string().trim().min(1).max(200);
const leg = z.object({
  from: label, to: label, line: label.optional(), realTime: z.boolean().optional(),
  depart: z.iso.datetime({ local: true }), arrive: z.iso.datetime({ local: true }),
  stops: z.number().int().nonnegative().optional(),
});
export const searchResult = z.discriminatedUnion('status', [
  z.object({ status: z.literal('unavailable'), reason: label }),
  z.object({
    status: z.literal('available'), source: label, area: z.string().max(400).optional(), live: z.boolean().optional(),
    items: z.array(z.object({ name: label, amount: z.number().positive().optional(),
      currency: z.string().regex(/^[A-Z]{3}$/).optional(), expiresAt: z.iso.datetime({ offset: true }).optional(),
      refundable: z.boolean().optional(), changeable: z.boolean().optional(),
      agencyUrls: z.array(z.url({ protocol: /^https$/ })).max(15).optional(),
      legs: z.array(leg).max(15).optional() })).max(8),
  }),
]);

export async function searchTravel(query, signedIn = false) {
  const { mode } = query;
  if (mode === 'flight' || mode === 'hotel') {
    if (!duffelConfigured()) return unavailable('Live ' + mode + ' search is currently unavailable.');
    if (!signedIn) return unavailable('Log in to search provider offers.');
  }
  try {
    const run = { flight: findFlights, hotel: findHotels, train: schedules, bus: schedules }[mode];
    return searchResult.parse(await run(query, signedIn));
  } catch (error) {
    if (mode === 'hotel' && error?.status === 403) {
      return unavailable('TripPilot cannot access Duffel Stays right now. You can still search on Booking.com.');
    }
    return unavailable('The ' + mode + ' provider could not return reliable results. Try again or check with the operator.');
  }
}

// Use the authenticated trip's requirements. Never take provider options or URLs from chat.
export async function searchForTrip(mode, trip, signedIn) {
  const { origin, destination, startDate, endDate, travellers } = trip;
  const input = { mode, destination, startDate };
  if (mode !== 'hotel') input.origin = origin;
  if (mode === 'hotel') Object.assign(input, { endDate, travellers, rooms: Math.ceil(travellers / 2) });
  if (mode === 'flight') Object.assign(input, { travellers, ...(startDate === endDate ? {} : { endDate }) });
  const parsed = travelSearch.safeParse(input);
  const source = 'Trip search';
  if (!parsed.success) return { source, content: 'Check the dates and group size in the search form on your trip.' };
  const result = await searchTravel(parsed.data, signedIn);
  if (result.status === 'unavailable') return { source, content: result.reason + ' Open search on your trip for alternatives.' };
  const header = (result.area || origin + ' → ' + destination) + ' · ' + startDate + (input.endDate ? ' – ' + input.endDate : '');
  const choices = result.items.slice(0,3).map(item => {
    if (item.amount != null) return item.name + ' · ' + item.currency + ' ' + item.amount + ' for the group';
    const first = item.legs[0], last = item.legs.at(-1);
    return first.line + ' · ' + first.from + ' ' + first.depart.replace('T',' ') + ' → ' + last.to + ' ' + last.arrive.replace('T',' ');
  });
  const note = ['train','bus'].includes(mode) ? 'Scheduled local times. See transfers and data credits in trip search.' :
    (result.live ? 'Confirm the price with the provider.' : 'Test offers only.');
  return { source: result.source, sourceUrl: result.source === 'Transitous' ? 'https://transitous.org/sources/' : undefined,
    content: [header, choices.length ? choices.join('\n') : 'No matching results for these dates.', note].join('\n') };
}
