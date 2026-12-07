import { Trip } from '../models/Trip.js';
import { getTrip, listTrips, removeTrip, updateTrip } from '../services/trip/tripService.js';

export async function create(request, response) {
  const trip = await Trip.create({ userId: request.userId, ...request.validated });
  response.status(201).json({ success: true, data: trip });
}

export async function list(request, response) {
  response.json({ success: true, data: await listTrips(request.userId) });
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
