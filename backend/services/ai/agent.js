import { planIntent } from './agentPlanner.js';
import { recentMessages } from './agentMemory.js';
import { executeTool } from './agentExecutor.js';
import { complete, llmConfigured } from './llmService.js';
import { toolDefinitions } from './toolRegistry.js';
import { parseResponse } from './responseParser.js';
import { policy } from './prompts.js';
import { planningReply } from './planningReply.js';
import { tripDraft } from './tripDraft.js';

async function runModel({ message, history, trip, intent }) {
  const context = trip ? JSON.stringify(trip) : 'No trip attached.';
  const messages = [
    { role: 'system', content: policy },
    ...recentMessages(history),
    { role: 'user', content: 'Planning context: ' + context + '\nTravel intent: ' + intent + '\nTraveller message: ' + message },
  ];
  const signal = AbortSignal.timeout(16_000);

  for (let step = 0; step < 3 && !signal.aborted; step += 1) {
    const response = await complete(messages, toolDefinitions, signal);
    const calls = Array.isArray(response.tool_calls) ? response.tool_calls : [];
    if (calls.length === 0) return parseResponse(response.content);
    if (calls.length > 3) throw new Error('Too many tool calls.');
    messages.push({ role: 'assistant', content: response.content ?? null, tool_calls: calls });
    const results = await Promise.all(calls.map(async (call) => ({
      role: 'tool', tool_call_id: call.id, content: await executeTool(call, trip),
    })));
    messages.push(...results);
  }
  const response = await complete(messages, undefined, signal);
  return parseResponse(response.content);
}

export async function runAgent({ message, history, trip, itinerary, usePrivateProviders = true }) {
  const intent = planIntent(message, trip, history);
  if (intent === 'plan') return { ...tripDraft(message, history), source: 'Planning mode' };
  if (usePrivateProviders && llmConfigured() && !['activity', 'dates'].includes(intent)) {
    try {
      return { content: await runModel({ message, history, trip, intent }), source: 'AI assistant' };
    } catch {
      // Preserve planning actions when the model or its response is unavailable.
    }
  }
  return { source: 'Planning mode', ...await planningReply({ message, history, trip, itinerary, intent, usePrivateProviders }) };
}
