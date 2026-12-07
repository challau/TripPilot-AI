import { z } from 'zod';
import { id } from './tripValidator.js';

export const chatInput = z.strictObject({
  message: z.string().trim().min(1).max(1600),
  tripId: id.optional(),
  conversationId: id.optional(),
});
