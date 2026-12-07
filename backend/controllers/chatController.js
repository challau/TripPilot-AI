import { Chat } from '../models/Chat.js';
import { Itinerary } from '../models/Itinerary.js';
import { runAgent } from '../services/ai/agent.js';
import { getTrip, tripFields } from '../services/trip/tripService.js';
import { validated } from '../middleware/validateMiddleware.js';
import { id } from '../validators/tripValidator.js';
import { AppError } from '../utils/AppError.js';

async function ownedChat(userId, conversationId) {
  const chat = await Chat.findOne({ _id: validated(id, conversationId), userId });
  if (!chat) throw new AppError(404, 'CHAT_NOT_FOUND', 'Conversation not found.');
  return chat;
}

export async function chat(request, response) {
  const { message, tripId, conversationId } = request.validated;
  const userId = request.userId;
  const previous = conversationId ? await ownedChat(userId, conversationId) : null;
  if (previous && tripId && String(previous.tripId) !== tripId) {
    throw new AppError(400, 'CHAT_TRIP_MISMATCH', 'Start a new conversation to switch trips.');
  }
  const currentTripId = previous?.tripId ? String(previous.tripId) : tripId;
  const trip = currentTripId ? await getTrip(userId, currentTripId) : null;
  const itinerary = trip ? await Itinerary.findOne({ tripId: currentTripId, tripRevision: trip.revision }).lean() : null;
  const history = previous?.messages ?? [];
  const result = await runAgent({ message, history, trip: trip ? tripFields(trip) : null, itinerary });
  const messages = [{ role: 'user', content: message }, { role: 'assistant', ...result }];
  const saved = previous
    ? await Chat.findOneAndUpdate({ _id: previous._id, userId, updatedAt: previous.updatedAt }, {
      $push: { messages: { $each: messages, $slice: -80 } },
    }, { new: true, runValidators: true })
    : await Chat.create({ userId, tripId: currentTripId ?? null, title: message.slice(0, 70), messages });
  if (!saved) throw new AppError(409, 'CHAT_CHANGED', 'The conversation changed in another tab. Reopen it before sending again.');
  response.json({ success: true, data: saved });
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
