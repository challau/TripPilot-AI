import { z } from 'zod';
import { currency, travelStyle } from './tripValidator.js';

export const searchTerm = z.string().trim().min(2).max(100);
export const estimateInput = z.strictObject({
  destination: searchTerm,
  days: z.number().int().min(1).max(30),
  travellers: z.number().int().min(1).max(24),
  currency,
  travelStyle: travelStyle.default('Relaxation'),
  budget: z.number().positive().max(100_000_000).optional(),
});
export const affordableInput = estimateInput.omit({ destination: true }).extend({
  budget: z.number().positive().max(100_000_000),
});
