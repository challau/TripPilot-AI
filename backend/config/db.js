import mongoose from 'mongoose';

const retryDelayMs = 5_000;

export function startDatabaseConnection(uri, initialize) {
  let retryTimer;
  let stopping = false;
  let loggedInitialFailure = false;

  function onConnected() {
    console.info('MongoDB connected');
  }

  function onDisconnected() {
    if (!stopping && !loggedInitialFailure) console.warn('MongoDB disconnected');
  }

  function onError(error) {
    if (!stopping && !loggedInitialFailure) {
      console.warn(`MongoDB connection issue (${error.name}).`);
    }
  }

  async function connect() {
    try {
      await mongoose.connect(uri, {
        bufferCommands: false,
        connectTimeoutMS: 5_000,
        serverSelectionTimeoutMS: 5_000,
      });
    } catch (error) {
      if (stopping) return;

      // Mongoose reconnects on its own once the initial connection has succeeded.
      if (!loggedInitialFailure) {
        // Driver messages may include credentials. Only log symbolic error codes.
        const server = error.reason?.servers?.values().next().value?.error;
        const code = server?.cause?.code ?? server?.code ?? error.code ?? error.name;
        const safeCode = /^[A-Za-z0-9_]{1,64}$/.test(String(code)) ? code : 'unknown';
        console.warn(`Initial MongoDB connection failed (${safeCode}). Retrying in the background.`);
        loggedInitialFailure = true;
      }

      retryTimer = setTimeout(connect, retryDelayMs);
      return;
    }
    loggedInitialFailure = false;
    if (!stopping && initialize) {
      try {
        await initialize();
      } catch (error) {
        console.warn('Database initialization did not finish (' + error.name + ').');
      }
    }
  }

  mongoose.connection.on('connected', onConnected);
  mongoose.connection.on('disconnected', onDisconnected);
  mongoose.connection.on('error', onError);
  void connect();

  return async function closeDatabase() {
    stopping = true;
    clearTimeout(retryTimer);

    try {
      await mongoose.disconnect();
    } finally {
      mongoose.connection.off('connected', onConnected);
      mongoose.connection.off('disconnected', onDisconnected);
      mongoose.connection.off('error', onError);
    }
  };
}

export async function isDatabaseReady() {
  const { db, readyState } = mongoose.connection;
  if (!db || readyState !== mongoose.STATES.connected) return false;

  try {
    const result = await db.command({ ping: 1 }, { signal: AbortSignal.timeout(1_500) });
    return result.ok === 1;
  } catch {
    return false;
  }
}
