import { z } from 'zod';

const place = z.string().trim().min(2).max(100);
const date = z.iso.date();
const group = z.number().int().min(1).max(9);
const transit = { origin: place, destination: place, startDate: date, time: z.iso.time({ precision: -1 }).default('08:00') };

export const travelSearch = z.discriminatedUnion('mode', [
  z.strictObject({ mode: z.literal('train'), ...transit }),
  z.strictObject({ mode: z.literal('bus'), ...transit }),
  z.strictObject({ mode: z.literal('flight'), origin: place, destination: place, startDate: date, endDate: date.optional(), travellers: group }),
  z.strictObject({ mode: z.literal('hotel'), destination: place, startDate: date, endDate: date, travellers: group, rooms: z.number().int().min(1).max(9) }),
]).superRefine((query, ctx) => {
  const issue = message => ctx.addIssue({ code: 'custom', message });
  if (query.origin?.toLowerCase() === query.destination.toLowerCase()) issue('Choose two different places.');
  if (query.endDate && query.endDate <= query.startDate) issue('Choose a later return or check-out date.');
  if (query.rooms > query.travellers) issue('Include at least one adult in each room.');
  if (Date.parse(query.startDate) + 38 * 3600000 < Date.now()) issue('Choose a current or future departure date.');
});
