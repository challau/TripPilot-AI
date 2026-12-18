import { resolveStop, localClock } from '../services/travel/destinationTime.js';
import { forecast } from '../services/travel/weatherService.js';
import { Trip } from '../models/Trip.js';
import { AppError } from '../utils/AppError.js';
import { generateItinerary } from '../services/trip/itineraryService.js';
import { getTrip, listTrips, removeTrip, updateTrip } from '../services/trip/tripService.js';

export async function create(request, response) {
  const trip = await Trip.create({ userId: request.userId, ...request.validated });
  response.status(201).json({ success: true, data: trip });
}

// Only accept validated requirements. Rebuild the plan on the server so a browser
// cannot insert fabricated provider results, another owner's ID or arbitrary links.
export async function importPreview(request, response) {
  const { previewId, fields } = request.validated;
  const key = { userId: request.userId, previewId };
  let trip;
  try {
    trip = await Trip.findOneAndUpdate(key, { $setOnInsert: fields }, {
      upsert: true, returnDocument: 'after', runValidators: true,
    });
  } catch (error) {
    if (error.code !== 11000) throw error;
    trip = await Trip.findOne(key);
  }
  if (!trip || trip.deletedAt) throw new AppError(409, 'PREVIEW_REMOVED', 'This saved trip has been deleted.');
  if (trip.revision === 0) await generateItinerary(request.userId, String(trip._id), { usePrivateProviders: false });
  response.json({ success: true, data: { tripId: trip._id } });
}

export async function list(request, response) {
  response.json({ success: true, data: await listTrips(request.userId) });
}

export async function brief(request, response) {
  const trip = await getTrip(request.userId, request.params.id);
  const stop = await resolveStop(trip.destination);
  const clock = localClock(stop.timeZone);
  const weather = await forecast({ ...tripFieldsForWeather(trip), ...stop });
  response.json({ success: true, data: { clock, weather, ...stop, checkedAt: new Date().toISOString() } });
}

function tripFieldsForWeather({ destination, startDate, endDate }) {
  return { destination, startDate, endDate };
}

export async function read(request, response) {
  response.json({ success: true, data: await getTrip(request.userId, request.params.id) });
}

export async function update(request, response) {
  const trip = await updateTrip(request.userId, request.params.id, request.validated);
  response.json({ success: true, data: trip });
}

export async function remove(request, response) {
  await removeTrip(request.userId, request.params.id);
  response.status(204).end();
}
