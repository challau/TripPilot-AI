import { Router } from 'express';
import { getHealth } from '../controllers/healthController.js';

export function createHealthRouter(checkDatabase) {
  const router = Router();
  router.get('/health', getHealth(checkDatabase));
  return router;
}
