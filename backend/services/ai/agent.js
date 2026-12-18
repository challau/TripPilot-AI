import { tripAction } from './tripActions.js';
import { planIntent } from './agentPlanner.js';
import { recentMessages } from './agentMemory.js';
import { executeTool } from './agentExecutor.js';
import { complete, groqConfigured, llmConfigured } from './llmService.js';
import { localAnswer, localEnabled } from './localModel.js';
import { toolDefinitions } from './toolRegistry.js';
import { parseResponse } from './responseParser.js';
import { planningReply } from './planningReply.js';
import { tripDraft } from './tripDraft.js';
import { searchForTrip } from '../travel/search.js';

async function runModel({ message, history, trip, intent, groq, preferences }) {
  const safeTrip = trip ? {
    origin: trip.origin, destination: trip.destination, startDate: trip.startDate, endDate: trip.endDate,
    travellers: trip.travellers, currency: trip.currency, budget: trip.budget, travelStyle: trip.travelStyle,
    interests: trip.interests,
    accommodation: trip.accommodation, transportation: trip.transportation,
  } : null;
  const context = JSON.stringify({ trip: safeTrip, preferences });
  const messages = [
    ...recentMessages(history).slice(-4),
    { role: 'user', content: 'Planning context: ' + context + '\nTravel intent: ' + intent + '\nTraveller message: ' + message },
  ];
  const signal = AbortSignal.timeout(16_000);

  for (let step = 0; step < 3 && !signal.aborted; step += 1) {
    const response = await complete(messages, toolDefinitions, signal, groq);
    const calls = Array.isArray(response.tool_calls) ? response.tool_calls : [];
    if (calls.length === 0) return parseResponse(response.content);
    if (calls.length > 3) throw new Error('Too many tool calls.');
    messages.push({ role: 'assistant', content: response.content ?? null, tool_calls: calls });
    const results = await Promise.all(calls.map(async (call) => ({
      role: 'tool', tool_call_id: call.id, content: await executeTool(call, safeTrip),
    })));
    messages.push(...results);
  }
  const response = await complete(messages, undefined, signal, groq);
  return parseResponse(response.content);
}

export async function runAgent({ message, history, trip, itinerary, preferences = [], usePrivateProviders = true, useGroq = false }) {
  const deadline = Date.now() + 26000;
  const intent = planIntent(message, trip, history);
  if (['expense','today','replan'].includes(intent)) return tripAction(intent, message, trip, itinerary);
  if (intent === 'spending') {
    if (trip?.spent == null) return { source: 'TripPilot', content: 'Open a saved trip and select Ask assistant to check your spending.' };
    const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: trip.currency });
    return { source: 'Actual expenses', content: 'You recorded ' + money.format(trip.spent) + ' in expenses for ' + trip.destination +
      '. ' + money.format(Math.abs(trip.remaining)) + (trip.remaining < 0 ? ' over budget.' : ' remaining.') +
      ' Choose Add expense on your trip to record a payment.' };
  }
  if (intent === 'search') {
    const mode = /\bflight/i.test(message) ? 'flight' : /\bhotel/i.test(message) ? 'hotel' : /\btrain/i.test(message) ? 'train' : 'bus';
    return searchForTrip(mode, trip, usePrivateProviders);
  }
  if (intent === 'plan') return { ...tripDraft(message, history), source: 'Planning mode' };
  const hosted = usePrivateProviders && (useGroq ? groqConfigured() : llmConfigured());
  if (hosted && !['activity', 'dates', 'budget', 'weather'].includes(intent)) {
    try {
      return { content: await runModel({ message, history, trip, intent, groq: useGroq, preferences }),
        source: useGroq ? 'Groq · GPT-OSS 20B' : 'AI assistant' };
    } catch {
      // Preserve planning actions when the model or its response is unavailable.
    }
  }
  if (intent === 'general' && localEnabled()) {
    try {
      return await localAnswer({ message, history, trip, deadline, preferences });
    } catch {
      // Offline or busy local inference must not break the planner.
    }
  }
  return { source: 'Planning mode', ...await planningReply({ message, history, trip, itinerary, intent, usePrivateProviders }) };
}
