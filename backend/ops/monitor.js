import { randomUUID, timingSafeEqual } from 'node:crypto';

export function monitor(api, checkDatabase) {
  const counts = { requests: 0, rejected: 0, errors: 0, slow: 0, unavailable: 0 };
  api.use((req, res, next) => {
    const id = randomUUID();
    res.set('X-Request-Id', id);
    const started = Date.now();
    res.once('finish', () => {
      const elapsedMs = Date.now() - started;
      counts.requests++;
      if (res.statusCode >= 500) counts.errors++;
      else if (res.statusCode >= 400) counts.rejected++;
      if (elapsedMs >= 5000) counts.slow++;
      if (res.locals.unavailable) counts.unavailable++;
      if (process.env.NODE_ENV === 'production' && (res.statusCode >= 500 || elapsedMs >= 5000 || res.locals.unavailable)) {
        console.warn(JSON.stringify({ id, method: req.method, route: req.route?.path ?? 'api',
          status: res.statusCode, unavailable: Boolean(res.locals.unavailable), elapsedMs }));
      }
    });
    next();
  });
  api.get('/ops', async (req, res) => {
    const secret = process.env.MONITOR_TOKEN;
    const auth = Buffer.from(req.get('Authorization') ?? '');
    const expected = Buffer.from('Bearer ' + secret);
    if (!secret || secret.length < 32 || auth.length !== expected.length || !timingSafeEqual(auth, expected)) return res.sendStatus(404);
    const ready = await checkDatabase();
    res.set('Cache-Control', 'no-store').status(ready ? 200 : 503).json({
      database: ready, uptimeSeconds: Math.floor(process.uptime()), ...counts,
    });
  });
}
