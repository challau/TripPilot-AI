import { Router } from 'express';
import { z } from 'zod';
import * as controller from '../controllers/itineraryController.js';
import { limit } from '../middleware/rateLimitMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { id, itineraryEdit } from '../validators/tripValidator.js';

export function itineraryRoutes(sessions) {
  const router = Router();
  router.use(sessions.require);
  router.post('/generate', limit(18), validateBody(z.strictObject({ tripId: id })), controller.generate);
  router.get('/:tripId', controller.read);
  router.put('/:id', validateBody(itineraryEdit), controller.update);
  return router;
}
