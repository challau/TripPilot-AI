import { Router } from 'express';
import { getHealth } from '../controllers/healthController.js';

export function createHealthRouter(checkDatabase) {
  const router = Router();
  router.get('/live', (_request, response) => response.json({ success: true, data: { status: 'running' } }));
  router.get('/health', getHealth(checkDatabase));
  return router;
}
