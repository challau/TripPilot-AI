import { rateLimit } from 'express-rate-limit';
import { AppError } from '../utils/AppError.js';

export const limit = (max, minutes = 15) => rateLimit({
  windowMs: minutes * 60_000,
  limit: max,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_request, _response, next) => next(new AppError(429, 'RATE_LIMITED', 'Too many requests. Try again in a few minutes.')),
});
