import { monitor } from './ops/monitor.js';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { isDatabaseReady } from './config/db.js';
import { errorMiddleware, notFound } from './middleware/errorMiddleware.js';
import { limit } from './middleware/rateLimitMiddleware.js';
import { agentRoutes } from './routes/agentRoutes.js';
import { authRoutes } from './routes/authRoutes.js';
import { destinationRoutes } from './routes/destinationRoutes.js';
import { createHealthRouter } from './routes/healthRoutes.js';
import { researchRoutes } from './routes/researchRoutes.js';
import { itineraryRoutes } from './routes/itineraryRoutes.js';
import { tripRoutes } from './routes/tripRoutes.js';
import { createSessions } from './services/auth/session.js';
import { AppError } from './utils/AppError.js';
import { validateBody } from './middleware/validateMiddleware.js';
import { travelSearch } from './validators/travelSearch.js';
import { searchTravel } from './services/travel/search.js';

export function createApp({ allowedOrigins, checkDatabase = isDatabaseReady, sessionOptions, proxyHops, staticDirectory }) {
  const app = express();
  const sessions = createSessions(sessionOptions);

  if (proxyHops) app.set('trust proxy', proxyHops);
  app.disable('x-powered-by');
  app.use(helmet({ contentSecurityPolicy: { directives: {
    upgradeInsecureRequests: null,
    scriptSrc: ["'self'", "'wasm-unsafe-eval'"],
    workerSrc: ["'self'"],
    connectSrc: ["'self'", 'https://huggingface.co', 'https://*.huggingface.co', 'https://*.hf.co', 'https://raw.githubusercontent.com'],
  } } }));

  const api = express.Router();
  monitor(api, checkDatabase);
  api.use(cors({ origin: allowedOrigins, credentials: true }));
  api.use((request, response, next) => {
    const origin = request.get('Origin');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method) && origin && !allowedOrigins.includes(origin)) {
      throw new AppError(403, 'ORIGIN_DENIED', 'This browser origin is not configured for TripPilot.');
    }
    response.set('Cache-Control', 'no-store');
    next();
  });
  api.use('/itinerary', express.json({ limit: '256kb' }));
  api.use(express.json({ limit: '32kb' }));
  api.use(cookieParser());
  api.use(createHealthRouter(checkDatabase));
  api.use(limit(180, 1));
  api.use('/destinations', destinationRoutes);
  api.post('/travel/search', limit(12, 1), validateBody(travelSearch), (req, res, next) => {
    if (sessions.hasCookie(req) && (['hotel', 'flight'].includes(req.validated.mode) || process.env.GOOGLE_ROUTES_KEY)) return sessions.require(req, res, next);
    next();
  }, async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const data = await searchTravel(req.validated, Boolean(req.userId));
    res.locals.unavailable = data.status === 'unavailable';
    res.json({ success: true, data });
  });
  api.use('/travel', researchRoutes);
  api.use(['/auth', '/trips', '/itinerary', '/agent'], async (req, _res, next) => {
    if (req.originalUrl.split('?')[0] === '/api/auth/logout' || await checkDatabase()) return next();
    throw new AppError(503, 'DATABASE_UNAVAILABLE', 'Accounts and saved trips are temporarily unavailable. You can still plan a guest trip.');
  });
  api.use('/auth', authRoutes(sessions));
  api.use('/trips', tripRoutes(sessions));
  api.use('/itinerary', itineraryRoutes(sessions));
  api.use('/agent', agentRoutes(sessions));
  api.use(notFound);
  app.use('/api', api);

  if (staticDirectory) {
    app.use(express.static(staticDirectory));
    app.get('/{*path}', (_request, response) => response.sendFile('index.html', { root: staticDirectory }));
  }
  app.use(notFound);
  app.use(errorMiddleware);

  return app;
}
