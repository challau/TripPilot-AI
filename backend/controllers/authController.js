import { User } from '../models/User.js';
import { authenticateUser, publicUser, registerUser } from '../services/auth/authService.js';

export function authController(sessions) {
  return {
    async register(request, response) {
      const user = await registerUser(request.validated);
      sessions.set(response, user);
      response.status(201).json({ success: true, data: publicUser(user) });
    },
    async login(request, response) {
      const user = await authenticateUser(request.validated);
      sessions.set(response, user);
      response.json({ success: true, data: publicUser(user) });
    },
    async me(request, response) {
      const user = await User.findById(request.userId);
      response.json({ success: true, data: publicUser(user) });
    },
    logout(_request, response) {
      sessions.clear(response);
      response.json({ success: true, data: null });
    },
  };
}
