import { api } from './api.js';

export const chatService = {
  ask: (fields) => api.post('/travel/ask', fields),
  send: (fields) => api.post('/agent/chat', fields),
  list: (signal) => api.get('/agent/conversations', { signal }),
  read: (id, signal) => api.get('/agent/conversations/' + id, { signal }),
  remove: (id) => api.delete('/agent/conversations/' + id),
};
