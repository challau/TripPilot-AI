import { z } from 'zod';
import { validated } from '../middleware/validateMiddleware.js';
import { AppError } from '../utils/AppError.js';
import { getGuide, searchDestinations } from '../services/tools/searchDestinations.js';

const queryInput = z.object({
  q: z.string().trim().max(100).optional(),
  interest: z.string().trim().max(45).optional(),
  maxDailyInr: z.coerce.number().min(1).max(100_000_000).optional(),
});

export async function list(request, response) {
  const { q, interest, maxDailyInr } = validated(queryInput, request.query);
  response.json({ success: true, data: await searchDestinations({ query: q, interest, maxDailyInr }) });
}

export async function read(request, response) {
  const value = validated(z.string().min(1).max(100), request.params.id);
  const guide = await getGuide(value);
  if (!guide) throw new AppError(404, 'DESTINATION_NOT_FOUND', 'Destination guide not found.');
  response.json({ success: true, data: guide });
}
