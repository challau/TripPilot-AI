import { api } from './api.js';

export const tripService = {
  list: (signal) => api.get('/trips', { signal }),
  read: (id, signal) => api.get('/trips/' + id, { signal }),
  create: (fields) => api.post('/trips', fields),
  update: (id, fields) => api.put('/trips/' + id, fields),
  remove: (id) => api.delete('/trips/' + id),
  generate: (tripId) => api.post('/itinerary/generate', { tripId }),
  itinerary: (tripId, signal) => api.get('/itinerary/' + tripId, { signal }),
  editItinerary: (id, fields) => api.put('/itinerary/' + id, fields),
};
