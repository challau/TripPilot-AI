import { Router } from 'express';
import { list, read } from '../controllers/destinationController.js';

export const destinationRoutes = Router();
destinationRoutes.get('/', list);
destinationRoutes.get('/search', list);
destinationRoutes.get('/:id', read);
