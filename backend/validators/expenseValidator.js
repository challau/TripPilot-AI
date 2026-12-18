import { z } from 'zod';
import { currency } from './tripValidator.js';

export const categories = ['transportation', 'accommodation', 'food', 'activities', 'localTransport', 'miscellaneous'];
export const scale = code => code === 'JPY' ? 1 : 100;
const fields = z.strictObject({
  amountMinor: z.number().int().positive().max(10_000_000_000),
  category: z.enum(categories),
  date: z.iso.date(),
  description: z.string().trim().min(1).max(120),
});
export const expenseInput = fields.extend({ currency, requestId: z.uuid() });
export const expenseEdit = fields.partial().extend({ currency }).refine(data => Object.keys(data).length > 1, 'Choose a field to edit.');
