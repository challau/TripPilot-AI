import { Router } from 'express';
import { authController } from '../controllers/authController.js';
import { limit } from '../middleware/rateLimitMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { z } from 'zod';
import { requestReset, requestVerification, consumeLink } from '../services/auth/links.js';
import { deleteAccount, updateProfile } from '../services/auth/account.js';
import { catalog } from '../services/travel/catalog.js';
import { email, password, loginInput, registerInput } from '../validators/authValidator.js';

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
  const sensitive = limit(8);
  const delivery = limit(4);
  const token = z.string().regex(/^[a-f0-9]{64}$/);
  const ok = res => res.json({ success: true, data: null });
  router.post('/forgot', delivery, validateBody(z.strictObject({ email })), async (req, res) => {
    await requestReset(req.validated.email);
    ok(res);
  });
  router.post('/reset', sensitive, validateBody(z.strictObject({ token, password })), async (req, res) => {
    await consumeLink(req.validated.token, req.validated.password);
    sessions.clear(res);
    ok(res);
  });
  router.post('/verification', sessions.require, delivery, async (req, res) => {
    await requestVerification(req.account);
    ok(res);
  });
  router.post('/verify', sensitive, validateBody(z.strictObject({ token })), async (req, res) => {
    await consumeLink(req.validated.token);
    ok(res);
  });
  const preferences = z.array(z.enum(['Vegetarian', 'Vegan', 'Halal', 'Step-free access', 'Quiet evenings',
    'Public transport', 'Low cost', 'Museums', 'Nature', 'Food', 'Beaches'])).max(11);
  const favourites = z.array(z.enum(catalog.map(item => item.slug))).max(catalog.length);
  router.patch('/profile', sessions.require, validateBody(z.strictObject({
    preferences: preferences.optional(), favourites: favourites.optional(),
  })), async (req, res) => {
    const changes = Object.fromEntries(Object.entries(req.validated).map(([key, values]) => [key, [...new Set(values)]]));
    res.json({ success: true, data: await updateProfile(req.userId, changes) });
  });
  router.delete('/account', sessions.require, sensitive,
    validateBody(z.strictObject({ password, confirmation: z.literal('DELETE') })), async (req, res) => {
      await deleteAccount(req.userId, req.validated.password);
      sessions.clear(res);
      ok(res);
    });
  return router;
}
