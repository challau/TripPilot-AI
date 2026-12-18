import { localClock, remaining } from '../travel/destinationTime.js';
import { Itinerary } from '../../models/Itinerary.js';
import { getTrip } from '../trip/tripService.js';
import { AppError } from '../../utils/AppError.js';

export const versionMatch = plan => plan.editVersion == null ? { $exists: false } : plan.editVersion;

function mergeEdits(plan, previous) {
  const preserved = [...(previous?.preserved ?? [])];
  const clock = previous?.timeZone ? localClock(previous.timeZone) : null;
  const sameStart = previous?.days[0]?.date === plan.days[0].date;
  const shifted = previous?.days.length === plan.days.length && !sameStart;
  for (const [index, old] of (previous?.days ?? []).entries()) {
    const day = shifted ? plan.days[index] : plan.days.find(d => d.date === old.date);
    for (const item of old.activities) {
      // Before editVersion was added there was no way to identify a manual edit.
      const historical = !shifted && clock && day && !remaining(old.date, item, clock);
      if (previous.editVersion != null && !item.custom && !item.done && !historical) continue;
      const target = day?.activities.find(a => a.slot === item.slot);
      if (target && (!item.done || day.date === old.date)) Object.assign(target, item, { custom: Boolean(item.custom || previous.editVersion == null) });
      else preserved.push({ ...item, date: old.date });
    }
  }
  return { ...plan, preserved };
}

export async function saveTrip({ userId, tripId, revision, plan, approved }) {
  if (!approved) throw new AppError(403, 'APPROVAL_REQUIRED', 'Use the save action to approve this plan.');
  const previous = await Itinerary.findOne({ tripId }).lean();
  const trip = await getTrip(userId, tripId);
  if (trip.revision !== revision || previous?.tripRevision > revision) {
    throw new AppError(409, 'TRIP_CHANGED', 'The trip changed. Reload it to review the new details.');
  }
  if (previous?.tripRevision === revision) return previous;
  const replacement = { ...mergeEdits(plan, previous), tripRevision: revision, editVersion: (previous?.editVersion ?? 0) + 1 };
  try {
    if (!previous) return await Itinerary.create({ tripId, ...replacement });
    const saved = await Itinerary.findOneAndUpdate(
      { _id: previous._id, tripRevision: previous.tripRevision, editVersion: versionMatch(previous) },
      { $set: replacement }, { returnDocument: 'after', runValidators: true },
    );
    if (saved) return saved;
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
  throw new AppError(409, 'PLAN_CHANGED', 'The itinerary changed. Reload it to review the saved copy.');
}
