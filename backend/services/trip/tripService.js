import { Itinerary } from '../../models/Itinerary.js';
import { Trip } from '../../models/Trip.js';
import { validated } from '../../middleware/validateMiddleware.js';
import { AppError } from '../../utils/AppError.js';
import { id, tripInput } from '../../validators/tripValidator.js';

export function tripFields(trip) {
  const { origin, destination, startDate, endDate, travellers, budget, currency, travelStyle, interests, accommodation, transportation, notes, status } = trip;
  return { origin, destination, startDate, endDate, travellers, budget, currency, travelStyle, interests, accommodation, transportation, notes, status };
}

export async function getTrip(userId, tripId, includeExpenses = false) {
  const query = Trip.findOne({ _id: validated(id, tripId), userId, deletedAt: null });
  if (includeExpenses) query.select('+expenses');
  const trip = await query;
  if (!trip) throw new AppError(404, 'TRIP_NOT_FOUND', 'Trip not found.');
  return trip;
}

export async function listTrips(userId) {
  const trips = await Trip.find({ userId, deletedAt: null }).sort({ startDate: 1, _id: 1 }).limit(200).lean();
  const plans = await Itinerary.find({ tripId: { $in: trips.map((trip) => trip._id) } }).select('tripId tripRevision').lean();
  const revisions = new Map(plans.map((plan) => [String(plan.tripId), plan.tripRevision]));
  return trips.map((trip) => ({ ...trip, hasItinerary: revisions.get(String(trip._id)) === trip.revision }));
}

export async function updateTrip(userId, tripId, patch) {
  const trip = await getTrip(userId, tripId, Boolean(patch.currency));
  if (patch.currency && patch.currency !== trip.currency && trip.expenses?.length) {
    throw new AppError(409, 'CURRENCY_LOCKED', 'Remove existing expenses before changing the trip currency.');
  }
  const previous = tripFields(trip);
  const next = validated(tripInput, { ...previous, ...patch });
  const planChanged = Object.keys(patch).some((key) => key !== 'status' && JSON.stringify(previous[key]) !== JSON.stringify(next[key]));
  trip.set({ ...next, revision: trip.revision + Number(planChanged) });
  try {
    await trip.save();
    const saved = trip.toObject();
    delete saved.expenses;
    return saved;
  } catch (error) {
    if (error.name !== 'VersionError') throw error;
    throw new AppError(409, 'TRIP_CHANGED', 'This trip changed. Reload it and try again.');
  }
}

export async function removeTrip(userId, tripId) {
  const result = await Trip.updateOne({ _id: validated(id, tripId), userId, deletedAt: null }, {
    $set: { deletedAt: new Date() }, $inc: { __v: 1 },
  });
  if (!result.matchedCount) throw new AppError(404, 'TRIP_NOT_FOUND', 'Trip not found.');
}
