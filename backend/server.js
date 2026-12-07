import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { startDatabaseConnection } from './config/db.js';
import { loadEnvironment } from './config/env.js';
import { seedCatalog } from './services/tools/searchDestinations.js';

function start() {
  const { HOST, PORT, MONGODB_URI, CORS_ORIGINS, NODE_ENV, JWT_SECRET, TRUST_PROXY_HOPS } = loadEnvironment();
  const production = NODE_ENV === 'production';
  const app = createApp({
    allowedOrigins: CORS_ORIGINS,
    sessionOptions: { secret: JWT_SECRET, secure: production },
    proxyHops: TRUST_PROXY_HOPS,
    staticDirectory: production ? fileURLToPath(new URL('../frontend/dist', import.meta.url)) : undefined,
  });
  const server = createServer(app);
  let closeDatabase;
  let stopping = false;

  async function shutdown() {
    if (stopping) return;
    stopping = true;

    const forceClose = setTimeout(() => server.closeAllConnections(), 5_000).unref();

    try {
      await new Promise((resolve) => server.close(resolve));
      await closeDatabase?.();
    } catch (error) {
      console.error(`API shutdown failed (${error.name}).`);
      process.exitCode = 1;
    } finally {
      clearTimeout(forceClose);
    }
  }

  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);

  server.on('error', (error) => {
    console.error(`API server error (${error.code ?? error.name}).`);
    process.exitCode = 1;
    void shutdown();
  });

  server.listen(PORT, HOST, () => {
    console.info(`TripPilot API listening on ${HOST}:${PORT}`);
    closeDatabase = startDatabaseConnection(MONGODB_URI, seedCatalog);
  });
}

try {
  start();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
