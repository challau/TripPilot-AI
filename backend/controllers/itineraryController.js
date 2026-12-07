import { generateItinerary, getItinerary, updateItinerary } from '../services/trip/itineraryService.js';

export async function generate(request, response) {
  const plan = await generateItinerary(request.userId, request.validated.tripId);
  response.status(201).json({ success: true, data: plan });
}

export async function read(request, response) {
  const plan = await getItinerary(request.userId, request.params.tripId);
  response.json({ success: true, data: plan });
}

export async function update(request, response) {
  const plan = await updateItinerary(request.userId, request.params.id, request.validated);
  response.json({ success: true, data: plan });
}
