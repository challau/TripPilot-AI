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
  const plans = await Itinerary.find({ tripId: { $in: trips.map((trip) => trip._id) } }).select('tripId tripRevision timeZone').lean();
  const revisions = new Map(plans.map((plan) => [String(plan.tripId), plan]));
  return trips.map(trip => {
    const plan = revisions.get(String(trip._id));
    const hasItinerary = plan?.tripRevision === trip.revision;
    return { ...trip, hasItinerary, timeZone: hasItinerary ? plan.timeZone : undefined };
  });
}

export async function updateTrip(userId, tripId, patch) {
  const trip = await getTrip(userId, tripId, Boolean(patch.currency));
  if (patch.currency && patch.currency !== trip.currency && trip.expenses?.length) {
    throw new AppError(409, 'CURRENCY_LOCKED', 'Remove existing expenses before changing the trip currency.');
  }
  const { expectedRevision, ...changes } = patch;
  if (expectedRevision !== trip.revision) throw new AppError(409, 'TRIP_CHANGED', 'Reload this trip before saving. Your copy is out of date.');
  const previous = tripFields(trip);
  const next = validated(tripInput, { ...previous, ...changes });
  const planChanged = Object.keys(changes).some((key) => JSON.stringify(previous[key]) !== JSON.stringify(next[key]));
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
