import { Router } from 'express';
import { z } from 'zod';
import * as controller from '../controllers/tripController.js';
import * as expenses from '../controllers/expenseController.js';
import { expenseInput, expenseEdit } from '../validators/expenseValidator.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { tripInput, tripPatch } from '../validators/tripValidator.js';

export function tripRoutes(sessions) {
  const router = Router();
  router.use(sessions.require);
  router.post('/import', validateBody(z.strictObject({ previewId: z.uuid(), fields: tripInput })), controller.importPreview);
  router.route('/').post(validateBody(tripInput), controller.create).get(controller.list);
  router.get('/:id/brief', controller.brief);
  router.get('/:id/budget', expenses.list);
  router.route('/:id/expenses').get(expenses.list).post(validateBody(expenseInput), expenses.modify);
  router.route('/:id/expenses/:expenseId').patch(validateBody(expenseEdit), expenses.modify).delete(expenses.modify);
  router.route('/:id').get(controller.read).put(validateBody(tripPatch), controller.update).delete(controller.remove);
  return router;
}
