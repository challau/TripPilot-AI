import { api } from './api.js';

export const authService = {
  me: (signal) => api.get('/auth/me', { signal }),
  login: (fields) => api.post('/auth/login', fields),
  register: (fields) => api.post('/auth/register', fields),
  logout: () => api.post('/auth/logout'),
};
