import { z } from 'zod';

const text = (limit) => z.string().trim().min(1).max(limit);
export const id = z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid record identifier.');
export const currency = z.enum(['INR', 'USD', 'EUR', 'GBP', 'JPY', 'AUD', 'SGD']);
export const travelStyle = z.enum(['Adventure', 'Relaxation', 'Luxury', 'Backpacking', 'Family', 'Romantic', 'Cultural', 'Food and nightlife']);
const date = z.iso.date();
export const millisecondsPerDay = 86_400_000;

const tripFields = z.strictObject({
  origin: text(100),
  destination: text(100),
  startDate: date,
  endDate: date,
  travellers: z.number().int().min(1).max(24),
  budget: z.number().min(1).max(100_000_000),
  currency,
  travelStyle,
  interests: z.array(text(45)).max(12),
  accommodation: text(65),
  transportation: text(65),
  notes: z.string().trim().max(1000),
  status: z.enum(['planning', 'confirmed', 'completed']),
});

const version = z.number().int().nonnegative();
export const tripPatch = tripFields.partial().extend({ expectedRevision: version.optional() });
export const tripInput = tripFields.extend({
  interests: tripFields.shape.interests.default([]),
  accommodation: tripFields.shape.accommodation.default('Flexible'),
  transportation: tripFields.shape.transportation.default('Flexible'),
  notes: tripFields.shape.notes.default(''),
  status: tripFields.shape.status.default('planning'),
}).superRefine((trip, context) => {
  const factor = trip.currency === 'JPY' ? 1 : 100;
  if (Math.round(trip.budget * factor) / factor !== trip.budget) {
    context.addIssue({ code: 'custom', path: ['budget'], message: factor === 1 ? 'Enter whole yen.' : 'Use at most two decimal places.' });
  }
  const duration = (Date.parse(trip.endDate) - Date.parse(trip.startDate)) / millisecondsPerDay;
  if (duration < 0 || duration > 29) {
    context.addIssue({ code: 'custom', path: ['endDate'], message: 'Choose a return date on or after departure and a trip of up to 30 days.' });
  }
});

const activity = z.strictObject({
  slot: z.enum(['Morning', 'Afternoon', 'Evening']),
  title: text(140),
  detail: text(400), done: z.boolean().optional(),
});
export const itineraryEdit = z.strictObject({
  expectedVersion: version.optional(),
  overview: text(1000),
  days: z.array(z.strictObject({ date, title: text(120), activities: z.array(activity).min(1).max(3) })).min(1).max(30),
  travelTips: z.array(text(350)).max(12),
});
