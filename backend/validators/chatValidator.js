import { z } from 'zod';
import { id } from './tripValidator.js';

export const chatInput = z.strictObject({
  message: z.string().trim().min(1).max(1600),
  tripId: id.optional(),
  conversationId: id.optional(),
  preferDevice: z.boolean().optional(),
  useGroq: z.boolean().optional(),
  deviceAnswer: z.string().trim().min(1).max(4000).optional(),
  expectedRevision: z.iso.datetime().optional(),
});

export const guestChatInput = chatInput.pick({ message: true, preferDevice: true }).extend({
  history: z.array(z.strictObject({
    role: z.enum(['user', 'assistant']),
    content: z.string().max(1600),
  })).max(16).default([]),
});
