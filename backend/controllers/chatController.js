import { applyReplan } from '../services/trip/itineraryService.js';
import { Chat } from '../models/Chat.js';
import { Itinerary } from '../models/Itinerary.js';
import { runAgent } from '../services/ai/agent.js';
import { planIntent } from '../services/ai/agentPlanner.js';
import { recentMessages } from '../services/ai/agentMemory.js';
import { getTrip, tripFields } from '../services/trip/tripService.js';
import { validated } from '../middleware/validateMiddleware.js';
import { id } from '../validators/tripValidator.js';
import { AppError } from '../utils/AppError.js';
import { ledger } from '../services/trip/expenseService.js';
import { scale } from '../validators/expenseValidator.js';

async function ownedChat(userId, conversationId) {
  const chat = await Chat.findOne({ _id: validated(id, conversationId), userId });
  if (!chat) throw new AppError(404, 'CHAT_NOT_FOUND', 'Conversation not found.');
  return chat;
}

export async function chat(request, response) {
  const { message, tripId, conversationId, preferDevice, deviceAnswer, expectedRevision, useGroq } = request.validated;
  const userId = request.userId;
  const preferences = request.account.preferences;
  const previous = conversationId ? await ownedChat(userId, conversationId) : null;
  if (previous && tripId && String(previous.tripId) !== tripId) {
    throw new AppError(400, 'CHAT_TRIP_MISMATCH', 'Start a new conversation to switch trips.');
  }
  const currentTripId = previous?.tripId ? String(previous.tripId) : tripId;
  const trip = currentTripId ? await getTrip(userId, currentTripId) : null;
  const itinerary = trip ? await Itinerary.findOne({ tripId: currentTripId, tripRevision: trip.revision }).lean() : null;
  const history = previous?.messages ?? [];
  const context = trip ? tripFields(trip) : null;
  const intent = planIntent(message, context, history);
  const deviceTurn = preferDevice && intent === 'general';
  if (intent === 'spending' && trip) {
    const { actualMinor, remainingMinor } = await ledger(userId, currentTripId);
    context.spent = actualMinor / scale(trip.currency);
    context.remaining = remainingMinor / scale(trip.currency);
  }
  if (deviceAnswer && (!deviceTurn || (previous && previous.updatedAt.toISOString() !== expectedRevision))) {
    throw new AppError(409, 'CHAT_CHANGED', 'Reopen the conversation and send your question again.');
  }
  if (deviceTurn && !deviceAnswer) {
    return response.json({ success: true, data: { kind: 'device-request',
      revision: previous?.updatedAt.toISOString(), preferences, history: recentMessages(history).slice(-4),
      trip: context && { origin: context.origin, destination: context.destination, startDate: context.startDate,
        endDate: context.endDate, travellers: context.travellers, currency: context.currency, budget: context.budget } } });
  }
  const result = deviceTurn
    ? { content: deviceAnswer, source: 'On-device AI' }
    : await runAgent({ message, history, trip: context, itinerary, useGroq, preferences });
  if (result.proposal?.type === 'activity') result.proposal.expectedVersion = itinerary.editVersion ?? 0;
  if (result.proposal?.type === 'dates') result.proposal.expectedRevision = trip.revision;
  const messages = [{ role: 'user', content: message }, { role: 'assistant', ...result }];
  const saved = previous
    ? await Chat.findOneAndUpdate({ _id: previous._id, userId, updatedAt: previous.updatedAt }, {
      $push: { messages: { $each: messages, $slice: -80 } },
    }, { returnDocument: 'after', runValidators: true })
    : await Chat.create({ userId, tripId: currentTripId ?? null, title: message.slice(0, 70), messages });
  if (!saved) throw new AppError(409, 'CHAT_CHANGED', 'The conversation changed in another tab. Reopen it before sending again.');
  response.json({ success: true, data: saved });
}

export async function confirmReplan(request, response) {
  const chat = await ownedChat(request.userId, request.params.id);
  const last = chat.messages.at(-1);
  if (!chat.tripId || last?.proposal?.type !== 'replan' || String(last._id) !== request.validated.messageId) {
    throw new AppError(409, 'PROPOSAL_CHANGED', 'Review the latest suggestion first.');
  }
  await applyReplan(request.userId, String(chat.tripId), last.proposal);
  response.json({ success: true, data: null });
}

export async function list(request, response) {
  const chats = await Chat.find({ userId: request.userId }).select('-messages -userId').sort({ updatedAt: -1 }).limit(75).lean();
  response.json({ success: true, data: chats });
}

export async function read(request, response) {
  response.json({ success: true, data: await ownedChat(request.userId, request.params.id) });
}

export async function remove(request, response) {
  const { deletedCount } = await Chat.deleteOne({ _id: validated(id, request.params.id), userId: request.userId });
  if (!deletedCount) throw new AppError(404, 'CHAT_NOT_FOUND', 'Conversation not found.');
  response.status(204).end();
}
