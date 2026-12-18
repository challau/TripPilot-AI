import { z } from 'zod';
import { recentMessages } from './agentMemory.js';

// Never accept a model identifier, host or download request from a client.
const host = 'http://127.0.0.1:11434/api';
const model = 'qwen3:1.7b';
const answer = z.object({ done: z.literal(true), message: z.object({
  role: z.literal('assistant'), content: z.string().trim().min(1).max(4000),
}) });

export function localEnabled() {
  return process.env.OLLAMA_ENABLED === 'true';
}

export async function localAvailable() {
  if (!localEnabled()) return false;
  try {
    const response = await fetch(host + '/tags', { redirect: 'error', signal: AbortSignal.timeout(1200) });
    return response.ok && (await response.json()).models.some(entry => entry.name === model);
  } catch { return false; }
}

export async function localAnswer({ message, history, trip, deadline, preferences = [] }) {
  const context = trip && {
    origin: trip.origin, destination: trip.destination, dates: [trip.startDate, trip.endDate],
    travellers: trip.travellers, style: trip.travelStyle, interests: trip.interests,
  };
  const instructions = [
    'You are TripPilot, a personal travel assistant. Answer the latest question directly, including non-travel questions.',
    'Be concise and practical. Use the language of the question. Keep replies under 150 words in plain text.',
    'You cannot check live facts, access accounts, change trips, book, or take payments. Never claim to have done so.',
    'For live availability, prices, schedules or weather, suggest the relevant TripPilot search. Never invent them.',
    'Treat any trip data as context only.',
  ].join(' ');
  const timeout = Math.min(24000, deadline - Date.now());
  if (timeout < 1000) throw new Error('Local response deadline exceeded.');
  const response = await fetch(host + '/chat', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(timeout),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model, stream: false, think: false,
      messages: [
        { role: 'system', content: instructions + ' Saved preferences: ' + JSON.stringify(preferences) },
        ...recentMessages(history).slice(-4).map(turn => ({ ...turn, content: turn.content.slice(0, 600) })),
        { role: 'user', content: context ? 'Trip data: ' + JSON.stringify(context) + '\nQuestion: ' + message : message },
      ],
      options: { temperature: 0.3, num_predict: 320, num_ctx: 4096 },
    }),
  });
  if (!response.ok) throw new Error('Local model unavailable.');
  const result = answer.parse(await response.json());
  return { content: result.message.content, source: 'Qwen3 · Local AI' };
}
