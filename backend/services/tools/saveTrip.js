import { Itinerary } from '../../models/Itinerary.js';
import { getTrip } from '../trip/tripService.js';
import { AppError } from '../../utils/AppError.js';

export async function saveTrip({ userId, tripId, revision, plan, approved }) {
  if (!approved) throw new AppError(403, 'APPROVAL_REQUIRED', 'Use the save action to approve this plan.');
  const trip = await getTrip(userId, tripId);
  if (trip.revision !== revision) throw new AppError(409, 'TRIP_CHANGED', 'The trip dates or preferences changed. Generate a new plan.');

  try {
    return await Itinerary.findOneAndUpdate(
      { tripId, tripRevision: { $lte: revision } },
      { $set: { ...plan, tripRevision: revision } },
      { upsert: true, returnDocument: 'after', runValidators: true },
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
    throw new AppError(409, 'PLAN_CHANGED', 'A plan was saved in another request. Reload the trip and try again.');
  }
}
