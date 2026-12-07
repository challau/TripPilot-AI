export function getHealth(checkDatabase) {
  return async (_request, response) => {
    const connected = await checkDatabase();

    response
      .set('Cache-Control', 'no-store')
      .status(connected ? 200 : 503)
      .json({
        success: connected,
        data: {
          status: connected ? 'ok' : 'degraded',
          service: 'trippilot-api',
          database: connected ? 'connected' : 'unavailable',
        },
      });
  };
}
