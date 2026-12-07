import { api } from './api.js';

export const destinationService = {
  list: (signal) => api.get('/destinations', { signal }),
  get: (slug, signal) => api.get('/destinations/' + encodeURIComponent(slug), { signal }),
};
