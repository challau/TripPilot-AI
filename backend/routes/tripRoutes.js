import { Router } from 'express';
import * as controller from '../controllers/tripController.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { tripInput, tripPatch } from '../validators/tripValidator.js';

export function tripRoutes(sessions) {
  const router = Router();
  router.use(sessions.require);
  router.route('/').post(validateBody(tripInput), controller.create).get(controller.list);
  router.route('/:id').get(controller.read).put(validateBody(tripPatch), controller.update).delete(controller.remove);
  return router;
}
