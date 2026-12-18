import { z } from 'zod';
import { id } from '../validators/tripValidator.js';
import { Router } from 'express';
import * as controller from '../controllers/chatController.js';
import { limit } from '../middleware/rateLimitMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { chatInput } from '../validators/chatValidator.js';

export function agentRoutes(sessions) {
  const router = Router();
  router.use(sessions.require);
  router.post('/chat', limit(30), validateBody(chatInput), controller.chat);
  router.post('/conversations/:id/replan', validateBody(z.strictObject({ messageId: id })), controller.confirmReplan);
  router.get('/conversations', controller.list);
  router.route('/conversations/:id').get(controller.read).delete(controller.remove);
  return router;
}
