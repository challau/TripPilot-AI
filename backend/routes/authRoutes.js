import { Router } from 'express';
import { authController } from '../controllers/authController.js';
import { limit } from '../middleware/rateLimitMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { loginInput, registerInput } from '../validators/authValidator.js';

export function authRoutes(sessions) {
  const router = Router();
  const controller = authController(sessions);
  const throttle = limit(20);

  router.post('/register', throttle, validateBody(registerInput), controller.register);
  router.post('/login', throttle, validateBody(loginInput), controller.login);
  router.post('/logout', controller.logout);
  router.get('/session', (req, res, next) => {
    if (!sessions.hasCookie(req)) return res.json({ success: true, data: null });
    next();
  }, sessions.require, controller.me);
  router.get('/me', sessions.require, controller.me);
  return router;
}
