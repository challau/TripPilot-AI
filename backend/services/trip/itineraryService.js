import { Itinerary } from '../../models/Itinerary.js';
import { validated } from '../../middleware/validateMiddleware.js';
import { AppError } from '../../utils/AppError.js';
import { createItinerary } from '../tools/createItinerary.js';
import { saveTrip } from '../tools/saveTrip.js';
import { id } from '../../validators/tripValidator.js';
import { getTrip, tripFields } from './tripService.js';

export async function getItinerary(userId, tripId) {
  const trip = await getTrip(userId, tripId);
  const plan = await Itinerary.findOne({ tripId, tripRevision: trip.revision });
  if (!plan) throw new AppError(404, 'PLAN_NOT_FOUND', 'Generate an itinerary for this trip.');
  return plan;
}

export async function generateItinerary(userId, tripId, options) {
  const trip = await getTrip(userId, tripId);
  const existing = await Itinerary.findOne({ tripId, tripRevision: trip.revision });
  if (existing) return existing;
  const plan = await createItinerary(tripFields(trip), options);
  return saveTrip({ userId, tripId, revision: trip.revision, plan, approved: true });
}

export async function updateItinerary(userId, planId, edit) {
  const plan = await Itinerary.findById(validated(id, planId));
  if (!plan) throw new AppError(404, 'PLAN_NOT_FOUND', 'Itinerary not found.');
  const trip = await getTrip(userId, String(plan.tripId));
  const expectedDates = plan.days.map((day) => day.date);
  if (trip.revision !== plan.tripRevision || JSON.stringify(edit.days.map((day) => day.date)) !== JSON.stringify(expectedDates)) {
    throw new AppError(409, 'TRIP_CHANGED', 'Generate a plan for the current trip dates before editing it.');
  }
  const saved = await Itinerary.findOneAndUpdate(
    { _id: planId, tripRevision: trip.revision, updatedAt: plan.updatedAt },
    { $set: edit }, { returnDocument: 'after', runValidators: true },
  );
  if (!saved) throw new AppError(409, 'PLAN_CHANGED', 'The itinerary changed. Reload it and try again.');
  return saved;
}
