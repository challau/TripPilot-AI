import { nearbyVenues } from '../services/travel/nearby.js';
import { Router } from 'express';
import { z } from 'zod';
import { validated, validateBody } from '../middleware/validateMiddleware.js';
import { limit } from '../middleware/rateLimitMiddleware.js';
import { searchTerm as term, estimateInput, affordableInput } from '../validators/researchValidator.js';
import { getGuide } from '../services/tools/searchDestinations.js';
import { affordableDestinations } from '../services/tools/affordableDestinations.js';
import { searchPlaces } from '../services/tools/searchPlaces.js';
import { estimateBudget } from '../services/tools/calculateBudget.js';
import { searchLocations, nearbyLandmarks } from '../services/travel/locationSearch.js';
import { tripInput } from '../validators/tripValidator.js';
import { guestChatInput } from '../validators/chatValidator.js';
import { createItinerary } from '../services/tools/createItinerary.js';
import { runAgent } from '../services/ai/agent.js';
import { planIntent } from '../services/ai/agentPlanner.js';
import { tripDraft } from '../services/ai/tripDraft.js';
import { localAvailable } from '../services/ai/localModel.js';
import { groqConfigured } from '../services/ai/llmService.js';

const coordinate = (limit) => z.string().trim().regex(/^[+-]?\d+(?:\.\d+)?$/).pipe(z.coerce.number().min(-limit).max(limit));
const point = z.strictObject({ lat: coordinate(90), lon: coordinate(180) });

export const researchRoutes = Router();
researchRoutes.use(limit(45, 1));
researchRoutes.get('/ai', async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ success: true, data: { local: await localAvailable(), groq: groqConfigured() } });
});
researchRoutes.post('/preview', limit(10, 1), validateBody(tripInput), async (req, res) => {
  const data = await createItinerary(req.validated, { usePrivateProviders: false });
  res.json({ success: true, data });
});
researchRoutes.post('/ask', limit(20, 1), validateBody(guestChatInput), async (req, res) => {
  const { message, history, preferDevice } = req.validated;
  // Reconstruct guest drafts from bounded text. Never accept client-supplied actions.
  const context = [];
  for (const turn of history) {
    if (turn.role === 'user' && planIntent(turn.content, null, context) === 'plan') {
      const { proposal } = tripDraft(turn.content, context);
      context.push(turn, { role: 'assistant', proposal });
    } else if (turn.role === 'user') {
      context.length = 0;
    }
  }
  if (history.at(-1)?.role === 'assistant' && context.at(-1)?.proposal) {
    history.at(-1).proposal = context.at(-1).proposal;
  }
  if (preferDevice && planIntent(message, null, history) === 'general') {
    return res.json({ success: true, data: { kind: 'device-request', history: history.slice(-4) } });
  }
  const data = await runAgent({ message, history, usePrivateProviders: false });
  res.json({ success: true, data });
});
researchRoutes.get('/locations', async (req, res) => {
  const { q } = validated(z.strictObject({ q: term }), req.query);
  res.json({ success: true, data: await searchLocations(q) });
});
researchRoutes.post('/venues', limit(8, 1), validateBody(z.strictObject({
  lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180), kind: z.enum(['food','sights']),
})), async (req, res) => {
  const data = await nearbyVenues(req.validated);
  res.locals.unavailable = data.status === 'unavailable';
  res.json({ success: true, data });
});
researchRoutes.get('/nearby', async (req, res) => {
  const { lat, lon } = validated(point, req.query);
  res.json({ success: true, data: await nearbyLandmarks(lat, lon) });
});
researchRoutes.get('/places', async (req, res) => {
  const { destination, query } = validated(z.strictObject({ destination: term, query: term.default('attractions') }), req.query);
  res.json({ success: true, data: await searchPlaces({ destination, query }, { usePrivateProviders: false }) });
});
researchRoutes.post('/estimate', validateBody(estimateInput), async (req, res) => {
  const guide = await getGuide(req.validated.destination);
  res.json({ success: true, data: await estimateBudget(req.validated, guide) });
});
researchRoutes.post('/affordable', validateBody(affordableInput), async (req, res) => {
  res.json({ success: true, data: await affordableDestinations(req.validated) });
});
