import { localClock, remaining } from '../travel/destinationTime.js';
import { itineraryEdit } from '../../validators/tripValidator.js';
import { Itinerary } from '../../models/Itinerary.js';
import { validated } from '../../middleware/validateMiddleware.js';
import { AppError } from '../../utils/AppError.js';
import { createItinerary } from '../tools/createItinerary.js';
import { saveTrip, versionMatch } from '../tools/saveTrip.js';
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

export async function applyReplan(userId, tripId, proposal) {
  const plan = await getItinerary(userId, tripId);
  const conflict = () => new AppError(409, 'PLAN_CHANGED', 'The itinerary or local time changed. Request a new plan.');
  if (proposal.expectedVersion !== (plan.editVersion ?? 0) || !plan.timeZone) throw conflict();
  const clock = localClock(plan.timeZone);
  const days = plan.days.map(day => ({
    title: day.title, date: day.date, activities: day.activities.map(({ slot, title, detail, done }) => ({ slot, title, detail, done })),
  }));
  for (const change of proposal.changes) {
    const item = days.find(d => d.date === change.date)?.activities.find(a => a.slot === change.slot);
    if (!item || item.title !== change.previous || !remaining(change.date, item, clock)) throw conflict();
    item.title = change.title;
    item.detail = 'Check hours and transport before setting out.';
  }
  const edit = validated(itineraryEdit, { expectedVersion: proposal.expectedVersion, days, overview: plan.overview, travelTips: plan.travelTips });
  return updateItinerary(userId, String(plan._id), edit);
}

export async function updateItinerary(userId, planId, edit) {
  const plan = await Itinerary.findById(validated(id, planId));
  if (!plan) throw new AppError(404, 'PLAN_NOT_FOUND', 'Itinerary not found.');
  const trip = await getTrip(userId, String(plan.tripId));
  if (edit.expectedVersion !== (plan.editVersion ?? 0)) {
    throw new AppError(409, 'PLAN_CHANGED', 'Another tab saved this itinerary. Reload to review it before making changes.');
  }
  const expectedDates = plan.days.map((day) => day.date);
  if (trip.revision !== plan.tripRevision || JSON.stringify(edit.days.map((day) => day.date)) !== JSON.stringify(expectedDates)) {
    throw new AppError(409, 'TRIP_CHANGED', 'Generate a plan for the current trip dates before editing it.');
  }
  const { days, overview, travelTips } = edit;
  days.forEach((day, index) => {
    const old = plan.days[index].activities;
    if (old.length !== day.activities.length || old.some((item, i) => day.activities[i].slot !== item.slot)) {
      throw new AppError(400, 'INVALID_SLOTS', 'Keep the original slots and their order.');
    }
    day.activities.forEach((activity, i) => {
      activity.custom = Boolean(old[i].custom || plan.editVersion == null || activity.title !== old[i].title || activity.detail !== old[i].detail);
      activity.done ??= old[i].done ?? false;
    });
  });
  const saved = await Itinerary.findOneAndUpdate(
    { _id: planId, tripRevision: trip.revision, editVersion: versionMatch(plan) },
    { $set: { days, overview, travelTips }, $inc: { editVersion: 1 } }, { returnDocument: 'after', runValidators: true },
  );
  if (!saved) throw new AppError(409, 'PLAN_CHANGED', 'The itinerary changed. Reload it and try again.');
  return saved;
}
